# FinLogix

Personal finance dashboard for recording transactions, visualizing spending, and exploring AI-generated spending summaries.

[Open FinLogix](https://fin-logix.vercel.app/)

![finlogix project preview](https://raw.githubusercontent.com/ashokkumar272/ashok-kumar-portfolio/main/assets/finlogix.png)

## Try the dashboard

Record a sample income of 3,000 and a grocery expense of 75 for the same month. Compare the transactions with the category chart. The expected balance change is +2,925. Gemini-powered summaries require a configured API key.

## Local development

### Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 16+ |
| Python | 3.11+ |
| PostgreSQL | 12+ |
| npm | 8+ |
| pip | latest |

### 1. Clone the repo

```bash
git clone https://github.com/ashokkumar272/FinLogix.git
cd FinLogix
```

### 2. Database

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

Create `backend/.env`:

```env
# Flask
FLASK_ENV=development
SECRET_KEY=change-me-in-production

# JWT
JWT_SECRET_KEY=change-me-in-production

# Database (choose one)
DEV_DATABASE_URL=postgresql://postgres:your_password@localhost/finlogix_dev

# Gemini AI
GEMINI_API_KEY=your-gemini-api-key
# Optional — defaults to gemini-2.0-flash endpoint
# GEMINI_API_URL=https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent

# Server
PORT=5000
```

Initialize the database and start the server:

```bash
python main.py
```

The API will be available at `http://localhost:5000`.

### 4. Frontend

Open a second terminal at the repository root.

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
| `SECRET_KEY` | **Yes** | insecure default | Flask session secret |
| `JWT_SECRET_KEY` | **Yes** | insecure default | JWT signing secret |
| `DEV_DATABASE_URL` | **Yes** (dev) | — | PostgreSQL connection string for development |
| `PROD_DATABASE_URL` | **Yes** (prod) | — | PostgreSQL connection string for production |
| `GEMINI_API_KEY` | **Yes** | — | Google Gemini API key for AI insights |
| `GEMINI_API_URL` | No | Gemini 2.0 Flash endpoint | Override Gemini API endpoint |
| `PORT` | No | `5000` | Port the Flask server listens on |

---


## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login and receive JWT tokens |
| GET | `/api/auth/profile` | Get current user profile |
| GET | `/api/transactions` | List transactions (paginated) |
| POST | `/api/transactions` | Create a transaction |
| PUT | `/api/transactions/:id` | Update a transaction |
| DELETE | `/api/transactions/:id` | Delete a transaction |
| GET | `/api/dashboard/summary` | Income / expense / balance totals |
| GET | `/api/dashboard/charts` | Chart data for analytics |
| POST | `/api/ai/analyze` | Get AI-powered spending analysis |
| POST | `/api/ai/advice` | Get personalized financial advice |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Tailwind CSS, Chart.js, React Router 7 |
| Backend | Flask 3.0, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-SocketIO |
| Database | PostgreSQL 12+ |
| AI | Google Gemini 2.0 Flash |
| Real-time | Socket.IO (eventlet) |

---
