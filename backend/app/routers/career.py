"""Job analysis, resume, skills, preparation plan, dashboard and progress."""
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pymongo.database import Database

from ..database import get_db, insert
from ..deps import get_current_user
from ..models import iso, utcnow
from ..schemas import JobIn, SkillsIn, TaskIn
from ..services import feedback
from ..services.content import PLAN_TASKS
from ..services.parser import MAX_BYTES, extract_text
from ..services.scoring import (latest_job, latest_resume, log_activity, readiness,
                                skill_levels, snapshot)
from ..services.skills import extract_skills, score_resume

router = APIRouter(tags=["career"])


def job_out(j: dict | None):
    if not j:
        return None
    return {"id": j["_id"], "title": j["title"], "company": j.get("company", ""),
            "description": j["description"], "skills": j["skills"], "createdAt": iso(j["created_at"])}


def resume_out(r: dict | None, job: dict | None):
    if not r:
        return None
    skills = job["skills"] if job else (r["matched"] + r["missing"])
    return {"id": r["_id"], "filename": r["filename"], "size": r["size"], "score": r["score"],
            "matched": r["matched"], "missing": r["missing"], "found": r["found"],
            "rows": [{"skill": s, "matched": s in r["matched"]} for s in skills],
            "uploadedAt": iso(r["created_at"])}


