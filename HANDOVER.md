# Cypher — Project Handover

Written for whoever picks this up next (you, a teammate, or another AI session). Facts only; "verified" means
it was actually run, "not verified" means it was not.

## 1. What this project is
**Cypher** (earlier names in this chat: JobReady AI, CareerForge) is a job-readiness platform: analyze a job
description, compare a resume with it, rate skills, follow a 14-day plan, take a quiz, practise interview
answers, track applications and a readiness score. It is a Full Stack CIE project.

## 2. How the chat got here
1. Started from a prototype image (15 screens) and a plan for a React + Vite frontend with mock data.
2. Built a first full stack: React frontend + **Node/Express + SQLite** backend (`careerforge-fullstack.zip`).
   **That version is superseded**; don't mix it with this one.
3. You uploaded `Cypher_Frontend_Internals.zip`: your own, nicer frontend (Cypher branding, localStorage demo data,
   docs pointing at FastAPI + Gemini). You asked to build on it with a full backend, database and JWT setup.
4. This deliverable keeps your frontend design/CSS/logo/Landing page and replaces the localStorage layer
   with a **FastAPI** backend. Update: the database was then switched from SQLAlchemy/SQLite to **MongoDB (PyMongo)**
   at your request; the HTTP API and frontend are unchanged.

## 3. What is in the package
```
cypher/
├── README.md        overview, what changed, limitations
├── SETUP.md         step-by-step run instructions, env vars, API keys, troubleshooting
├── JWT_GUIDE.md     token design, configuration, testing, production notes
├── DATABASE.md      collections, indexes, MongoDB Atlas / local, backup
├── HANDOVER.md      this file
├── frontend/        React 19 + Vite 7 + React Router 7 (your project, API-connected)
└── backend/         FastAPI app, tests, requirements, .env.example
```

### Backend map (`backend/app/`)
| File | Purpose |
|---|---|
| `main.py` | app, CORS (exact origins + credentials), security headers, error format `{detail}` |
| `config.py` | env settings; refuses weak secret / insecure cookie in production |
| `database.py`, `models.py` | PyMongo client, integer-id counters, collection/index definitions (11 collections + counters) |
| `security.py` | bcrypt hashing, JWT create/verify, refresh-token hashing |
| `deps.py` | `get_current_user` (Bearer JWT) |
| `ratelimit.py` | in-memory IP throttle + per-email lockout |
| `routers/auth.py` | register, login, refresh (rotation + replay detection), logout(-all), profile, password, delete |
| `routers/career.py` | job analysis, resume upload, skills, plan, dashboard, progress, optional AI |
| `routers/learning.py` | assessments, interview, applications CRUD |
| `services/skills.py` | keyword skill catalog + resume scoring |
| `services/scoring.py` | readiness formula, snapshots, activity |
| `services/parser.py` | PDF/DOCX/TXT text extraction (5 MB limit) |
| `services/feedback.py` | rule-based interview feedback; Gemini calls (optional) |
| `services/content.py` | quiz bank, interview prompts, 14-day plan |

### Frontend map (`frontend/src/`)
`services/api.js` (all HTTP, in-memory access token, auto-refresh on 401, single-flight refresh),
`context/AuthContext.jsx`, `components/ProtectedRoute.jsx`, `hooks/useApi.js`, `constants.js`,
`pages/*` (Landing and NotFound untouched from your upload; the rest rewritten to call the API with your
original class names/markup), `components/ProgressChart.jsx` (now data-driven).
Removed: `utils/careerData.js` (all localStorage logic), `API_KEYS_SETUP.md`.

## 4. Key decisions (and why)
| Decision | Reason |
|---|---|
| FastAPI instead of Express | Your uploaded README already planned FastAPI + Gemini |
| Access JWT in memory + refresh token in HttpOnly cookie | Long-lived credential unreadable by JS (XSS); no token in localStorage |
| Refresh rotation + replay detection + 10 s grace | Detects stolen cookies; grace avoids false logouts with two tabs / StrictMode |
| Refresh tokens stored hashed | A database leak doesn't expose usable tokens |
| Quiz graded server-side; answers not sent to browser | Prevents reading answers from the network tab |
| Missing readiness components = 0 (was 55/50 placeholders) | Honest score; weights 35/20/25/20 unchanged. **Behaviour change vs your original** |
| MongoDB via `MONGODB_URI` (Atlas or local); integer `_id` from a counter collection | Requested by you. Integer ids keep the API/frontend identical; TTL index auto-purges expired refresh tokens |
| AI optional, never required | App must work with no key; rule-based fallback is labelled as such |
| Skill detection by keywords | Deterministic and explainable in a viva; not semantic |

