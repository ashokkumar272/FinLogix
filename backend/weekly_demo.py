"""Loopback-only fictional pilot with a disposable in-memory database."""
from argparse import ArgumentParser
from datetime import datetime, timedelta
from secrets import token_hex
from app import create_app, db
from app.models import Transaction, TransactionType, TransactionCategory, User
from app.routes.weekly import review_week


def seed():
    monday = datetime.combine(review_week(), datetime.min.time())
    for scenario in ('a', 'b'):
        user = User(name='Alex', email=f'{scenario}@example.test')
        user.set_password('DemoOnly1')
        db.session.add(user)
        db.session.flush()
        for offset in (-7, 0):
            purchases = [
                ('housing', 100, 'Room rent'),
                ('food', 30, 'Groceries'),
                ('education', 10, 'Lab materials'),
                ('transportation', 20 if offset else 25, 'Transit card'),
                ('entertainment', 10 if offset else 5, 'Cinema'),
            ]
            if not offset:
                purchases += ([('food', 12, 'Lunch delivery'), ('food', 18, 'Dinner delivery'),
                               ('food', 15, 'Noodle delivery')] if scenario == 'a'
                              else [('education', 45, 'Planned statistics textbook')])
            for i, (category, amount, note) in enumerate(purchases):
                db.session.add(Transaction(user_id=user.id, type=TransactionType.EXPENSE,
                                           category=TransactionCategory(category), amount=amount,
                                           note=note, created_at=monday + timedelta(days=offset, hours=10 + i * 18)))
    db.session.commit()


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--port', type=int, default=5051)
    args = parser.parse_args()
    app = create_app('testing')
    app.config.update(REVIEW_DEMO=True, JWT_SECRET_KEY=token_hex(32))
    with app.app_context():
        db.create_all()
        seed()
    app.run(host='127.0.0.1', port=args.port, threaded=False, use_reloader=False)
