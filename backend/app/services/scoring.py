from pymongo.database import Database

from ..database import insert
from .content import PLAN_TASKS


def latest_job(db: Database, user_id: int) -> dict | None:
    return db.jobs.find_one({"user_id": user_id}, sort=[("_id", -1)])


def latest_resume(db: Database, user_id: int) -> dict | None:
    return db.resumes.find_one({"user_id": user_id}, sort=[("_id", -1)])


def skill_levels(db: Database, user_id: int) -> dict[str, int]:
    return {r["skill"]: r["level"] for r in db.skill_levels.find({"user_id": user_id})}


def readiness(db: Database, user_id: int) -> dict:
    """
    Readiness = 35% skills + 20% preparation tasks + 25% resume match + 20% assessments.
    A component with no data counts as 0 (nothing is assumed), and `has` says which
    components the user has actually produced.
    """
    job = latest_job(db, user_id)
    skills = job["skills"] if job else []
    levels = skill_levels(db, user_id)
    rated = [s for s in skills if s in levels]
    skill_score = sum(levels[s] for s in skills if s in levels) / (len(skills) * 5) * 100 if skills else 0

    done = db.completed_tasks.count_documents({"user_id": user_id})
    task_score = min(100, done / len(PLAN_TASKS) * 100)

    resume = latest_resume(db, user_id)
    resume_score = resume["score"] if resume else 0

    agg = list(db.assessment_attempts.aggregate(
        [{"$match": {"user_id": user_id}}, {"$group": {"_id": None, "avg": {"$avg": "$score"}}}]))
    avg = agg[0]["avg"] if agg else None
    assessment_score = float(avg) if avg is not None else 0.0

    total = round(skill_score * .35 + task_score * .20 + resume_score * .25 + assessment_score * .20)
    return {
        "score": total,
        "components": {
            "skills": round(skill_score), "tasks": round(task_score),
            "resume": resume_score, "assessments": round(assessment_score),
        },
        "has": {
            "job": job is not None, "skills": bool(rated), "tasks": done > 0,
            "resume": resume is not None, "assessments": avg is not None,
        },
    }


def log_activity(db: Database, user_id: int, label: str) -> None:
    insert(db, "activity", user_id=user_id, label=label[:255])


def snapshot(db: Database, user_id: int, label: str) -> int:
    """Record the current readiness for the progress chart."""
    score = readiness(db, user_id)["score"]
    insert(db, "readiness_snapshots", user_id=user_id, score=score, label=label[:80])
    return score