## 5. Verification status
**Verified (actually run):**
- 22 backend tests pass (`cd backend && pip install -r requirements-dev.txt && pytest`): registration/validation,
  login errors identical for unknown/wrong, lockout, tampered/expired/forged/`alg:none`/wrong-type tokens,
  refresh rotation, replay revocation, grace window, password change revoking sessions, account deletion,
  job/resume (TXT, DOCX, generated PDF) scoring, readiness arithmetic, assessment grading + hidden answers,
  cross-user isolation (assessments, applications), rule-based interview feedback, AI-off behaviour.
- Frontend `npm ci && npm run build` succeeds (Node 22), no new dependencies added.
- Your real `frontend/src/services/api.js` was run against the live server with a cookie jar: 19 checks
  (register, session restore, 401→auto-refresh→retry, 3 parallel calls sharing one refresh, full feature flow,
  logout, re-login).

**Not verified:**
- Clicking through the UI in a real browser (layout, visual regressions, MediaRecorder, drag/drop).
- Gemini calls with a real key (written to Google's documented REST format; fallback exists if it fails).
- MongoDB Atlas and MongoDB 5–8 (sandbox only had a 4.0.3 server; PyMongo 4.8 was used there).
- Production deployment, HTTPS/cookie behaviour across different domains.
- Old `.doc`, scanned PDFs, very unusual PDF/DOCX layouts.

## 6. Known limitations / things a reviewer may ask
- "ATS score" is a keyword-overlap estimate, labelled as such in the UI.
- Keyword list is fixed (18 skills in `skills.py`); extend `CATALOG` to add more.
- Rate limiter is in memory (per process). Behind a proxy, client IP may be the proxy's.
- No email verification / password reset email; reminder toggles are stored but nothing sends mail.
- No migrations tool (see DATABASE.md §6). Expired refresh tokens are not auto-purged.
- Error messages for validation come as `field: message` (e.g. `title: String should have at least 2 characters`).
- Registering with an existing email reveals that the email exists (usual trade-off; login does not leak).
- Interview audio recording downloads to the user's device; it is never uploaded.
- The mock-interview and assessment content is generic analytics content, not per-role.

## 7. Suggested next steps (in priority order)
1. Run through SETUP.md §6 in a browser and note any UI problems.
2. Test Gemini with a real key (interview + resume suggestions) and adjust `services/feedback.py` if needed.
3. Decide how document-shape changes will be handled (scripts), and add Atlas backups.
4. Role-specific question banks and plan content (currently one generic set).
5. Email verification + password reset; real reminder delivery.
6. Move the rate limiter to Redis if running more than one process.
7. Add frontend tests (Vitest/Playwright) and CI running `pytest` + `npm run build`.
8. Deploy (HTTPS, `APP_ENV=production`, MongoDB Atlas) and re-check cookie settings.

## 8. Commands cheat-sheet
```bash
# backend
cd backend && python -m venv .venv && source .venv/bin/activate    # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements.txt && cp .env.example .env            # then set JWT_SECRET
uvicorn app.main:app --reload --port 8000                          # docs: /api/docs
pytest                                                             # needs requirements-dev.txt

# frontend
cd frontend && npm install && cp .env.example .env && npm run dev  # http://localhost:5173
npm run build
```
Secret generator: `python -c "import secrets; print(secrets.token_urlsafe(64))"`

## 9. Gotchas learned during the build
- Node ≥ 20.19 is required by Vite 7. Python ≥ 3.10 for the type-hint syntax used.
- Keep frontend and API on the same hostname style (`localhost` both) in development, or the refresh cookie
  may not be sent.
- React StrictMode runs effects twice in dev: handled by single-flight refresh + backend grace window.
- bcrypt truncates at 72 bytes: longer passwords are rejected rather than silently cut.
- `FRONTEND_ORIGINS` must list exact origins (scheme + host + port); `*` cannot be used with cookies.
- Changing `JWT_SECRET` logs everyone out.

## 10. Open questions for you
- Atlas free tier (M0) is fine for a demo. Confirm your Atlas connection string works from your deployment host.
- Do you want role-specific content (different quizzes/plans for Software Engineer vs Data Analyst)?
- Is Gemini the AI provider you want to keep, or should it be switched (the integration is isolated in
  `services/feedback.py`)?
- Does your CIE rubric need specific artefacts (ER diagram, test report, API doc export)? Swagger JSON is at
  `/api/openapi.json` while running in development.
