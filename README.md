# AI Planner

AI Planner is a React + FastAPI + Postgres starter app for scheduling dated, timed planner items with priorities. It includes a chat surface that can answer questions like "what do I have tomorrow at 3pm?" and a browser voice mode for speaking questions and hearing answers.

## Stack

- Frontend: React, TypeScript, Vite
- Backend: FastAPI, SQLAlchemy async, Pydantic
- Database: Postgres
- AI: optional OpenAI Responses API integration for more natural chat replies
- Voice: browser Web Speech APIs for speech-to-text and text-to-speech

## Local Setup

### Docker

1. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

2. Start the full app:

   ```bash
   docker compose up --build
   ```

3. Open:

   - Frontend: http://localhost:5173
   - Backend docs: http://localhost:8000/docs

The app runs without an OpenAI key. Add `OPENAI_API_KEY` in `.env` to let the backend polish chat answers with AI.

### Without Docker

You still need a running Postgres database. Create a database/user that matches `.env.example`, or update `DATABASE_URL`.

Backend:

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r backend\requirements.txt
$env:DATABASE_URL="postgresql+psycopg://ai_planner:ai_planner_password@localhost:5432/ai_planner"
cd backend
..\.venv\Scripts\python -m uvicorn app.main:app --reload
```

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

## Core API

- `GET /health` checks service status.
- `POST /api/plans` creates a planner item.
- `GET /api/plans?date=2026-05-18&start_time=09:00&end_time=12:00` lists matching items.
- `PATCH /api/plans/{id}` updates an item.
- `DELETE /api/plans/{id}` deletes an item.
- `POST /api/chat` answers schedule questions using the database.

## Deployment Path

For real users, deploy the backend and frontend separately:

- Backend: Render, Fly.io, Railway, AWS ECS, or a VPS running Docker.
- Database: managed Postgres from Supabase, Neon, Render, Railway, or AWS RDS.
- Frontend: Vercel, Netlify, Cloudflare Pages, or static hosting behind a CDN.

Set production env vars:

- `DATABASE_URL`
- `BACKEND_CORS_ORIGINS`
- `OPENAI_API_KEY` if AI-polished answers are enabled
- `OPENAI_MODEL`
- `VITE_API_BASE_URL`

Before launch, replace `AUTO_CREATE_TABLES=true` with Alembic migrations, add user authentication, and enable HTTPS-only cookies or token-based auth.