# ------------------------------ job ------------------------------
@router.post("/jobs/analyze", status_code=201)
def analyze_job(data: JobIn, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    skills = extract_skills(data.description)
    job = insert(db, "jobs", user_id=user["_id"], title=data.title, company=data.company,
                 description=data.description, skills=skills)
    log_activity(db, user["_id"], f"Analyzed job: {data.title}")
    snapshot(db, user["_id"], "Job analyzed")
    return {"job": job_out(job)}


@router.get("/jobs/current")
def current_job(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    return {"job": job_out(latest_job(db, user["_id"]))}


# ------------------------------ resume ------------------------------
@router.post("/resume", status_code=201)
def upload_resume(file: UploadFile = File(...), user: dict = Depends(get_current_user),
                  db: Database = Depends(get_db)):
    job = latest_job(db, user["_id"])
    if not job:
        raise HTTPException(409, "Analyze a job first: your resume is compared against its required skills.")
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File must be 5 MB or smaller.")
    filename = (file.filename or "resume")[:255]
    text = extract_text(filename, data)
    result = score_resume(text, job["skills"])
    resume = insert(db, "resumes", user_id=user["_id"], job_id=job["_id"], filename=filename,
                    size=len(data), text=text, score=result["score"], matched=result["matched"],
                    missing=result["missing"], found=result["found"])
    log_activity(db, user["_id"], f"Analyzed resume: {filename}")
    snapshot(db, user["_id"], "Resume analyzed")
    return {"resume": resume_out(resume, job), "job": job_out(job)}


@router.get("/resume/latest")
def get_resume(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    job = latest_job(db, user["_id"])
    return {"resume": resume_out(latest_resume(db, user["_id"]), job), "job": job_out(job)}


# ------------------------------ skills ------------------------------
@router.get("/skills")
def get_skills(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    job = latest_job(db, user["_id"])
    return {"job": job_out(job), "levels": skill_levels(db, user["_id"])}


@router.put("/skills")
def save_skills(data: SkillsIn, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    job = latest_job(db, user["_id"])
    if not job:
        raise HTTPException(409, "Analyze a job first.")
    unknown = [s for s in data.levels if s not in job["skills"]]
    if unknown:
        raise HTTPException(422, f"Not a skill of the current job: {', '.join(unknown)}")
    for skill, level in data.levels.items():
        db.skill_levels.update_one({"user_id": user["_id"], "skill": skill},
                                   {"$set": {"level": level}}, upsert=True)
    log_activity(db, user["_id"], "Updated skill proficiency ratings")
    score = snapshot(db, user["_id"], "Skills rated")
    return {"levels": skill_levels(db, user["_id"]), "readiness": score}


# ------------------------------ preparation plan ------------------------------
def _plan(db: Database, user_id: int) -> dict:
    done = {d["task_index"] for d in db.completed_tasks.find({"user_id": user_id}, {"task_index": 1})}
    tasks = [{"index": i, "when": w, "title": t, "description": d, "done": i in done}
             for i, (w, t, d) in enumerate(PLAN_TASKS)]
    return {"tasks": tasks, "completed": len(done), "total": len(tasks),
            "percent": round(len(done) / len(tasks) * 100)}


@router.get("/plan")
def get_plan(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    job = latest_job(db, user["_id"])
    return {**_plan(db, user["_id"]), "role": job["title"] if job else user.get("role", "")}


@router.put("/plan/tasks/{index}")
def set_task(index: int, data: TaskIn, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    if not 0 <= index < len(PLAN_TASKS):
        raise HTTPException(404, "That task does not exist.")
    title = PLAN_TASKS[index][1]
    key = {"user_id": user["_id"], "task_index": index}
    if data.done:
        res = db.completed_tasks.update_one(key, {"$setOnInsert": {"completed_at": utcnow()}}, upsert=True)
        if res.upserted_id is not None:
            log_activity(db, user["_id"], f"Completed: {title}")
    else:
        if db.completed_tasks.delete_one(key).deleted_count:
            log_activity(db, user["_id"], f"Reopened: {title}")
    snapshot(db, user["_id"], "Task completed" if data.done else "Task reopened")
    return _plan(db, user["_id"])


# ------------------------------ dashboard & progress ------------------------------
@router.get("/dashboard")
def dashboard(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    uid = user["_id"]
    job = latest_job(db, uid)
    resume = latest_resume(db, uid)
    plan = _plan(db, uid)
    apps = db.applications.count_documents({"user_id": uid})
    acts = list(db.activity.find({"user_id": uid}).sort("_id", -1).limit(5))
    return {
        "user": {"name": user["name"], "role": user.get("role", "")},
        "readiness": readiness(db, uid),
        "job": job_out(job),
        "resume": {"filename": resume["filename"], "score": resume["score"]} if resume else None,
        "tasks": {"completed": plan["completed"], "total": plan["total"]},
        "applications": apps,
        "activity": [{"label": a["label"], "at": iso(a["created_at"])} for a in acts],
    }


@router.get("/progress")
def progress(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    uid = user["_id"]
    snaps = list(db.readiness_snapshots.find({"user_id": uid}).sort("_id", -1).limit(10))[::-1]
    attempts = list(db.assessment_attempts.find({"user_id": uid}).sort("_id", -1).limit(5))
    sessions = list(db.interview_sessions.find({"user_id": uid}).sort("_id", -1))
    plan = _plan(db, uid)
    return {
        "readiness": readiness(db, uid),
        "history": [{"score": s["score"], "label": s["label"], "at": iso(s["created_at"])} for s in snaps],
        "tasks": {"completed": plan["completed"], "total": plan["total"]},
        "assessments": [{"id": a["_id"], "score": a["score"], "correct": a["correct"], "total": a["total"],
                         "at": iso(a["created_at"])} for a in attempts],
        "interviews": {"count": len(sessions), "answers": sum(s["answered"] for s in sessions),
                       "latest": sessions[0]["score"] if sessions else None},
    }


# ------------------------------ optional AI ------------------------------
@router.get("/ai/status")
def ai_status(user: dict = Depends(get_current_user)):
    from ..config import get_settings
    s = get_settings()
    return {"enabled": s.ai_enabled, "model": s.gemini_model if s.ai_enabled else None}


@router.post("/ai/resume-analysis")
def ai_resume(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    from ..config import get_settings
    if not get_settings().ai_enabled:
        raise HTTPException(503, "AI features are not configured. Add GEMINI_API_KEY to backend/.env.")
    job, resume = latest_job(db, user["_id"]), latest_resume(db, user["_id"])
    if not job or not resume:
        raise HTTPException(409, "Analyze a job and upload a resume first.")
    try:
        result = feedback.ai_resume_review(job["title"], job["skills"], resume["text"])
    except feedback.GeminiServiceError as exc:
        raise HTTPException(502, str(exc)) from exc
    if not result:
        raise HTTPException(502, "The AI service is unavailable or did not return a usable answer. Please try again.")
    log_activity(db, user["_id"], "Requested AI resume review")
    return result
