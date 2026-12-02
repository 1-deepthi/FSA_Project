from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from ..config import get_settings
from ..database import get_db, insert, next_id
from ..deps import get_current_user
from ..models import USER_OWNED, as_utc, iso, utcnow
from ..ratelimit import check_lockout, clear_failures, limit_auth, record_failure
from ..schemas import DeleteAccountIn, LoginIn, PasswordChangeIn, ProfileIn, RegisterIn
from ..security import (create_access_token, hash_password, hash_refresh_token,
                        new_refresh_token, verify_password)
from ..services.scoring import log_activity

router = APIRouter(prefix="/auth", tags=["auth"])
me_router = APIRouter(prefix="/me", tags=["profile"])
settings = get_settings()

COOKIE = "cypher_refresh"
COOKIE_PATH = "/api/auth"          # the browser only sends the cookie to /api/auth/*
GRACE_SECONDS = 10                 # tolerate two tabs refreshing at the same instant


def user_out(u: dict) -> dict:
    return {"id": u["_id"], "name": u["name"], "email": u["email"], "role": u.get("role", ""),
            "industry": u.get("industry", "Technology"), "reminders": u.get("reminders", {}),
            "createdAt": iso(u.get("created_at"))}


def _cookie_kwargs() -> dict:
    return dict(path=COOKIE_PATH, domain=settings.cookie_domain or None, secure=settings.cookie_secure,
                httponly=True, samesite=settings.cookie_samesite)


def set_refresh_cookie(response: Response, raw: str) -> None:
    response.set_cookie(COOKIE, raw, max_age=settings.refresh_token_days * 86400, **_cookie_kwargs())


def clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE, **_cookie_kwargs())


def _new_refresh(db: Database, user_id: int, request: Request) -> tuple[str, dict]:
    raw, hashed = new_refresh_token()
    rec = insert(db, "refresh_tokens", user_id=user_id, token_hash=hashed,
                 expires_at=utcnow() + timedelta(days=settings.refresh_token_days),
                 revoked_at=None, replaced_by=None,
                 user_agent=(request.headers.get("user-agent") or "")[:200])
    return raw, rec


def _auth_payload(user: dict) -> dict:
    token, expires_in = create_access_token(user["_id"])
    return {"access_token": token, "token_type": "bearer", "expires_in": expires_in, "user": user_out(user)}


def start_session(db: Database, user: dict, request: Request, response: Response) -> dict:
    raw, _ = _new_refresh(db, user["_id"], request)
    set_refresh_cookie(response, raw)
    return _auth_payload(user)


def revoke_all(db: Database, user_id: int) -> None:
    db.refresh_tokens.update_many({"user_id": user_id, "revoked_at": None},
                                  {"$set": {"revoked_at": utcnow()}})


@router.post("/register", status_code=201)
def register(data: RegisterIn, request: Request, response: Response, db: Database = Depends(get_db)):
    limit_auth(request)
    email = data.email.lower()
    if db.users.find_one({"email": email}, {"_id": 1}):
        raise HTTPException(409, "An account with this email already exists.")
    user = {"_id": next_id(db, "users"), "name": data.name, "email": email,
            "password_hash": hash_password(data.password), "role": data.role, "industry": "Technology",
            "reminders": {"preparation": True, "interview": True, "weekly": True},
            "created_at": utcnow()}
    try:
        db.users.insert_one(user)               # the unique index on email also stops race conditions
    except DuplicateKeyError:
        raise HTTPException(409, "An account with this email already exists.")
    log_activity(db, user["_id"], "Created account")
    return start_session(db, user, request, response)


@router.post("/login")
def login(data: LoginIn, request: Request, response: Response, db: Database = Depends(get_db)):
    limit_auth(request)
    email = data.email.lower()
    check_lockout(email)
    user = db.users.find_one({"email": email})
    if not verify_password(data.password, user["password_hash"] if user else None):
        record_failure(email)
        raise HTTPException(401, "Incorrect email or password.")
    clear_failures(email)
    log_activity(db, user["_id"], "Logged in")
    return start_session(db, user, request, response)


def _reject(detail: str) -> JSONResponse:
    resp = JSONResponse({"detail": detail}, status_code=401)
    clear_refresh_cookie(resp)
    return resp


