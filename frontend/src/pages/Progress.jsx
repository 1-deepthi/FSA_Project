import { Link } from "react-router-dom";
import { api } from "../services/api";
import useApi from "../hooks/useApi";
import ProgressChart from "../components/ProgressChart";
import Loading from "../components/Loading";
import Notice from "../components/Notice";

export default function Progress() {
  const { data: d, loading, error } = useApi(api.progress);
  if (loading) return <div className="page"><Loading /></div>;
  if (error) return <div className="page"><Notice tone="error">{error}</Notice></div>;

  const score = d.readiness.score;
  const c = d.readiness.components;
  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">YOUR GROWTH</span>
          <h1>Progress</h1>
          <p>Your metrics are calculated from the activity saved in your account.</p>
        </div>
      </div>

      <div className="progress-top">
        <div className="progress-big"><span>Current readiness</span><strong>{score}%</strong><small>Calculated estimate</small></div>
        <div className="progress-big"><span>Tasks completed</span><strong>{d.tasks.completed}/{d.tasks.total}</strong><small>{d.tasks.total - d.tasks.completed} remaining</small></div>
        <div className="progress-big"><span>Interview sessions</span><strong>{d.interviews.count}</strong><small>{d.interviews.answers} answers submitted</small></div>
      </div>

      <ProgressChart history={d.history} current={score} />

      <section className="panel">
        <span className="eyebrow">HOW YOUR SCORE IS BUILT</span>
        <h2>Readiness components</h2>
        {[["Skill ratings", c.skills, "35%"], ["Preparation tasks", c.tasks, "20%"],
          ["Resume match", c.resume, "25%"], ["Assessments", c.assessments, "20%"]].map(([label, val, weight]) => (
          <div className="cf-skill" key={label}>
            <strong>{label} <small>(weight {weight})</small></strong>
            <div className="progress-track"><div className="progress-fill" style={{ width: `${val}%` }} /></div>
            <b>{val}%</b>
          </div>
        ))}
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <span className="eyebrow">ASSESSMENT HISTORY</span>
          <h2>Recent results</h2>
          {d.assessments.length ? d.assessments.map((a) => (
            <div className="cf-task" key={a.id}>
              <strong>{a.score}%</strong>
              <span>{a.correct}/{a.total} correct · {new Date(a.at).toLocaleDateString()}</span>
              <Link to={`/dashboard/assessments/${a.id}`} className="btn btn-outline btn-small">Review</Link>
            </div>
          )) : <div className="cf-empty">Complete an assessment to see your results.</div>}
        </section>

        <section className="panel">
          <span className="eyebrow">NEXT MILESTONE</span>
          <h2>{score >= 90 ? "Excellent progress!" : "Reach 90% readiness"}</h2>
          <p>{Math.max(0, 90 - score)} percentage points to your next milestone. Continue with your preparation plan.</p>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.min((score / 90) * 100, 100)}%` }} /></div>
          <Link className="btn btn-primary" to="/dashboard/preparation">Continue preparation</Link>
        </section>
      </div>
    </div>
  );
}
