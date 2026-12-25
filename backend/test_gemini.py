from unittest import TestCase
from unittest.mock import Mock, patch

from app import create_app
from app.routes.ai import generate_gemini_advice


class GeminiTest(TestCase):
    def setUp(self):
        app = create_app('testing')
        app.config.update(GEMINI_API_KEY='test', GEMINI_MODEL='primary',
                          GEMINI_FALLBACK_MODELS=['secondary'],
                          GEMINI_API_URL='https://example.test/interactions')
        context = app.app_context()
        context.push()
        self.addCleanup(context.pop)
        self.data = dict(monthly_income=0, monthly_budget_goal=2000, category_breakdown={'food': 75},
                         analysis_period='30 days', recent_transactions=[])

    @patch('app.routes.ai.requests.post')
    def test_switch_on_overload(self, post):
        success = Mock(status_code=200)
        success.json.return_value = {'steps': [{'content': [{'text': '- One\n- Two\n- Three'}]}]}
        post.side_effect = [Mock(status_code=503), Mock(status_code=503), success]
        tips, meta = generate_gemini_advice(self.data, return_meta=True)
        self.assertEqual(tips, ['One', 'Two', 'Three'])
        self.assertEqual(meta, dict(source='gemini', model='gemini-3.5-flash-lite'))
        self.assertEqual([call.kwargs['json']['model'] for call in post.call_args_list],
                         ['primary', 'secondary', 'gemini-3.5-flash-lite'])

    @patch('app.routes.ai.requests.post')
    def test_fallback_is_labeled(self, post):
        post.return_value = Mock(status_code=503)
        tips, meta = generate_gemini_advice(self.data, return_meta=True)
        self.assertTrue(tips)
        self.assertEqual(meta, dict(source='fallback', model=None))
