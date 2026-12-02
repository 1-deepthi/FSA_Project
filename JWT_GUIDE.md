# Cypher — JWT & Login Guide

## 1. The design in one picture
Cypher uses **two tokens**:

| | Access token | Refresh token |
|---|---|---|
| Format | JWT (signed, HS256) | Random opaque string |
| Lifetime | 15 minutes (`ACCESS_TOKEN_MINUTES`) | 7 days (`REFRESH_TOKEN_DAYS`) |
| Where it lives | **JavaScript memory only** | **HttpOnly cookie** (JS cannot read it) |
| Sent how | `Authorization: Bearer <jwt>` on every API call | Browser attaches the cookie to `/api/auth/*` only |
| Stored on server | No (stateless, verified by signature) | Yes, as a **SHA-256 hash** in `refresh_tokens` |
| Can be revoked | Not individually (expires in 15 min) | Yes (logout, password change, theft detection) |

Why not one long-lived JWT in `localStorage`? Any script injected into the page (XSS) could read it and keep
using it for days. Here the browser never exposes the long-lived credential to JavaScript, and the token that
JavaScript does hold dies in 15 minutes.

```
Login ─▶ POST /auth/login ─▶ { access_token, user } + Set-Cookie: cypher_refresh (HttpOnly)
Use   ─▶ GET /api/dashboard   Authorization: Bearer <access_token>
Expired (401) ─▶ POST /auth/refresh (cookie) ─▶ new access token + NEW cookie (rotation) ─▶ retry request
Page reload ─▶ no token in memory ─▶ POST /auth/refresh restores the session
Logout ─▶ POST /auth/logout ─▶ cookie revoked in DB and cleared
```

## 2. Set it up
1. Generate a secret (once per environment; never reuse between dev and production):
   ```bash
   python -c "import secrets; print(secrets.token_urlsafe(64))"
   ```
2. Put it in `backend/.env`:
   ```
   JWT_SECRET=<the long string>
   JWT_ALGORITHM=HS256
   ACCESS_TOKEN_MINUTES=15
   REFRESH_TOKEN_DAYS=7
   ```
3. Restart the backend. That's all: no third-party service or key is involved.

If `JWT_SECRET` is blank in development, a random one is generated each run (you'll be logged out whenever
the backend restarts). In production the server **refuses to start** with a missing/short secret or with
`COOKIE_SECURE=false`.

Treat `JWT_SECRET` like a password: anyone who has it can forge a login for any user. Keep it out of git,
screenshots and chats. If it leaks: set a new one and restart. Every issued access token becomes invalid
immediately and users re-login (refresh tokens are not signed with it, so run `UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP;` too if you want to force everyone out).

## 3. What the access token contains
```json
{ "sub": "42", "type": "access", "iat": 1763500000, "exp": 1763500900, "jti": "…" }
```
`sub` = user id. No email, role or password data is put in the token. The backend (`app/security.py`) checks:
signature, `exp`/`iat`/`sub` present, `type == "access"`, and only accepts the configured algorithm
(so `alg: none` and wrong-key tokens are rejected). Then it loads the user from the database, so a deleted
user's token stops working immediately.

## 4. Refresh-token rotation and theft detection
- Every `/auth/refresh` call **replaces** the cookie with a new token and marks the old one revoked.
- If an **already-used** token shows up again (a copied cookie being replayed), the server revokes **all**
  of that user's sessions and returns 401.
- Exception: a 10-second grace window. Two tabs (or React StrictMode in development) can refresh at the same
  moment; the loser gets an access token but no second rotation. The frontend also shares one refresh request
  among simultaneous callers.
- Password change revokes every session, then logs in the current device again.

## 5. Cookie settings
| Setting | Default | Why |
|---|---|---|
| `HttpOnly` | always | JavaScript cannot read it |
| `Path=/api/auth` | always | Sent only to auth endpoints, not every API call |
| `COOKIE_SECURE` | false in dev, **true in production** | HTTPS only |
| `COOKIE_SAMESITE` | `lax` | Blocks the cookie on cross-site POSTs (CSRF protection) |

Same-site setups (e.g. `app.example.com` + `api.example.com`) work with `lax`. If the frontend and API are on
completely different domains, use `COOKIE_SAMESITE=none` with HTTPS. That weakens the built-in CSRF
protection; CORS is limited to your exact `FRONTEND_ORIGINS`, and refresh/logout only act on the caller's own
cookie, but consider a CSRF token if you go this route.

## 6. Endpoints
| Method | Path | Notes |
|---|---|---|
| POST | /api/auth/register | name, email, password (8+, letter+number, ≤72 bytes), role |
| POST | /api/auth/login | Same error for unknown email and wrong password; 5 failures → 15-min lockout |
| POST | /api/auth/refresh | Uses the cookie; rotates it |
| POST | /api/auth/logout | Revokes this device's session |
| POST | /api/auth/logout-all | Revokes every device (needs access token) |
| GET/PUT | /api/me | Profile |
| PUT | /api/me/password | Revokes all other sessions |
| DELETE | /api/me | Needs password; deletes all the user's data |

Passwords are hashed with bcrypt (cost 12). Plain passwords are never stored or logged.

## 7. Try it by hand
Swagger UI: http://localhost:8000/api/docs → `POST /auth/login` → copy `access_token` → **Authorize** → paste it.
(Swagger's cookie handling for refresh is limited; use curl for that.)
```bash
curl -i -c jar.txt -X POST localhost:8000/api/auth/login \
  -H "Content-Type: application/json" -d '{"email":"you@example.com","password":"Password1"}'
curl -b jar.txt -X POST localhost:8000/api/auth/refresh          # new access token, rotated cookie
curl localhost:8000/api/dashboard -H "Authorization: Bearer <access_token>"
```
Decode a token (don't paste real tokens into websites): `python -c "import jwt,sys;print(jwt.decode(sys.argv[1],options={'verify_signature':False}))" <token>`

## 8. Where it lives in the code
| Concern | File |
|---|---|
| Create/verify JWT, hash passwords | `backend/app/security.py` |
| Protect a route (`Depends(get_current_user)`) | `backend/app/deps.py` |
| Login, register, refresh, logout, cookies | `backend/app/routers/auth.py` |
| Refresh-token table | `backend/app/models.py` → `RefreshToken` |
| Lockout / rate limits | `backend/app/ratelimit.py` |
| Token in memory, auto-refresh, retry on 401 | `frontend/src/services/api.js` |
| Session restore on reload | `frontend/src/context/AuthContext.jsx` |
| Redirect logged-out users | `frontend/src/components/ProtectedRoute.jsx` |

## 9. Common problems
| Symptom | Cause |
|---|---|
| 401 "Your session has expired" right after login | System clock badly wrong, or `JWT_SECRET` changed/blank between restarts |
| Logged out on every refresh | Refresh cookie not stored: CORS origin mismatch, `localhost` vs `127.0.0.1` mix, blocked cookies, or `COOKIE_SECURE=true` over plain http |
| Works on localhost, not in production | Need HTTPS + `COOKIE_SECURE=true`, exact `FRONTEND_ORIGINS`, and SameSite suited to your domains |
| 429 on login | Rate limit / lockout: wait 15 minutes |

## 10. Known limits
HS256 uses one shared secret (fine for a single backend; use RS256 if several services must verify tokens).
Access tokens can't be revoked before they expire (max 15 min). The rate limiter is per-process memory.
Passwords over 72 bytes are rejected because bcrypt ignores the rest.
