import { Link } from "react-router-dom";
import { api } from "../services/api";
import useApi from "../hooks/useApi";
import Loading from "../components/Loading";
import Notice from "../components/Notice";
import { useAuth } from "../context/AuthContext";

const NEXT_STEPS = [
  ["Analyze a target job", "Extract skills from a job description", "/dashboard/analyze-job"],
  ["Upload your resume", "Get a keyword-based match estimate", "/dashboard/resume"],
  ["Review skill gaps", "Rate your current proficiency", "/dashboard/skill-gaps"],
  ["Practice an interview", "Answer role-specific questions", "/dashboard/mock-interview"],
];

export default function Dashboard() {
  const { user } = useAuth();
  const { data: d, loading, error } = useApi(api.dashboard);

  if (loading) return <div className="page"><Loading /></div>;
  if (error) return <div className="page"><Notice tone="error">{error}</Notice></div>;

  const score = d.readiness.score;
  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">YOUR CAREER COMMAND CENTRE</span>
          <h1>Welcome back, {user.name.split(" ")[0]} 👋</h1>
          <p>Here is your current job-readiness snapshot. Your figures update as you use Cypher.</p>
        </div>
        <Link className="btn btn-primary" to="/dashboard/analyze-job">Analyze a job →</Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card"><span>Job readiness</span><strong>{score}%</strong><small>Calculated from your skills, resume, tasks and assessments</small></div>
        <div className="stat-card"><span>Resume match</span><strong>{d.resume ? `${d.resume.score}%` : "—"}</strong><small>{d.resume?.filename || "Upload a resume to calculate"}</small></div>
        <div className="stat-card"><span>Preparation tasks</span><strong>{d.tasks.completed}/{d.tasks.total}</strong><small>{d.tasks.total - d.tasks.completed} tasks remaining</small></div>
        <div className="stat-card"><span>Applications</span><strong>{d.applications}</strong><small>Tracked opportunities</small></div>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <span className="eyebrow">YOUR NEXT STEPS</span>
          <h2>Build your job readiness</h2>
          <p>Complete these actions to improve your profile.</p>
          {NEXT_STEPS.map(([title, text, to]) => (
            <div className="cf-task" key={title}>
              <div style={{ flex: 1 }}><strong>{title}</strong><p style={{ margin: "4px 0" }}>{text}</p></div>
              <Link to={to} className="btn btn-outline btn-small">Open →</Link>
            </div>
          ))}
        </section>

        <section className="panel">
          <span className="eyebrow">READINESS OVERVIEW</span>
          <h2>{score}% ready</h2>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${score}%` }} /></div>
          <p>An estimate from your skill ratings, resume match, plan progress and assessments. It is a guide, not an employer ATS score.</p>
          <div className="resource-box">
            <span>TARGET ROLE</span>
            <strong>{d.job ? `${d.job.title} · ${d.job.company || "Company not specified"}` : "Analyze a job to set your target"}</strong>
          </div>
          <Link className="btn btn-primary" to="/dashboard/progress">View detailed progress</Link>
        </section>
      </div>

      <section className="panel">
        <div className="cf-row">
          <div><span className="eyebrow">RECENT ACTIVITY</span><h2>What you've been working on</h2></div>
          <Link to="/dashboard/progress">See progress →</Link>
        </div>
        {d.activity.length ? d.activity.map((a, i) => (
          <div className="cf-task" key={i}><span>✓</span><div><strong>{a.label}</strong><small>{new Date(a.at).toLocaleString()}</small></div></div>
        )) : <div className="cf-empty">Your activity will appear here as you use the platform.</div>}
      </section>
    </div>
  );
}
