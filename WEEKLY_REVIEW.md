# Weekly spending review pilot

## Setup

Use the README's backend virtual environment and frontend dependencies. From backend, check the configured database target and run `python -m flask --app main init-db` before starting the API. This is the additive migration for both new and existing databases. The project's SQLAlchemy create_all command creates missing weekly_reviews and weekly_events tables and leaves existing rows and tables alone. No Alembic history is checked in. Use stable private SECRET_KEY and JWT_SECRET_KEY settings. Start the app normally with `python main.py` and `npm start` from frontend in another shell.

Run `python -m unittest discover` from backend and `npm test -- --watchAll=false --runInBand` and `npm run build` from frontend.

## Data conventions

Weeks are UTC Mondays at midnight through the following Monday exclusive, matching dashboard custom dates and UTC created_at. There is no user zone setting. Browser-local history labels can differ near midnight. The dashboard list now filters by creation date like the summary so edits don't move expenses. The review includes all remaining expense rows, with DECIMAL cents and the existing USD display. There are no currency, refund, transfer or coverage fields. Income never offsets expenses and deleted transactions are absent. Ties use alphabetical category keys. Missing weeks show recorded zero and cannot establish actual zero. The dashboard's period picker never changes the review.

The card is for the latest completed week. Reload after a Monday rollover. A focus selected for the next review is compared when that review becomes available. Reopen to edit, or select No focus and finish to remove it. Corrections use the existing authenticated transaction PUT with only the category and review week.

## Isolated demo

Run `python weekly_demo.py` in backend instead of the normal API. This uses temporary in-memory SQLite, its own JWT secret and disabled weekly event writes. The Budget Coach uses the existing backend Gemini key and sends demo spending data to Google. Use fictional data only. Restart to reset. For a frontend configured for port 5053 use `python weekly_demo.py --port 5053`. In a separate PowerShell window in frontend run

```powershell
$env:REACT_APP_API_URL = 'http://127.0.0.1:5051'
$env:PORT = '3051'
$env:REACT_APP_DASHBOARD_DESIGN = 'original'
npm start
```

Use a dedicated browser profile at http://localhost:3051. Sign in as a@example.test or b@example.test with DemoOnly1. Keep real credentials out of the demo. For guided mode, use a second frontend shell with the same API URL, port 3052 and design 'guided'. Both frontends read the same API. For a quick comparison in guided mode visit /dashboard?design=original or /dashboard. The query override lasts for that visit only. The original build setting keeps the card hidden even on login and navigation.

### Facilitator key

Use the two completed Monday–Sunday weeks immediately before today in UTC. The original dashboard's Custom filter accepts these same dates. Both fictional datasets move from $170 to $215, up $45 (26.5%). Room rent stays at $100 and is the largest category. Transit rises $5 and cinema falls $5.

| Scenario | Largest increase | Evidence |
| --- | --- | --- |
| A | Food & Dining $30 → $75 | Groceries stay $30. Lunch delivery $12, dinner delivery $18 and noodle delivery $15 add $45. |
| B | Education $10 → $55 | Lab materials stay $10. A planned statistics textbook adds $45. |

These are fixture expectations. No participant outcomes have been collected.

### Session protocol

Give the participant the dates, hide the facilitator key and read the following task.

“Figure out what changed in your spending, show which transactions
explain it, and decide whether you would do anything differently next week.”

Rotate original A then guided B, guided A then original B, original B then guided A, guided B then original A. Reset between participants. Start timing at the task prompt and stop at the first correct explanation with supporting transactions. Record unaided success when the participant also states a decision, including no change. Note prompts, errors and reasoning without personal purchase details.

| Design version | Scenario | Unaided task completion | Time to correct explanation | Interpretation errors | Participant's reasoning |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
| | | | | | |

## Measurement

Run `python weekly_report.py` from backend against the configured pilot database. It prints distinct-user counts, denominators and rates for guided-v1, with N/A for an empty denominator. Inspect volumes with `SELECT name, week, COUNT(*) FROM weekly_events GROUP BY name, week ORDER BY week, name`.

An open means the card successfully loaded on the dashboard. At least one expense in each week makes an open eligible. This proxy cannot prove complete coverage. An open with either week empty also emits weekly_review_insufficient_history. Exploration counts openers who inspected a category at least once across the reporting period. Availability counts openers with any insufficient history. First completion uses each user's earliest eligible open and a completion for that exact review week.

Return uses each user's first completion, including those with limited data. For spending week starting W the next review is available from W+14 through W+20. Include users from W+21 UTC, even if follow-up data is missing. Count a return only for a completion for W+7. Users without that completion remain in the denominator.

Events carry only an HMAC pseudonym derived from the user ID, week, UTC time, version, event name, optional eligibility and database row ID. Rotating SECRET_KEY splits longitudinal cohorts. Logging is best effort and missed events can affect rates. Completion and focus saves are logged after persistence. Editing focus does not repeat completion. These engagement measures cannot establish explanation accuracy on their own.
