# Cypher — Setup Guide

About 15 minutes. You run two things side by side: the **backend** (port 8000) and the **frontend** (port 5173).

## 1. Install the prerequisites
| Tool | Version | Check |
|---|---|---|
| Python | 3.10 or newer (3.12 tested) | `python --version` (Windows: `py --version`) |
| Node.js | 20.19+ or 22+ (22 tested) — Vite 7 requires this | `node -v` |
| npm | comes with Node | `npm -v` |

Python: https://www.python.org/downloads (Windows: tick **Add python.exe to PATH**).
Node: https://nodejs.org (LTS). No database server needed.

Open the `cypher` folder in VS Code and open **two terminals** (Terminal → New Terminal, then `+`).

## 2. Backend (Terminal 1)
```bash
cd backend
python -m venv .venv
```
Activate the virtual environment:
```bash
# Windows PowerShell
.venv\Scripts\Activate.ps1
# Windows cmd
.venv\Scripts\activate.bat
# macOS / Linux
source .venv/bin/activate
```
(PowerShell says scripts are disabled? Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.)

Install and configure:
```bash
pip install -r requirements.txt
cp .env.example .env            # Windows: copy .env.example .env
```
Generate your JWT secret and paste it after `JWT_SECRET=` in `backend/.env`:
```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```
Everything else in `.env` can stay as it is for local development.

Start the API:
```bash
uvicorn app.main:app --reload --port 8000
```
Check: http://localhost:8000/api/health → `{"status":"ok","ai":false}`
Interactive docs: http://localhost:8000/api/docs

On start it connects to MongoDB (set `MONGODB_URI` in `.env`, see **DATABASE.md**) and creates any missing
indexes. Collections appear when the first document is saved. If MongoDB is not reachable, `/api/health` returns 503.

## 3. Frontend (Terminal 2)
```bash
cd frontend
npm install
cp .env.example .env            # Windows: copy .env.example .env
npm run dev
```
Open http://localhost:5173. `frontend/.env` holds one line, `VITE_API_URL=http://localhost:8000/api`.
Restart `npm run dev` after editing it.

> Use `http://localhost:5173` (or `127.0.0.1:5173`) — both are allowed by the backend's CORS list.
> Keep the frontend and API on the same host name style while developing (both `localhost`).

## 4. Environment variables

**backend/.env**
| Variable | Meaning | Default |
|---|---|---|
| `APP_ENV` | `development` or `production` (production enforces strong settings) | development |
| `MONGODB_URI` | MongoDB connection string (local or Atlas `mongodb+srv://…`) | `mongodb://localhost:27017` |
| `MONGODB_DB` | Database name | `cypher` |
| `JWT_SECRET` | Signs access tokens. **Required in production**, 32+ chars | random per run in dev |
| `JWT_ALGORITHM` | Signing algorithm | HS256 |
| `ACCESS_TOKEN_MINUTES` | Access token lifetime | 15 |
| `REFRESH_TOKEN_DAYS` | Login session lifetime | 7 |
| `COOKIE_SECURE` | Send the refresh cookie only over HTTPS | false (must be true in production) |
| `COOKIE_SAMESITE` | `lax`, `strict` or `none` | lax |
| `COOKIE_DOMAIN` | Usually blank | blank |
| `FRONTEND_ORIGINS` | Exact allowed browser origins, comma-separated | localhost:5173, 127.0.0.1:5173 |
| `GEMINI_API_KEY` | Optional AI features | blank = off |
| `GEMINI_MODEL` | Gemini model name | gemini-2.5-flash |
| `RATE_LIMIT_ENABLED` | Login throttling | true |

**frontend/.env**
| Variable | Meaning | Default |
|---|---|---|
| `VITE_API_URL` | Backend API base URL (public; no secrets) | http://localhost:8000/api |

Full explanation of the token settings: **JWT_GUIDE.md**.

## 5. API keys — what you need
**Nothing is required to run Cypher.** JWT needs no third-party key: you create `JWT_SECRET` yourself (step 2).

