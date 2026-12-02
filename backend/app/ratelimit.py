"""Tiny in-memory rate limiter. Per-process only: with several server workers,
use a shared store (e.g. Redis) or a reverse proxy instead."""
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

from .config import get_settings

_hits: dict[str, deque] = defaultdict(deque)
_failures: dict[str, deque] = defaultdict(deque)


def _prune(q: deque, window: float) -> None:
    cutoff = time.monotonic() - window
    while q and q[0] < cutoff:
        q.popleft()


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def limit_auth(request: Request, max_requests: int = 30, window: int = 900) -> None:
    if not get_settings().rate_limit_enabled:
        return
    q = _hits[f"auth:{client_ip(request)}"]
    _prune(q, window)
    if len(q) >= max_requests:
        raise HTTPException(429, "Too many attempts. Please wait a few minutes and try again.")
    q.append(time.monotonic())


# --- per-account failed-login lockout ---
MAX_FAILS, FAIL_WINDOW = 5, 900


def check_lockout(email: str) -> None:
    if not get_settings().rate_limit_enabled:
        return
    q = _failures[email]
    _prune(q, FAIL_WINDOW)
    if len(q) >= MAX_FAILS:
        raise HTTPException(429, "Too many failed logins for this account. Try again in 15 minutes.")


def record_failure(email: str) -> None:
    _failures[email].append(time.monotonic())


def clear_failures(email: str) -> None:
    _failures.pop(email, None)


def reset_all() -> None:  # used by tests
    _hits.clear()
    _failures.clear()
