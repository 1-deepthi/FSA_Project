import io

from docx import Document

from .conftest import JOB, RESUME, auth, signup


def make_docx(text: str) -> bytes:
    d = Document()
    d.add_paragraph(text)
    buf = io.BytesIO()
    d.save(buf)
    return buf.getvalue()


def make_pdf(text: str) -> bytes:
    """Smallest valid single-page PDF containing one line of text."""
    stream = f"BT /F1 12 Tf 50 700 Td ({text}) Tj ET".encode()
    objs = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out, offsets = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % i + o + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
    for off in offsets:
        out += b"%010d 00000 n \n" % off
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF" % (len(objs) + 1, xref)
    return out


def test_job_analysis_detects_skills(client):
    t = signup(client)
    r = client.post("/api/jobs/analyze", headers=auth(t), json={"title": "Data Analyst", "company": "Microsoft", "description": JOB})
    assert r.status_code == 201
    skills = r.json()["job"]["skills"]
    for s in ["Python", "SQL", "Excel", "Statistics", "Data Visualization", "Power BI", "Communication", "Problem Solving"]:
        assert s in skills
    assert "Java" not in skills and "JavaScript" not in skills
    assert client.post("/api/jobs/analyze", headers=auth(t), json={"title": "x", "description": "short"}).status_code == 422
    assert client.get("/api/jobs/current", headers=auth(t)).json()["job"]["title"] == "Data Analyst"


def test_resume_requires_job_and_validates_files(client):
    t = signup(client)
    files = {"file": ("r.txt", RESUME.encode(), "text/plain")}
    assert client.post("/api/resume", headers=auth(t), files=files).status_code == 409
    client.post("/api/jobs/analyze", headers=auth(t), json={"title": "Data Analyst", "description": JOB})
    assert client.post("/api/resume", headers=auth(t), files={"file": ("r.doc", b"x" * 100, "application/msword")}).status_code == 415
    assert client.post("/api/resume", headers=auth(t), files={"file": ("r.exe", b"x" * 100, "application/octet-stream")}).status_code == 415
    assert client.post("/api/resume", headers=auth(t), files={"file": ("r.txt", b"x" * (5 * 1024 * 1024 + 10), "text/plain")}).status_code == 413
    assert client.post("/api/resume", headers=auth(t), files={"file": ("r.txt", b"tiny", "text/plain")}).status_code == 422
    assert client.post("/api/resume", headers=auth(t), files={"file": ("r.pdf", b"not a pdf at all" * 10, "application/pdf")}).status_code == 422


def test_resume_txt_docx_pdf_scoring(client):
    t = signup(client)
    client.post("/api/jobs/analyze", headers=auth(t), json={"title": "Data Analyst", "description": JOB})
    for name, data in [("r.txt", RESUME.encode()), ("r.docx", make_docx(RESUME)),
                       ("r.pdf", make_pdf("Python SQL Excel Statistics Power BI communication problem-solving data visualization"))]:
        r = client.post("/api/resume", headers=auth(t), files={"file": (name, data, "application/octet-stream")})
        assert r.status_code == 201, (name, r.text)
        res = r.json()["resume"]
        assert 0 <= res["score"] <= 100 and len(res["rows"]) == 8
    assert res["score"] == 100                                    # the PDF mentions all eight skills
    r = client.post("/api/resume", headers=auth(t), files={"file": ("r.txt", RESUME.encode(), "text/plain")})
    res = r.json()["resume"]
    assert "Python" in res["matched"] and "Tableau" not in res["matched"]
    assert res["score"] == round(len(res["matched"]) / 8 * 100)


def test_skills_plan_and_readiness_math(client):
    t = signup(client)
    h = auth(t)
    assert client.get("/api/dashboard", headers=h).json()["readiness"]["score"] == 0       # nothing assumed
    client.post("/api/jobs/analyze", headers=h, json={"title": "Data Analyst", "description": JOB})
    assert client.put("/api/skills", headers=h, json={"levels": {"Python": 9}}).status_code == 422
    assert client.put("/api/skills", headers=h, json={"levels": {"Tableau": 3}}).status_code == 422   # not in this job
    levels = {s: 5 for s in ["Python", "SQL", "Excel", "Statistics", "Data Visualization", "Power BI", "Communication", "Problem Solving"]}
    r = client.put("/api/skills", headers=h, json={"levels": levels})
    assert r.status_code == 200 and r.json()["readiness"] == 35                               # 100% skills * 0.35
    client.post("/api/resume", headers=h, files={"file": ("r.txt", RESUME.encode(), "text/plain")})
    plan = client.get("/api/plan", headers=h).json()
    assert plan["total"] == 8 and plan["completed"] == 0
    assert client.put("/api/plan/tasks/99", headers=h, json={"done": True}).status_code == 404
    for i in range(4):
        r = client.put(f"/api/plan/tasks/{i}", headers=h, json={"done": True})
    assert r.json()["completed"] == 4 and r.json()["percent"] == 50
    d = client.get("/api/dashboard", headers=h).json()
    c = d["readiness"]["components"]
    expected = round(c["skills"] * .35 + 50 * .20 + c["resume"] * .25 + 0)
    assert abs(d["readiness"]["score"] - expected) <= 1
    hist = client.get("/api/progress", headers=h).json()["history"]
    assert len(hist) >= 5 and hist[-1]["score"] == d["readiness"]["score"]


