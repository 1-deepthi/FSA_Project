"""Collections and indexes (MongoDB is schemaless; this file is the one place that documents it).

users               {_id, name, email, password_hash, role, industry, reminders{}, created_at}
refresh_tokens      {_id, user_id, token_hash, expires_at, revoked_at, replaced_by, user_agent, created_at}
jobs                {_id, user_id, title, company, description, skills[], created_at}
resumes             {_id, user_id, job_id, filename, size, text, score, matched[], missing[], found[], created_at}
skill_levels        {user_id, skill, level}                      one document per (user, skill)
completed_tasks     {user_id, task_index, completed_at}          one document per (user, task)
applications        {_id, user_id, company, role, status, applied_on, created_at}
assessment_attempts {_id, user_id, score, correct, total, answers[], created_at}
interview_sessions  {_id, user_id, score, answered, total, source, items[], created_at}
activity            {_id, user_id, label, created_at}
readiness_snapshots {_id, user_id, score, label, created_at}
counters            {_id: <collection name>, seq}
"""
from datetime import datetime, timezone

from pymongo import ASCENDING

# Collections whose documents belong to one user (deleted together with the account).
USER_OWNED = ("refresh_tokens", "jobs", "resumes", "skill_levels", "completed_tasks", "applications",
              "assessment_attempts", "interview_sessions", "activity", "readiness_snapshots")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(dt: datetime | None) -> datetime | None:
    """Treat naive datetimes as UTC."""
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def iso(dt: datetime | None) -> str | None:
    d = as_utc(dt)
    return d.isoformat().replace("+00:00", "Z") if d else None


def ensure_indexes(db) -> None:
    """Idempotent: creates any missing index at startup."""
    db.users.create_index("email", unique=True)
    db.refresh_tokens.create_index("token_hash", unique=True)
    db.refresh_tokens.create_index("user_id")
    # TTL index: MongoDB deletes a refresh-token document by itself once expires_at has passed.
    db.refresh_tokens.create_index("expires_at", expireAfterSeconds=0)
    for name in ("jobs", "resumes", "applications", "assessment_attempts", "interview_sessions",
                 "activity", "readiness_snapshots"):
        db[name].create_index("user_id")
    db.skill_levels.create_index([("user_id", ASCENDING), ("skill", ASCENDING)], unique=True)
    db.completed_tasks.create_index([("user_id", ASCENDING), ("task_index", ASCENDING)], unique=True)