Optional — AI features (interview feedback, resume suggestions):
1. Create a key in Google AI Studio: https://aistudio.google.com/apikey
2. Put it in **`backend/.env`** as `GEMINI_API_KEY=...` and restart the backend.
3. `/api/health` now shows `"ai":true`; the Resume page shows "Get AI suggestions" and the mock interview
   says feedback comes from Gemini.

Rules: the key goes in the backend only (anything in `frontend/.env` is public); `.env` is git-ignored;
never paste keys into chat or commit them. If a call fails, Cypher falls back to its rule-based feedback.
Untested with a live key: try it once and tell me if the response format needs adjusting.

## 6. First-run walkthrough
1. **Register** at /register (password: 8+ chars, a letter and a number).
2. **Analyze Job** — paste a description naming skills, e.g.
   *"Data Analyst with Python, SQL, Excel, statistics, Power BI, data visualization, communication and problem-solving."*
3. **My Resume** — upload a PDF/DOCX/TXT resume. You get a keyword match and a missing-skills table.
4. **Skill Gaps** — rate yourself, Save. **Preparation Plan** — tick tasks.
5. **Assessments** — answer 8 questions, submit, review. **Mock Interview** — type answers, finish, read feedback.
6. **Progress** — watch the line chart build up. **Settings** — change profile/password.
7. Refresh the page: you stay logged in. **Log out** (sidebar) ends the session.

## 7. Run the tests (optional)
```bash
cd backend
pip install -r requirements-dev.txt
pytest
```

## 8. Troubleshooting
| Symptom | Fix |
|---|---|
| "Cannot reach the server. Is the backend running?" | Start uvicorn; check `VITE_API_URL`; open /api/health |
| CORS error in the browser console | Your frontend's exact origin must be in `FRONTEND_ORIGINS` (e.g. `http://localhost:5173`); restart the backend |
| Logged out on every page refresh | Cookie not being stored: use `localhost` for both apps, not an IP for one and a name for the other. Don't block cookies for localhost |
| Logged out after restarting backend | `JWT_SECRET` is blank, so a new random one is made each run. Set it in `.env` |
| `ModuleNotFoundError` | Virtual environment not activated, or `pip install -r requirements.txt` not run |
| `uvicorn: command not found` | Activate the venv, or use `python -m uvicorn app.main:app --reload` |
| Port in use | `--port 8001` and update `VITE_API_URL` and `FRONTEND_ORIGINS` accordingly |
| Resume "could not find readable text" | Scanned/image PDF. Export a text PDF or use DOCX |
| `.doc` rejected | Save as DOCX or PDF |
| "Analyze a job first" on resume upload | Resumes are scored against a job: complete step 2 |
| Blank page after `npm run dev` | Node too old (`node -v` must be 20.19+/22+); run `npm install` again |
| Start over with empty data | In `mongosh`: `use cypher` then `db.dropDatabase()` (or drop it in Atlas / Compass) |
| `ServerSelectionTimeoutError` / health 503 | MongoDB is not running, or Atlas Network Access does not allow your IP, or the password in the URI is wrong / not URL-encoded |

## 9. Going to production (outline)
1. Backend `.env`: `APP_ENV=production`, strong `JWT_SECRET`, `COOKIE_SECURE=true`,
   `FRONTEND_ORIGINS=https://your-frontend`, a MongoDB Atlas `MONGODB_URI`.
2. Serve the API over HTTPS behind a reverse proxy; run `uvicorn app.main:app --host 0.0.0.0 --port 8000`
   (add `--proxy-headers` behind a proxy). API docs are disabled automatically in production.
3. Frontend: set `VITE_API_URL` to the public API URL, `npm run build`, host `frontend/dist` on a static
   host with a fallback to `index.html` (React Router needs it).
4. Frontend and API on different registrable domains? Set `COOKIE_SAMESITE=none` (requires HTTPS). Hosting both
   under one domain (e.g. `app.example.com` and `api.example.com`) is simpler and safer.
This is an outline; deployment was not tested.
