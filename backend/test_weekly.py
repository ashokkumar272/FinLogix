from datetime import date, datetime, timedelta
from unittest import TestCase
from unittest.mock import patch
from flask_jwt_extended import create_access_token
from app import create_app, db
from app.models import Transaction, TransactionCategory
from app.routes.weekly import Event, Review, WEEK
from weekly_demo import seed
from weekly_report import report

PATH = '/dashboard/weekly'


class WeeklyTest(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app('testing')
        cls.client = cls.app.test_client()

    def setUp(self):
        context = self.app.app_context()
        context.push()
        self.addCleanup(context.pop)
        db.create_all()
        self.addCleanup(db.drop_all)
        seed()
        self.login(1)
        self.week = self.read()['current']['start']

    def login(self, uid):
        self.headers = {'Authorization': 'Bearer ' + create_access_token(identity=str(uid))}

    def read(self):
        return self.client.get(PATH, headers=self.headers).get_json()

    def finish(self, focus=None):
        return self.client.put(PATH, headers=self.headers, json=dict(week=self.week, focus=focus))

    def test_reconcile_and_edit(self):
        data = self.read()
        self.assertEqual((data['leader'], data['delta'], data['percent']), ('food', 45, 26.5))
        for period, total in [('current', 215), ('prior', 170)]:
            p = data[period]
            query = dict(start_date=p['start'], end_date=p['end'])
            summary = self.client.get('/dashboard/summary', headers=self.headers, query_string=query).json
            self.assertEqual(p['total'], total)
            self.assertEqual(summary['summary']['total_expenses'], total)
        tid = data['current']['transactions'][0]['id']
        url = f'/transactions/{tid}'
        payload = dict(category='education', review_week=self.week)
        self.login(2)
        self.assertEqual(self.read()['leader'], 'education')
        self.assertEqual(self.client.put(url, headers=self.headers, json=payload).status_code, 404)
        self.login(1)
        self.assertEqual(self.client.put(url, headers=self.headers, json={'category': 'salary'}).status_code, 400)
        self.assertEqual(self.client.put(url, headers=self.headers, json=payload).status_code, 200)
        db.session.remove()
        self.assertEqual(self.read()['changes']['food'], 30)
        self.assertEqual(Event.query.one().name, 'transaction_recategorized')

    def test_state(self):
        self.assertEqual(self.finish('invalid').status_code, 400)
        for focus in (None, None, 'education', None, 'food', 'food'):
            self.assertEqual(self.finish(focus).status_code, 204)
            self.assertEqual(self.read()['focus'], focus)
        self.assertEqual(Review.query.count(), 1)
        self.assertEqual(Event.query.filter_by(name='weekly_review_completed').count(), 1)
        self.login(2)
        self.assertFalse(self.read()['completed'])
        self.login(1)
        with patch('app.routes.weekly.review_week', return_value=date.fromisoformat(self.week) + WEEK):
            self.assertEqual(self.read()['previousFocus'], 'food')
            self.assertEqual(self.finish().status_code, 409)

    def test_demo_login(self):
        with patch.dict(self.app.config, REVIEW_DEMO=True):
            response = self.client.post('/auth/login', json=dict(email='b@example.test', password='DemoOnly1'))
            self.headers = {'Authorization': 'Bearer ' + response.json['access_token']}
            self.assertEqual(self.read()['changes']['education'], 45)
            self.client.post(PATH + '/events', headers=self.headers,
                             json=dict(week=self.week, name='weekly_review_opened'))
            self.assertEqual(self.finish('education').status_code, 204)
            self.assertEqual(Event.query.count(), 0)

    @patch('app.routes.weekly.review_week', return_value=date(2025, 12, 29))
    def test_boundary(self, _):
        Transaction.query.delete()
        self.assertFalse(self.read()['eligible'])
        def add(day, category, amount):
            db.session.add(Transaction(user_id=1, type='EXPENSE', category=TransactionCategory(category),
                                       amount=amount, created_at=datetime.fromisoformat(day)))
            db.session.commit()
        add('2026-01-04T23:59:59', 'food', '10.45')
        add('2026-01-05', 'housing', 99)
        self.assertIsNone(self.read()['percent'])
        add('2025-12-22', 'education', '10.45')
        self.assertIsNone(self.read()['leader'])
        self.assertEqual(self.read()['changes'], {'food': 10.45, 'education': -10.45})
        add('2025-12-28', 'education', 1)
        self.assertEqual(self.read()['leader'], 'education')
        self.assertEqual(self.read()['delta'], -1)

    def test_report(self):
        def track(name):
            response = self.client.post(PATH + '/events', headers=self.headers, json=dict(name=name, week=self.week))
            self.assertEqual(response.status_code, 204)
        track('weekly_review_opened')
        track('weekly_review_opened')
        track('category_drilldown_opened')
        self.finish()
        self.login(2)
        Transaction.query.filter_by(user_id=2).delete()
        db.session.commit()
        track('weekly_review_opened')
        week = date.fromisoformat(self.week)
        self.assertEqual(report(Event.query.all(), week + 2 * WEEK)['Next-week return'], (0, 0))
        self.assertEqual(list(report(Event.query.all(), week + 3 * WEEK).values()),
                         [(1, 1), (0, 1), (1, 2), (1, 2)])
        self.login(1)
        with patch('app.routes.weekly.review_week', return_value=week + WEEK):
            self.week = (week + WEEK).isoformat()
            self.finish()
        self.assertEqual(report(Event.query.all(), week + 3 * WEEK)['Next-week return'], (1, 1))
