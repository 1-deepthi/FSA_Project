"""Assessments, mock interviews and the application tracker."""
from fastapi import APIRouter, Depends, HTTPException
from pymongo.database import Database

from ..database import get_db, insert
from ..deps import get_current_user
from ..models import iso
from ..schemas import ApplicationIn, ApplicationPatch, AssessmentSubmitIn, InterviewSubmitIn
from ..services import feedback
from ..services.content import INTERVIEW_QUESTIONS, assessment_for_role
from ..services.scoring import latest_job, log_activity, snapshot

router = APIRouter(tags=["learning"])


# ------------------------------ assessments ------------------------------
@router.get("/assessments/questions")
def assessment_questions(user: dict = Depends(get_current_user)):
    # Correct answers are NOT sent to the browser.
    role = user.get("role") or "Data Analyst"
    title, questions = assessment_for_role(role)
    return {"title": title, "role": role, "difficulty": "Beginner–Intermediate",
            "questions": [{"id": i, "prompt": q[0], "options": q[1]} for i, q in enumerate(questions)]}


@router.post("/assessments/submit", status_code=201)
def submit_assessment(data: AssessmentSubmitIn, user: dict = Depends(get_current_user),
                      db: Database = Depends(get_db)):
    role = user.get("role") or "Data Analyst"
    _, questions = assessment_for_role(role)
    if len(data.answers) != len(questions):
        raise HTTPException(422, f"Send exactly {len(questions)} answers.")
    if any(a is None for a in data.answers):
        raise HTTPException(422, "Answer every question before submitting.")
    if any(not 0 <= a < len(questions[i][1]) for i, a in enumerate(data.answers)):
        raise HTTPException(422, "One of the answers is not a valid option.")
    correct = sum(1 for i, a in enumerate(data.answers) if a == questions[i][2])
    pct = round(correct / len(questions) * 100)
    attempt = insert(db, "assessment_attempts", user_id=user["_id"], score=pct, correct=correct,
                     total=len(questions), answers=list(data.answers), role=role)
    log_activity(db, user["_id"], f"Completed technical assessment: {pct}%")
    snapshot(db, user["_id"], "Assessment completed")
    return {"id": attempt["_id"], "score": pct, "correct": correct, "total": len(questions)}


