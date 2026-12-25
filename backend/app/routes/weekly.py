from datetime import datetime, timedelta
from decimal import Decimal
import hmac

from flask import Blueprint, current_app, jsonify, request
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import db
from app.models.transaction import Transaction, TransactionType
from app.utils.auth_utils import get_current_user, token_required

weekly = Blueprint('weekly', __name__)
WEEK = timedelta(days=7)
CATEGORIES = {c.value for c in Transaction.get_categories_by_type(TransactionType.EXPENSE)}


class Review(db.Model):
    __tablename__ = 'weekly_reviews'
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    week = db.Column(db.Date, primary_key=True)
    completed_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    focus = db.Column(db.String(32))


class Event(db.Model):
    __tablename__ = 'weekly_events'
    id = db.Column(db.Integer, primary_key=True)
    actor = db.Column(db.String(64), nullable=False)
    week = db.Column(db.Date, nullable=False)
    occurred_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    name = db.Column(db.String(64), nullable=False)
    version = db.Column(db.String(16), nullable=False, default='guided-v1')
    eligible = db.Column(db.Boolean)


def review_week():
    today = datetime.utcnow().date()
    return today - timedelta(days=today.weekday()) - WEEK


def record(uid, week, *names, eligible=None):
    if current_app.config.get('REVIEW_DEMO'):
        return
    try:
        actor = hmac.digest(current_app.secret_key.encode(), f'weekly:{uid}'.encode(), 'sha256').hex()
        with Session(db.engine) as session:
            for name in names:
                session.add(Event(actor=actor, week=week, name=name, eligible=eligible))
            session.commit()
    except Exception:
        current_app.logger.warning('Weekly analytics unavailable')


def comparison(uid, week):
    start = datetime.combine(week, datetime.min.time())
    rows = Transaction.query.filter_by(user_id=uid, type=TransactionType.EXPENSE).filter(
        Transaction.created_at >= start - WEEK, Transaction.created_at < start + WEEK
    ).order_by(Transaction.created_at.desc()).all()
    weeks = []
    for lower in (start, start - WEEK):
        items = [t for t in rows if lower <= t.created_at < lower + WEEK]
        totals = {}
        for t in items:
            key = t.category.value
            totals[key] = totals.get(key, Decimal(0)) + t.amount
        weeks.append(dict(start=lower.date().isoformat(),
                          end=(lower.date() + timedelta(days=6)).isoformat(),
                          total=sum(totals.values(), Decimal(0)), categories=totals,
                          transactions=[t.to_dict() for t in items]))
    current, prior = weeks
    delta = current['total'] - prior['total']
    keys = sorted(current['categories'].keys() | prior['categories'].keys())
    changes = {k: current['categories'].get(k, 0) - prior['categories'].get(k, 0) for k in keys}
    leader = (max if delta > 0 else min)(keys, key=changes.get) if delta else None
    percent = round(delta * 100 / prior['total'], 1) if prior['total'] else None
    for period in weeks:
        period['total'] = float(period['total'])
        period['categories'] = {k: float(v) for k, v in period['categories'].items()}
    return dict(current=current, prior=prior, delta=float(delta), leader=leader,
                percent=float(percent) if percent is not None else None,
                changes={k: float(v) for k, v in changes.items()},
                eligible=all(w['transactions'] for w in weeks))


@weekly.get('')
@token_required
def read():
    uid = get_current_user().id
    week = review_week()
    review = db.session.get(Review, (uid, week))
    previous = db.session.get(Review, (uid, week - WEEK))
    return jsonify(**comparison(uid, week), completed=bool(review),
                   focus=review and review.focus, previousFocus=previous and previous.focus)


@weekly.post('/events')
@token_required
def track():
    uid = get_current_user().id
    week = review_week()
    data = request.get_json()
    if data.get('week') != week.isoformat():
        return '', 409
    name = data.get('name')
    if name == 'weekly_review_opened':
        eligible = comparison(uid, week)['eligible']
        names = [name] if eligible else [name, 'weekly_review_insufficient_history']
        db.session.rollback()
        record(uid, week, *names, eligible=eligible)
    elif name == 'category_drilldown_opened':
        db.session.rollback()
        record(uid, week, name)
    else:
        return '', 400
    return '', 204


@weekly.put('')
@token_required
def finish():
    uid = get_current_user().id
    week = review_week()
    data = request.get_json()
    if data.get('week') != week.isoformat():
        return jsonify(error='Refresh for the latest week'), 409
    focus = data.get('focus')
    if focus is not None and (not isinstance(focus, str) or focus not in CATEGORIES):
        return jsonify(error='Invalid expense category'), 400
    review = db.session.get(Review, (uid, week))
    first = review is None
    changed = first or review.focus != focus
    if first:
        review = Review(user_id=uid, week=week)
        db.session.add(review)
    review.focus = focus
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        existing = db.session.get(Review, (uid, week))
        if existing and existing.focus == focus:
            return '', 204
        return jsonify(error='Review changed. Refresh and retry.'), 409
    names = ['weekly_review_completed'] if first else []
    if focus and changed:
        names.append('spending_focus_saved')
    if names:
        record(uid, week, *names)
    return '', 204
