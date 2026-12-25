"""Distinct-user pilot report. Run from backend with python weekly_report.py."""
from datetime import datetime
from app import create_app
from app.routes.weekly import Event, WEEK


def report(events, today):
    opened, explored, insufficient = set(), set(), set()
    first_open, first_finish = {}, {}
    completed = set()
    for event in events:
        actor, week = event.actor, event.week
        if event.name == 'weekly_review_opened':
            opened.add(actor)
            if event.eligible:
                first_open[actor] = min(week, first_open.get(actor, week))
        elif event.name == 'weekly_review_completed':
            completed.add((actor, week))
            first_finish[actor] = min(week, first_finish.get(actor, week))
        elif event.name == 'category_drilldown_opened':
            explored.add(actor)
        elif event.name == 'weekly_review_insufficient_history':
            insufficient.add(actor)

    # A week starting W is reviewable from W+7 until W+14.
    mature = {a: w for a, w in first_finish.items() if w + 3 * WEEK <= today}
    return {
        'First eligible completion': (sum(pair in completed for pair in first_open.items()), len(first_open)),
        'Next-week return': (sum((a, w + WEEK) in completed for a, w in mature.items()), len(mature)),
        'Exploration': (len(opened & explored), len(opened)),
        'Insufficient history': (len(insufficient), len(opened)),
    }


if __name__ == '__main__':
    with create_app().app_context():
        events = Event.query.filter_by(version='guided-v1').yield_per(500)
        for name, (count, base) in report(events, datetime.utcnow().date()).items():
            rate = f'{count / base:.1%}' if base else 'N/A'
            print(f'{name}: {count}/{base} ({rate})')
