import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api";
import Loading from "../components/Loading";
import Notice from "../components/Notice";

const ALLOWED = ["pdf", "docx", "txt"];

export default function ResumeAnalysis() {
  const nav = useNavigate();
  const [file, setFile] = useState(null);
  const [report, setReport] = useState(null);
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [aiEnabled, setAiEnabled] = useState(null);
  const [ai, setAi] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    api.latestResume()
      .then(({ resume, job }) => { setReport(resume); setJob(job); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    api.aiStatus()
      .then((s) => setAiEnabled(s.enabled))
      .catch((err) => { setAiEnabled(false); setAiError(err.message); });
  }, []);

  function choose(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const ext = f.name.split(".").pop().toLowerCase();
    if (ext === "doc") return setError("Old .doc files are not supported. Save the resume as DOCX or PDF.");
    if (!ALLOWED.includes(ext)) return setError("Upload a PDF, DOCX or TXT file.");
    if (f.size > 5 * 1024 * 1024) return setError("File must be 5 MB or smaller.");
    setFile(f);
    setError("");
  }

  async function analyze() {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const data = await api.uploadResume(file);
      setReport(data.resume);
      setJob(data.job);
      setAi(null);
      setAiError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function getAi() {
    setAiBusy(true);
    setAiError("");
    try { setAi(await api.aiResumeReview()); }
    catch (err) {
      setAiError(err.message);
      if (err.status === 503) setAiEnabled(false);
    }
    finally { setAiBusy(false); }
  }

  if (loading) return <div className="page"><Loading /></div>;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">RESUME INTELLIGENCE</span>
          <h1>Resume & ATS Analysis</h1>
          <p>Compare your resume text against the skills detected in your target job.</p>
        </div>
      </div>

      {!job && (
        <Notice>
          You need a target job first. <Link to="/dashboard/analyze-job">Analyze a job →</Link>
        </Notice>
      )}

      {!report ? (
        <div className="form-panel">
          <div className="upload-zone">
            <div className="upload-icon">↑</div>
            <h2>Upload your resume</h2>
            <p>Choose a resume from your computer.</p>
            <small>PDF, DOCX or TXT · Maximum 5 MB</small>
            <label className="btn btn-primary upload-button">Choose Resume
              <input type="file" accept=".pdf,.docx,.txt" onChange={choose} hidden />
            </label>
          </div>
          {file && (
            <div className="selected-file">
              <span>▣</span>
              <div><strong>{file.name}</strong><small>{(file.size / 1024 / 1024).toFixed(2)} MB</small></div>
              <span className="file-check">✓</span>
            </div>
          )}
          <Notice>Your file is uploaded to your Cypher server, its text is extracted, and it is compared with the job's skills. Scanned (image-only) PDFs cannot be read.</Notice>
          {error && <Notice tone="error">{error}</Notice>}
          <button className="btn btn-primary btn-full" disabled={!file || !job || busy} onClick={analyze}>
            {busy ? "Analyzing…" : "Analyze Resume →"}
          </button>
        </div>
      ) : (
        <div className="analysis-result">
          <div className="match-header">
            <div className="match-score-large"><strong>{report.score}%</strong><span>Keyword Match</span></div>
            <div>
              <span className="eyebrow">ANALYSIS RESULT · {report.filename}</span>
              <h2>{report.score >= 70 ? "Good keyword coverage." : "There are skills you can strengthen."}</h2>
              <p>Matched {report.matched.length} of {report.rows.length} detected job skills. This is an illustrative keyword score, not a certified ATS score.</p>
            </div>
          </div>

          <section className="panel">
            <div className="table-heading"><h2>Requirement match</h2><span className="muted">{job?.title}</span></div>
            <div className="match-table">
              {report.rows.map((r) => (
                <div className="match-row" key={r.skill}>
                  <strong>{r.skill}</strong>
                  <span className={`status-pill ${r.matched ? "strong" : "missing"}`}>{r.matched ? "Matched" : "Missing"}</span>
                  <span>{r.matched ? "Keyword found in resume text" : "Consider adding evidence if you genuinely have this skill"}</span>
                </div>
              ))}
            </div>
          </section>

          {error && <Notice tone="error">{error}</Notice>}

          <section className="panel">
            <span className="eyebrow">AI RESUME REVIEW</span>
            {aiEnabled === false ? (
              <Notice tone="error">
                {aiError || "AI features are not configured. Add GEMINI_API_KEY to backend/.env and restart the backend."}
              </Notice>
            ) : aiEnabled === null ? (
              <p>Checking AI availability…</p>
            ) : !ai ? (
                <>
                  <p>Get written suggestions from Gemini based on your resume text and this job.</p>
                  {aiError && <Notice tone="error">{aiError}</Notice>}
                  <button className="btn btn-outline" onClick={getAi} disabled={aiBusy}>{aiBusy ? "Reviewing…" : "Get AI suggestions"}</button>
                </>
            ) : (
                <>
                  <p>{ai.summary}</p>
                  <strong>Strengths</strong><ul className="cf-tips">{ai.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                  <strong>Improve</strong><ul className="cf-tips">{ai.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
                  <strong>Suggested bullet points</strong><ul className="cf-tips">{ai.suggested_bullets.map((s, i) => <li key={i}>{s}</li>)}</ul>
                  <small>AI suggestions can be wrong. Only use bullet points that are true for you.</small>
                </>
            )}
          </section>

          <div className="cf-actions">
            <button className="btn btn-outline" onClick={() => { setReport(null); setFile(null); setAi(null); }}>Analyze another resume</button>
            <button className="btn btn-primary" onClick={() => nav("/dashboard/skill-gaps")}>View skill gaps →</button>
          </div>
        </div>
      )}
    </div>
  );
}
