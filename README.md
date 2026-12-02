# Cypher — Job Readiness Platform

Your Cypher frontend, now connected to a real backend, database and JWT login.

```
cypher/
├── frontend/      React 19 + Vite + React Router        → http://localhost:5173
├── backend/       FastAPI + PyMongo (MongoDB) + JWT            → http://localhost:8000/api
├── SETUP.md       Start here: step-by-step setup
├── JWT_GUIDE.md   How login tokens work and how to configure them
└── DATABASE.md    Collections, indexes, Atlas / local MongoDB, backups
```

| Layer | What it uses |
|---|---|
| Frontend | React, React Router, your existing Cypher design/CSS/logo (no new dependencies) |
| API | FastAPI (interactive docs at `/api/docs`) |
| Database | MongoDB (local server or MongoDB Atlas free tier) via PyMongo |
| Auth | bcrypt passwords, short-lived JWT access token + rotating HttpOnly refresh cookie |
| AI (optional) | Google Gemini for interview feedback and resume suggestions; off unless you add a key |

## What changed from the uploaded frontend
- **localStorage demo data is gone.** Everything is stored per user in the database.
- **Login is real**: register, login, logout, log out of all devices, change password, delete account.
- **Dashboard pages are protected**; a logged-out visitor is sent to `/login`.
- **Resume upload really parses PDF / DOCX / TXT** on the server (the old frontend only read `.txt`).
- **Assessments are graded on the server**, correct answers never reach the browser, and
  `/dashboard/assessments/:id` now shows a review of a finished attempt.
- **`/dashboard/applications/:id`** shows an application's detail and lets you change its status.
- **Progress chart uses your real history** instead of fixed demo values.
- **Readiness no longer assumes numbers.** The old formula filled missing parts with 55 (resume) and
  50 (assessments), so a brand-new user saw about 17%. Missing parts now count as 0, so a new
  account shows 0% and the score rises only as you do things. Weights are unchanged:
  35% skill ratings, 20% preparation tasks, 25% resume match, 20% assessments.
- **Mock interview** answers are submitted for feedback. Without an AI key, simple rules score
  length, structure and evidence. They cannot judge whether an answer is correct, and the
  screen says so.

## Honest limitations
- Skill detection is keyword matching against a built-in list (`backend/app/services/skills.py`). A skill not in the list is not detected. The resume "ATS score" is a
  keyword estimate, not a real ATS score.
- Scanned/image-only PDFs and old `.doc` files cannot be read.
- Gemini integration follows Google's documented REST API but was **not tested with a live key**.
- Tested against a real MongoDB **4.0.3** server and an in-memory fake (`mongomock`). It was **not** run against
  MongoDB Atlas itself or a current MongoDB 7/8 server; only basic operations are used, but test your Atlas connection once.
- No multi-document transactions: a failure between two writes (e.g. a record and its activity log) can leave one of them missing.
- No email verification or password-reset-by-email. Reminders are saved as preferences only; nothing sends email.
- The login rate limiter is in memory, which is fine for one server process only.
- Indexes are created automatically at start-up. MongoDB is schemaless, so there are no table migrations; see DATABASE.md for changing document shapes.

## Verified
- Backend: 22 automated tests pass (`cd backend && pytest`): auth, JWT tampering/expiry/alg=none,
  refresh rotation and replay detection, per-user data isolation, uploads, scoring, grading.
- Frontend: production build succeeds; your real `src/services/api.js` was exercised end to end
  against the running server (19 checks: session restore, auto-refresh, parallel refresh, upload, full flow).
- Not done: clicking through the UI in a real browser. Please do the walkthrough in SETUP.md §6.
