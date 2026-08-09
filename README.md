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

## Cloud Run Public Demo

The root `Dockerfile` builds the React frontend and FastAPI backend into a single container. Cloud Run exposes this container at one HTTPS URL, and FastAPI serves both the frontend and the `/api` endpoints.

This deployment is a shared demo. It has no user authentication, so every visitor can see and modify the same planner items.

### Prerequisites

1. Create a Neon Postgres project and copy its pooled connection string. Choose a region near your users.
2. Create a Google Cloud project with billing enabled.
3. In Google Cloud, enable Cloud Run, Cloud Build, Artifact Registry, and Secret Manager APIs.
4. Open Cloud Shell in the Google Cloud Console and clone this repository.

### Store Secrets

In Cloud Shell, store the Neon connection string as a secret. The application accepts a standard Neon `postgresql://` URL and converts it to the async Psycopg format at runtime.

```bash
printf '%s' 'NEON_CONNECTION_STRING' | gcloud secrets create ai-planner-database-url --data-file=-
```

If you want AI-polished answers, store the OpenAI key separately:

```bash
printf '%s' 'OPENAI_API_KEY' | gcloud secrets create ai-planner-openai-key --data-file=-
```

### Deploy

Run this from the repository root in Cloud Shell. `asia-south1` is Mumbai; choose another supported region if your Neon database is elsewhere.

```bash
gcloud run deploy ai-planner \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --min-instances 0 \
  --max-instances 1 \
  --set-env-vars AUTO_CREATE_TABLES=true,OPENAI_MODEL=gpt-5 \
  --update-secrets DATABASE_URL=ai-planner-database-url:latest,OPENAI_API_KEY=ai-planner-openai-key:latest
```

To deploy without the optional OpenAI integration, omit the `OPENAI_API_KEY` secret and remove `OPENAI_API_KEY=ai-planner-openai-key:latest` from the command.

Cloud Run prints the public HTTPS URL after a successful deployment. Use the Cloud Run dashboard to set a billing budget and alert before sharing the app widely.