@router.get("/assessments")
def assessment_history(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    rows = db.assessment_attempts.find({"user_id": user["_id"]}).sort("_id", -1)
    return {"attempts": [{"id": a["_id"], "score": a["score"], "correct": a["correct"], "total": a["total"],
                          "at": iso(a["created_at"])} for a in rows]}


@router.get("/assessments/attempts/{attempt_id}")
def assessment_review(attempt_id: int, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    a = db.assessment_attempts.find_one({"_id": attempt_id, "user_id": user["_id"]})   # hides other users' attempts
    if not a:
        raise HTTPException(404, "Assessment attempt not found.")
    _, questions = assessment_for_role(a.get("role") or user.get("role"))
    return {
        "id": a["_id"], "score": a["score"], "correct": a["correct"], "total": a["total"],
        "at": iso(a["created_at"]),
        "review": [{"prompt": q[0], "options": q[1], "yours": a["answers"][i], "correct": q[2],
                    "explanation": q[3]} for i, q in enumerate(questions)],
    }


# ------------------------------ mock interview ------------------------------
@router.get("/interview/questions")
def interview_questions(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    job = latest_job(db, user["_id"])
    from ..config import get_settings
    return {"role": job["title"] if job else (user.get("role") or "Your target role"),
            "questions": INTERVIEW_QUESTIONS, "aiEnabled": get_settings().ai_enabled}


@router.post("/interview/submit", status_code=201)
def submit_interview(data: InterviewSubmitIn, user: dict = Depends(get_current_user),
                     db: Database = Depends(get_db)):
    if len(data.answers) != len(INTERVIEW_QUESTIONS):
        raise HTTPException(422, f"Send exactly {len(INTERVIEW_QUESTIONS)} answers (leave unanswered ones empty).")
    answered_idx = [i for i, a in enumerate(data.answers) if a.strip()]
    if not answered_idx:
        raise HTTPException(422, "Answer at least one question before finishing.")

    job = latest_job(db, user["_id"])
    role = job["title"] if job else user.get("role", "")
    qa = [(INTERVIEW_QUESTIONS[i], data.answers[i].strip()) for i in answered_idx]
    ai = feedback.ai_interview_feedback(role, qa)
    source = "ai" if ai else "rules"
    results = ai or [feedback.rule_feedback(a) for _, a in qa]

    items = []
    for pos, i in enumerate(answered_idx):
        items.append({"question": INTERVIEW_QUESTIONS[i], "answer": data.answers[i].strip(),
                      "score": results[pos]["score"], "tips": results[pos]["tips"]})
    overall = round(sum(x["score"] for x in items) / len(items))
    session = insert(db, "interview_sessions", user_id=user["_id"], score=overall, answered=len(items),
                     total=len(INTERVIEW_QUESTIONS), source=source, items=items)
    log_activity(db, user["_id"], f"Completed mock interview: {len(items)}/{len(INTERVIEW_QUESTIONS)} answered")
    return {"id": session["_id"], "score": overall, "answered": len(items), "total": len(INTERVIEW_QUESTIONS),
            "source": source, "items": items}


@router.get("/interview/sessions")
def interview_sessions(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    rows = db.interview_sessions.find({"user_id": user["_id"]}).sort("_id", -1).limit(20)
    return {"sessions": [{"id": s["_id"], "score": s["score"], "answered": s["answered"], "total": s["total"],
                          "source": s["source"], "at": iso(s["created_at"])} for s in rows]}


# ------------------------------ applications ------------------------------
def app_out(a: dict) -> dict:
    return {"id": a["_id"], "company": a["company"], "role": a["role"], "status": a["status"],
            "date": a["applied_on"]}


def _owned(db: Database, user: dict, app_id: int) -> dict:
    a = db.applications.find_one({"_id": app_id, "user_id": user["_id"]})
    if not a:
        raise HTTPException(404, "Application not found.")
    return a


@router.get("/applications")
def list_applications(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    rows = db.applications.find({"user_id": user["_id"]}).sort("_id", -1)
    return {"applications": [app_out(a) for a in rows]}


@router.post("/applications", status_code=201)
def add_application(data: ApplicationIn, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    a = insert(db, "applications", user_id=user["_id"], company=data.company, role=data.role,
               status=data.status, applied_on=data.date)
    log_activity(db, user["_id"], f"Added application: {data.role} at {data.company}")
    return {"application": app_out(a)}


@router.get("/applications/{app_id}")
def get_application(app_id: int, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    return {"application": app_out(_owned(db, user, app_id))}


@router.patch("/applications/{app_id}")
def update_application(app_id: int, data: ApplicationPatch, user: dict = Depends(get_current_user),
                       db: Database = Depends(get_db)):
    a = _owned(db, user, app_id)
    changes = {}
    if data.company is not None:
        changes["company"] = data.company.strip()
    if data.role is not None:
        changes["role"] = data.role.strip()
    if data.date is not None:
        changes["applied_on"] = data.date
    status_changed = data.status is not None and data.status != a["status"]
    if status_changed:
        changes["status"] = data.status
    if changes:
        db.applications.update_one({"_id": app_id}, {"$set": changes})
    a = {**a, **changes}
    if status_changed:
        log_activity(db, user["_id"], f"Application status → {data.status}: {a['role']} at {a['company']}")
    return {"application": app_out(a)}


@router.delete("/applications/{app_id}", status_code=204)
def delete_application(app_id: int, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    _owned(db, user, app_id)
    db.applications.delete_one({"_id": app_id})
