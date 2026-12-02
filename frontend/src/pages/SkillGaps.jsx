import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import Loading from "../components/Loading";
import Notice from "../components/Notice";

export default function SkillGaps() {
  const [job, setJob] = useState(null);
  const [saved, setSaved] = useState({});
  const [levels, setLevels] = useState({});
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ tone: "", text: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.skills().then((d) => {
      setJob(d.job);
      setSaved(d.levels);
      setLevels(d.levels);
    }).catch((e) => setMsg({ tone: "error", text: e.message })).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page"><Loading /></div>;

  const skills = job?.skills || [];
  const level = (s) => levels[s] || 1;

  async function save() {
    setBusy(true);
    setMsg({ tone: "", text: "" });
    try {
      const all = Object.fromEntries(skills.map((s) => [s, level(s)]));
      const res = await api.saveSkills(all);
      setSaved(res.levels);
      setLevels(res.levels);
      setMsg({ tone: "success", text: `Your skill ratings have been saved. Readiness is now ${res.readiness}%.` });
    } catch (err) {
      setMsg({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">SKILL INTELLIGENCE</span>
          <h1>Your Skill Gaps</h1>
          <p>Rate your current proficiency honestly. Cypher compares it with your target job skills.</p>
        </div>
        <span className="priority-tag">{skills.filter((s) => level(s) < 3).length} DEVELOPMENT AREAS</span>
      </div>

      {!job || skills.length === 0 ? (
        <section className="panel">
          <div className="cf-empty">
            {job ? "No known skills were detected in your job description." : "No target job yet."}{" "}
            <Link to="/dashboard/analyze-job">Analyze a job →</Link>
          </div>
        </section>
      ) : (
        <>
          <section className="panel">
            <span className="eyebrow">TARGET ROLE · {job.title}</span>
            <h2>Rate your proficiency</h2>
            <p>1 = Beginner · 2 = Basic · 3 = Intermediate · 4 = Advanced · 5 = Expert</p>
            {skills.map((s) => (
              <div className="cf-skill" key={s}>
                <strong>{s}</strong>
                <input type="range" min="1" max="5" value={level(s)} aria-label={`${s} proficiency`}
                       onChange={(e) => setLevels({ ...levels, [s]: Number(e.target.value) })} />
                <b>{level(s)}/5</b>
              </div>
            ))}
            {msg.text && <Notice tone={msg.tone}>{msg.text}</Notice>}
            <div className="cf-actions">
              <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save skill ratings"}</button>
              <button className="btn btn-outline" onClick={() => setLevels(saved)}>Reset changes</button>
            </div>
          </section>

          <section className="panel">
            <span className="eyebrow">RECOMMENDED FOCUS</span>
            <h2>Prioritize these skills</h2>
            {skills.filter((s) => level(s) < 3).sort((a, b) => level(a) - level(b)).map((s) => (
              <div className="cf-task" key={s}>
                <span className="priority-tag">HIGH</span>
                <div>
                  <strong>{s}</strong>
                  <p style={{ margin: "4px 0" }}>Current level {level(s)}/5. Add a practical exercise and a project example to strengthen evidence.</p>
                </div>
              </div>
            ))}
            {skills.every((s) => level(s) >= 3) && <div className="cf-empty">No development areas at the moment. Nice work.</div>}
          </section>
        </>
      )}
    </div>
  );
}
