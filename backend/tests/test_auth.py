import time

import jwt

from app.config import get_settings
from app.database import db
from app.models import utcnow
from app import ratelimit
from .conftest import auth, signup


def test_register_sets_httponly_cookie_and_returns_token(client):
    r = client.post("/api/auth/register", json={
        "name": "Alice Tester", "email": "Alice@Example.com", "password": "Password1", "role": "Data Analyst"})
    assert r.status_code == 201
    body = r.json()
    assert body["token_type"] == "bearer" and body["access_token"]
    assert body["user"]["email"] == "alice@example.com"          # normalised
    assert "password" not in str(body).lower().replace("password_hash", "")
    cookie = r.headers["set-cookie"]
    assert "cypher_refresh=" in cookie and "HttpOnly" in cookie and "Path=/api/auth" in cookie
    assert "SameSite=lax" in cookie


def test_register_validation(client):
    bad = client.post("/api/auth/register", json={"name": "A", "email": "nope", "password": "short"})
    assert bad.status_code == 422 and "detail" in bad.json()
    weak = client.post("/api/auth/register", json={"name": "Alice", "email": "w@example.com", "password": "alllettersnodigit"})
    assert weak.status_code == 422
    signup(client)
    dup = client.post("/api/auth/register", json={"name": "Alice", "email": "A@example.com", "password": "Password1"})
    assert dup.status_code == 409


def test_login_and_errors_do_not_leak(client):
    signup(client)
    ok = client.post("/api/auth/login", json={"email": "a@example.com", "password": "Password1"})
    assert ok.status_code == 200
    wrong = client.post("/api/auth/login", json={"email": "a@example.com", "password": "WrongPass1"})
    unknown = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "WrongPass1"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()                        # same message for both


def test_lockout_after_repeated_failures(client):
    signup(client)
    get_settings().rate_limit_enabled = True
    try:
        for _ in range(5):
            assert client.post("/api/auth/login", json={"email": "a@example.com", "password": "bad"}).status_code == 401
        locked = client.post("/api/auth/login", json={"email": "a@example.com", "password": "Password1"})
        assert locked.status_code == 429
    finally:
        get_settings().rate_limit_enabled = False


def test_protected_routes_reject_bad_tokens(client):
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/me", headers=auth("garbage")).status_code == 401
    token = signup(client)
    assert client.get("/api/me", headers=auth(token)).status_code == 200
    s = get_settings()
    # tampered signature
    assert client.get("/api/me", headers=auth(token[:-3] + "abc")).status_code == 401
    # expired
    expired = jwt.encode({"sub": "1", "type": "access", "iat": int(time.time()) - 7200,
                          "exp": int(time.time()) - 3600}, s.jwt_secret, algorithm="HS256")
    assert client.get("/api/me", headers=auth(expired)).status_code == 401
    # signed with a different secret
    forged = jwt.encode({"sub": "1", "type": "access", "iat": int(time.time()),
                         "exp": int(time.time()) + 600}, "x" * 40, algorithm="HS256")
    assert client.get("/api/me", headers=auth(forged)).status_code == 401
    # alg=none
    none_tok = jwt.encode({"sub": "1", "type": "access", "iat": int(time.time()),
                           "exp": int(time.time()) + 600}, None, algorithm="none")
    assert client.get("/api/me", headers=auth(none_tok)).status_code == 401
    # wrong token type
    wrong_type = jwt.encode({"sub": "1", "type": "refresh", "iat": int(time.time()),
                             "exp": int(time.time()) + 600}, s.jwt_secret, algorithm="HS256")
    assert client.get("/api/me", headers=auth(wrong_type)).status_code == 401


def test_refresh_rotates_and_logout_revokes(client):
    signup(client)
    old_cookie = client.cookies.get("cypher_refresh")
    r = client.post("/api/auth/refresh")
    assert r.status_code == 200 and r.json()["access_token"]
    new_cookie = client.cookies.get("cypher_refresh")
    assert new_cookie and new_cookie != old_cookie                # rotated
    assert client.post("/api/auth/logout").status_code == 204
    assert client.post("/api/auth/refresh").status_code == 401    # cookie cleared / revoked


def test_refresh_requires_cookie(client):
    assert client.post("/api/auth/refresh").status_code == 401


def test_reuse_of_old_refresh_token_revokes_everything(client):
    signup(client)
    stolen = client.cookies.get("cypher_refresh")
    assert client.post("/api/auth/refresh").status_code == 200    # legit rotation
    # age the revocation beyond the concurrency grace window
    from datetime import timedelta
    db.refresh_tokens.update_many({"revoked_at": {"$ne": None}},
                                  {"$set": {"revoked_at": utcnow() - timedelta(minutes=5)}})
    client.cookies.clear()
    client.cookies.set("cypher_refresh", stolen, path="/api/auth")
    assert client.post("/api/auth/refresh").status_code == 401    # replay detected
    assert all(r["revoked_at"] is not None for r in db.refresh_tokens.find())


def test_concurrent_refresh_within_grace_is_tolerated(client):
    signup(client)
    first = client.cookies.get("cypher_refresh")
    assert client.post("/api/auth/refresh").status_code == 200
    client.cookies.clear()
    client.cookies.set("cypher_refresh", first, path="/api/auth")  # a second tab sending the old cookie
    again = client.post("/api/auth/refresh")
    assert again.status_code == 200 and again.json()["access_token"]
    assert "set-cookie" not in again.headers                       # no second rotation


def test_change_password_signs_out_other_sessions(client):
    token = signup(client)
    other_cookie = client.cookies.get("cypher_refresh")
    r = client.put("/api/me/password", headers=auth(token),
                   json={"current_password": "Password1", "new_password": "NewPassw0rd"})
    assert r.status_code == 200 and r.json()["access_token"]
    client.cookies.clear()
    client.cookies.set("cypher_refresh", other_cookie, path="/api/auth")
    assert client.post("/api/auth/refresh").status_code == 401
    assert client.post("/api/auth/login", json={"email": "a@example.com", "password": "Password1"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "a@example.com", "password": "NewPassw0rd"}).status_code == 200


def test_wrong_current_password_rejected(client):
    token = signup(client)
    r = client.put("/api/me/password", headers=auth(token),
                   json={"current_password": "nope", "new_password": "NewPassw0rd"})
    assert r.status_code == 400


def test_delete_account_removes_data(client):
    token = signup(client)
    client.post("/api/jobs/analyze", headers=auth(token), json={"title": "Data Analyst", "description": "x" * 10 + " Python and SQL are required for this role."})
    assert client.request("DELETE", "/api/me", headers=auth(token), json={"password": "Password1"}).status_code == 204
    assert client.get("/api/me", headers=auth(token)).status_code == 401
