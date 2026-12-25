# FinLogix

Personal finance dashboard for recording transactions, visualizing spending, and exploring AI-generated spending summaries.

[Open FinLogix](https://fin-logix.vercel.app/)

## Screenshots

The dashboard shows monthly cash flow, compares spending across two completed weeks, and lists recent transactions. All screenshots use demo data.

![FinLogix dashboard with monthly cash flow and a weekly spending comparison](docs/screenshots/dashboard.jpg)

| Transaction history | Financial insights |
| --- | --- |
| [![Search and filter transactions by category and date](docs/screenshots/transactions.jpg)](docs/screenshots/transactions.jpg) | [![Spending by category and month-over-month changes](docs/screenshots/insights.jpg)](docs/screenshots/insights.jpg) |
| **Add a transaction** | **Sign in** |
| [![Record an expense or income and choose a category](docs/screenshots/add-transaction.jpg)](docs/screenshots/add-transaction.jpg) | [![FinLogix email and password sign-in screen](docs/screenshots/sign-in.jpg)](docs/screenshots/sign-in.jpg) |

<details>
<summary>View the mobile dashboard</summary>

<img src="docs/screenshots/mobile-dashboard.jpg" width="320" alt="Mobile cash flow summary, weekly spending review, and bottom navigation">

</details>

## Try the dashboard

Record a sample income of 3,000 and a grocery expense of 75 for the same month. Compare the transactions with the category chart. The expected balance change is +2,925. Gemini-powered summaries require a configured API key.

## Local development

### Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 16+ |
| Python | 3.11+ (tested on 3.12) |
| PostgreSQL | 12+ *(optional locally — defaults to SQLite)* |
| npm | 8+ |
| pip | latest |

### 1. Clone the repo

```bash
git clone https://github.com/ashokkumar272/FinLogix.git
cd FinLogix
```

### 2. Database (Optional for Local Dev)

Local development defaults to a local SQLite database (`sqlite:///finlogix_dev.db`) out of the box. To use PostgreSQL instead:

```sql
CREATE DATABASE finlogix_dev;
-- If your user is not 'postgres', adjust accordingly
GRANT ALL PRIVILEGES ON DATABASE finlogix_dev TO postgres;
```

### 3. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Copy `backend/.env.example` to `backend/.env` and update your keys:

```env
# Flask
FLASK_ENV=development
FLASK_CONFIG=development
SECRET_KEY=change-me-in-production

# JWT
JWT_SECRET_KEY=change-me-in-production

# Database (defaults to local SQLite; uncomment PostgreSQL URL if preferred)
DEV_DATABASE_URL=sqlite:///finlogix_dev.db
# DEV_DATABASE_URL=postgresql://postgres:your_password@localhost:5432/finlogix_dev

# Gemini AI (Interactions API)
GEMINI_API_KEY=your-gemini-api-key
GEMINI_API_URL=https://generativelanguage.googleapis.com/v1beta/interactions
GEMINI_MODEL=gemini-4-hydrogen
GEMINI_FALLBACK_MODELS=gemini-4-helium

# Server
PORT=5000
```

Initialize the database tables and start the server:

```bash
flask --app main.py init-db
python main.py
```

The API will be available at `http://localhost:5000`.

### 4. Frontend

Open a second terminal at the repository root. Optionally copy `frontend/.env.example` to `frontend/.env` to customize `REACT_APP_API_URL` (defaults to `http://localhost:5000`).

```bash
cd frontend
npm install
npm start
```

The app will open at `http://localhost:3000`.

### Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `FLASK_ENV` | No | `development` | Flask environment (`development` / `production`) |
| `FLASK_CONFIG` | No | `development` | Config profile (`development` / `production` / `testing`) |
| `SECRET_KEY` | **Yes** | insecure default | Flask session secret |
| `JWT_SECRET_KEY` | **Yes** | insecure default | JWT signing secret |
| `DEV_DATABASE_URL` | No | `sqlite:///finlogix_dev.db` | Development database URI (SQLite or PostgreSQL; `postgres://` normalized automatically) |
| `PROD_DATABASE_URL` | **Yes** (prod) | — | PostgreSQL connection string for production |
| `GEMINI_API_KEY` | **Yes** | — | Google Gemini API key (`x-goog-api-key`) for AI advice |
| `GEMINI_API_URL` | No | `https://generativelanguage.googleapis.com/v1beta/interactions` | Gemini Interactions API endpoint (also supports `:generateContent`) |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | Primary Gemini model for personalized financial advice |
| `GEMINI_FALLBACK_MODELS` | No | `gemini-4-helium` | Comma-separated fallback Gemini models used on `429`/`503` errors |
| `PORT` | No | `5000` | Port the Flask/Socket.IO server listens on |
| `REACT_APP_API_URL` | No | `http://localhost:5000` | Frontend base URL for backend API requests (`frontend/.env`) |

---

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/signup` | Register a new user and receive JWT token |
| POST | `/auth/login` | Authenticate user and receive JWT token |
| GET / PUT | `/auth/profile` | View or update current user profile & budget goal |
| GET / POST | `/transactions` | List or create transactions (supports audio memo upload) |
| PUT / DELETE | `/transactions/:id` | Update or delete a transaction |
| GET | `/dashboard/summary` | Income, expense, and balance totals |
| GET | `/dashboard/category-breakdown` | Category breakdown with percentages |
| GET | `/dashboard/monthly-trends` | Monthly income, expense, and balance trends |
| GET | `/dashboard/stats` | Month-over-month comparison and top expense insights |
| GET | `/ai/insights` | Spending trend and ratio alerts |
| POST | `/ai/budget-suggestions` | Category budget targets for a target savings rate |
| GET | `/ai/spending-forecast` | End-of-month projected spending scenarios |
| POST | `/ai/personalized-advice` | Gemini 4 personalized budgeting advice (with model failover) |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Tailwind CSS, Chart.js, React Router 7 |
| Backend | Flask 3.0, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-SocketIO |
| Database | PostgreSQL 12+ (SQLite supported for local development) |
| AI | Google Gemini 4 (`gemini-4-hydrogen` / `gemini-4-helium` via Interactions API) |
| Real-time | Socket.IO (`eventlet>=0.36.1` for Python 3.12+ compatibility) |

---
