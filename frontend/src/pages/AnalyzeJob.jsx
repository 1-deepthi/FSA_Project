import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import Notice from "../components/Notice";

export default function AnalyzeJob() {
  const [form, setForm] = useState({ title: "", company: "", description: "" });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  // Pre-fill with the most recent job so the user can edit it.
  useEffect(() => {
    api.currentJob().then(({ job }) => {
      if (job) setForm({ title: job.title, company: job.company, description: job.description });
    }).catch(() => {});
  }, []);

  async function analyze(e) {
    e.preventDefault();
    if (form.title.trim().length < 2 || form.description.trim().length < 30) {
      setError("Enter a job title and a job description with at least 30 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { job } = await api.analyzeJob(form);
      setResult(job);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">CAREER ANALYSIS</span>
          <h1>Analyze a Job</h1>
          <p>Paste a job description to identify its skill requirements.</p>
        </div>
      </div>

      {!result ? (
        <form className="form-panel wide-form" onSubmit={analyze}>
          <div className="form-section-title">
            <span className="step-badge">01</span>
            <div><h2>Tell us about the job</h2><p>Provide the job title, company and full description.</p></div>
          </div>
          <div className="two-inputs">
            <label>Job title
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </label>
            <label>Company (optional)
              <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </label>
          </div>
          <label>Job description
            <textarea required minLength={30} rows="12" maxLength="10000"
                      placeholder="Paste the complete job description..." value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <div className="char-count">{form.description.length}/10000</div>
          {error && <Notice tone="error">{error}</Notice>}
          <button className="btn btn-primary btn-full" disabled={busy}>
            {busy ? "Analyzing…" : "Analyze Job Description →"}
          </button>
        </form>
      ) : (
        <div className="analysis-result">
          <div className="success-banner">
            <span>✓</span>
            <div>
              <strong>Job description analyzed</strong>
              <p>Skills below were detected by keyword matching on the server. This is not an AI-generated assessment.</p>
            </div>
          </div>
          <div className="result-grid">
            <section className="panel">
              <span className="eyebrow">ROLE</span>
              <h2>{result.title}{result.company ? ` · ${result.company}` : ""}</h2>
              <p>{result.description}</p>
            </section>
            <section className="panel">
              <span className="eyebrow">DETECTED SKILLS ({result.skills.length})</span>
              {result.skills.length ? (
                <div className="chip-wrap">{result.skills.map((s) => <span className="chip" key={s}>{s}</span>)}</div>
              ) : (
                <Notice>No supported skill keywords were detected. Try including technical skills in the description.</Notice>
              )}
            </section>
          </div>
          <div className="panel result-actions">
            <div><strong>Next: compare your resume</strong><p>Your detected skill list has been saved for the next module.</p></div>
            <div className="cf-actions">
              <button className="btn btn-outline" onClick={() => setResult(null)}>Edit job</button>
              <button className="btn btn-primary" onClick={() => nav("/dashboard/resume")}>Continue to Resume →</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