@router.post("/refresh")
def refresh(request: Request, response: Response, db: Database = Depends(get_db)):
    """Exchange the HttpOnly refresh cookie for a new access token (and rotate the cookie)."""
    raw = request.cookies.get(COOKIE)
    if not raw:
        return JSONResponse({"detail": "Not logged in."}, status_code=401)

    rec = db.refresh_tokens.find_one({"token_hash": hash_refresh_token(raw)})
    if rec is None:
        return _reject("Session not found. Please log in again.")

    now = utcnow()
    if rec.get("revoked_at") is not None:
        age = (now - as_utc(rec["revoked_at"])).total_seconds()
        if rec.get("replaced_by") is not None and age <= GRACE_SECONDS:
            # Another request already rotated this token a moment ago and the browser has the
            # newer cookie. Hand out an access token but do NOT rotate again.
            user = db.users.find_one({"_id": rec["user_id"]})
            return _auth_payload(user) if user else _reject("Session not found.")
        # A token that was already used/revoked is being replayed: assume theft, end all sessions.
        revoke_all(db, rec["user_id"])
        return _reject("Session is no longer valid. Please log in again.")

    if as_utc(rec["expires_at"]) <= now:
        return _reject("Your session has expired. Please log in again.")

    user = db.users.find_one({"_id": rec["user_id"]})
    if user is None:
        return _reject("Session not found.")

    new_raw, new_rec = _new_refresh(db, user["_id"], request)
    # Atomic rotation: only one of two simultaneous requests can flip revoked_at from null.
    won = db.refresh_tokens.update_one(
        {"_id": rec["_id"], "revoked_at": None},
        {"$set": {"revoked_at": now, "replaced_by": new_rec["_id"]}}).modified_count == 1
    if not won:
        db.refresh_tokens.delete_one({"_id": new_rec["_id"]})
        return _auth_payload(user)
    set_refresh_cookie(response, new_raw)
    return _auth_payload(user)


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Database = Depends(get_db)):
    raw = request.cookies.get(COOKIE)
    if raw:
        db.refresh_tokens.update_one(
            {"token_hash": hash_refresh_token(raw), "revoked_at": None}, {"$set": {"revoked_at": utcnow()}})
    clear_refresh_cookie(response)
    response.status_code = 204
    return response


@router.post("/logout-all", status_code=204)
def logout_all(response: Response, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    revoke_all(db, user["_id"])
    clear_refresh_cookie(response)
    response.status_code = 204
    return response


# ------------------------------ profile ------------------------------
@me_router.get("")
def get_me(user: dict = Depends(get_current_user)):
    return {"user": user_out(user)}


@me_router.put("")
def update_me(data: ProfileIn, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    email = data.email.lower()
    if db.users.find_one({"email": email, "_id": {"$ne": user["_id"]}}, {"_id": 1}):
        raise HTTPException(409, "That email is already in use.")
    reminders = {**(user.get("reminders") or {}), **data.reminders}
    try:
        db.users.update_one({"_id": user["_id"]}, {"$set": {
            "name": data.name, "email": email, "role": data.role,
            "industry": data.industry, "reminders": reminders}})
    except DuplicateKeyError:
        raise HTTPException(409, "That email is already in use.")
    log_activity(db, user["_id"], "Updated profile settings")
    return {"user": user_out(db.users.find_one({"_id": user["_id"]}))}


@me_router.put("/password")
def change_password(data: PasswordChangeIn, request: Request, response: Response,
                    user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    if not verify_password(data.current_password, user["password_hash"]):
        raise HTTPException(400, "Current password is incorrect.")
    db.users.update_one({"_id": user["_id"]}, {"$set": {"password_hash": hash_password(data.new_password)}})
    revoke_all(db, user["_id"])                  # signs out every other device
    log_activity(db, user["_id"], "Changed password")
    return start_session(db, user, request, response)   # keep this device logged in


@me_router.delete("", status_code=204)
def delete_me(data: DeleteAccountIn, response: Response,
              user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    if not verify_password(data.password, user["password_hash"]):
        raise HTTPException(400, "Password is incorrect.")
    for name in USER_OWNED:                      # MongoDB has no ON DELETE CASCADE: delete explicitly
        db[name].delete_many({"user_id": user["_id"]})
    db.users.delete_one({"_id": user["_id"]})
    clear_refresh_cookie(response)
    response.status_code = 204
    return response