def test_assessment_hides_answers_and_grades_server_side(client):
    t = signup(client)
    h = auth(t)
    q = client.get("/api/assessments/questions", headers=h).json()
    assert len(q["questions"]) == 8 and "answer" not in str(q).lower() and "correct" not in str(q).lower()
    assert client.post("/api/assessments/submit", headers=h, json={"answers": [0, 1]}).status_code == 422
    assert client.post("/api/assessments/submit", headers=h, json={"answers": [0] * 7 + [None]}).status_code == 422
    assert client.post("/api/assessments/submit", headers=h, json={"answers": [9] * 8}).status_code == 422
    perfect = [0, 1, 1, 2, 1, 0, 1, 0]
    r = client.post("/api/assessments/submit", headers=h, json={"answers": perfect})
    assert r.status_code == 201 and r.json()["score"] == 100 and r.json()["correct"] == 8
    attempt_id = r.json()["id"]
    review = client.get(f"/api/assessments/attempts/{attempt_id}", headers=h).json()
    assert review["review"][0]["correct"] == 0 and review["review"][0]["explanation"]
    # another user cannot read it
    t2 = signup(client, email="b@example.com")
    assert client.get(f"/api/assessments/attempts/{attempt_id}", headers=auth(t2)).status_code == 404


def test_assessment_questions_follow_selected_role(client):
    token = signup(client, role="Software Engineer")
    headers = auth(token)
    quiz = client.get("/api/assessments/questions", headers=headers).json()
    assert quiz["role"] == "Software Engineer"
    assert quiz["title"] == "Software Engineering Fundamentals"
    assert len(quiz["questions"]) == 8
    assert "complexity" in quiz["questions"][1]["prompt"].lower()

    answers = [1, 0, 1, 1, 1, 0, 1, 2]
    result = client.post("/api/assessments/submit", headers=headers, json={"answers": answers})
    assert result.status_code == 201 and result.json()["score"] == 100
    review = client.get(f"/api/assessments/attempts/{result.json()['id']}", headers=headers).json()
    assert review["review"][1]["prompt"] == quiz["questions"][1]["prompt"]


def test_interview_rule_feedback(client):
    t = signup(client)
    h = auth(t)
    qs = client.get("/api/interview/questions", headers=h).json()
    assert len(qs["questions"]) == 6
    assert client.post("/api/interview/submit", headers=h, json={"answers": [""] * 6}).status_code == 422
    assert client.post("/api/interview/submit", headers=h, json={"answers": ["a"] * 3}).status_code == 422
    good = ("First, I defined the problem because stakeholders needed churn answers. I cleaned the data in Python, "
            "then built a model. The result was a 12% drop in churn, so we rolled it out.")
    r = client.post("/api/interview/submit", headers=h, json={"answers": [good, "ok", "", "", "", ""]})
    assert r.status_code == 201
    body = r.json()
    assert body["source"] == "rules" and body["answered"] == 2 and len(body["items"]) == 2
    assert body["items"][0]["score"] > body["items"][1]["score"] and len(body["items"][0]["tips"]) == 3


def test_ai_disabled_without_key(client):
    t = signup(client)
    assert client.get("/api/ai/status", headers=auth(t)).json()["enabled"] is False
    assert client.post("/api/ai/resume-analysis", headers=auth(t)).status_code == 503


def test_applications_crud_and_isolation(client):
    t1 = signup(client)
    t2 = signup(client, email="b@example.com")
    h1, h2 = auth(t1), auth(t2)
    bad = client.post("/api/applications", headers=h1, json={"company": "X", "role": "Y", "status": "Hired", "date": "2025-01-01"})
    assert bad.status_code == 422
    r = client.post("/api/applications", headers=h1, json={"company": "Acme", "role": "Analyst", "status": "Applied", "date": "2025-01-01"})
    assert r.status_code == 201
    app_id = r.json()["application"]["id"]
    assert client.get(f"/api/applications/{app_id}", headers=h2).status_code == 404
    assert client.patch(f"/api/applications/{app_id}", headers=h2, json={"status": "Offer"}).status_code == 404
    assert client.delete(f"/api/applications/{app_id}", headers=h2).status_code == 404
    assert client.patch(f"/api/applications/{app_id}", headers=h1, json={"status": "Interview"}).json()["application"]["status"] == "Interview"
    assert len(client.get("/api/applications", headers=h1).json()["applications"]) == 1
    assert client.get("/api/applications", headers=h2).json()["applications"] == []
    assert client.delete(f"/api/applications/{app_id}", headers=h1).status_code == 204


def test_profile_update_and_email_clash(client):
    t1 = signup(client)
    signup(client, email="b@example.com")
    h = auth(t1)
    ok = client.put("/api/me", headers=h, json={"name": "Alice B", "email": "a@example.com", "role": "Data Scientist",
                                                  "industry": "Finance", "reminders": {"weekly": False}})
    assert ok.status_code == 200 and ok.json()["user"]["reminders"]["weekly"] is False
    assert ok.json()["user"]["reminders"]["interview"] is True
    clash = client.put("/api/me", headers=h, json={"name": "Alice B", "email": "b@example.com"})
    assert clash.status_code == 409


def test_health_and_security_headers(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"
    assert r.headers["x-content-type-options"] == "nosniff"
