import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../services/api";
import { APP_STATUSES } from "../constants";
import Loading from "../components/Loading";
import Notice from "../components/Notice";

const today = () => new Date().toISOString().slice(0, 10);
const blank = () => ({ company: "", role: "", status: "Interested", date: today() });

function Detail({ id }) {
  const navigate = useNavigate();
  const [app, setApp] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.application(id).then((d) => setApp(d.application)).catch((e) => setError(e.message));
  }, [id]);

  async function setStatus(status) {
    try {
      const d = await api.updateApplication(id, { status });
      setApp(d.application);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  if (error && !app) {
    return (
      <div className="page">
        <div className="cf-empty">{error} <Link to="/dashboard/applications">Return to applications</Link></div>
      </div>
    );
  }
  if (!app) return <div className="page"><Loading /></div>;

  return (
    <div className="page">
      <Link className="back-link" to="/dashboard/applications">← Back to applications</Link>
      <div className="detail-header">
        <div className="company-logo large">{app.company[0]?.toUpperCase()}</div>
        <div>
          <span className="eyebrow">APPLICATION DETAILS</span>
          <h1>{app.role}</h1>
          <p>{app.company} · Added {app.date}</p>
        </div>
        <span className="application-status">{app.status}</span>
      </div>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Update application status</h2>
        {error && <Notice tone="error">{error}</Notice>}
        <select value={app.status} onChange={(e) => setStatus(e.target.value)}>
          {APP_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <div className="cf-actions">
          <button className="btn btn-outline" onClick={async () => {
            if (!window.confirm("Delete this application?")) return;
            await api.deleteApplication(id);
            navigate("/dashboard/applications");
          }}>Delete application</button>
        </div>
      </section>
    </div>
  );
}

function List() {
  const [apps, setApps] = useState(null);
  const [form, setForm] = useState(blank());
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.applications().then((d) => setApps(d.applications)).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.addApplication(form);
      setForm(blank());
      setShow(false);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    try {
      await api.deleteApplication(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!apps && !error) return <div className="page"><Loading /></div>;
  const list = apps || [];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">JOB TRACKER</span>
          <h1>My Applications</h1>
          <p>Keep your opportunities and application stages organized.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShow(!show)}>+ Add Application</button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {show && (
        <form className="form-panel wide-form" onSubmit={add}>
          <h2>New application</h2>
          <div className="two-inputs">
            <label>Company<input required maxLength={160} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
            <label>Job role<input required maxLength={160} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} /></label>
          </div>
          <div className="two-inputs">
            <label>Application date<input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
            <label>Status
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {APP_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <div className="cf-actions">
            <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save application"}</button>
            <button type="button" className="btn btn-outline" onClick={() => setShow(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="application-stats">
        {APP_STATUSES.slice(0, 4).map((s) => (
          <div className="panel" key={s}><span>{s}</span><strong>{list.filter((a) => a.status === s).length}</strong></div>
        ))}
      </div>

      {list.length ? list.map((a) => (
        <div className="application-card" key={a.id}>
          <div className="company-logo">{a.company[0]?.toUpperCase()}</div>
          <div className="application-main">
            <div><h3>{a.role}</h3><span>{a.company} · {a.date}</span></div>
            <span className="application-status">{a.status}</span>
            <div className="cf-actions">
              <Link className="btn btn-outline btn-small" to={`/dashboard/applications/${a.id}`}>View / update</Link>
              <button className="btn btn-outline btn-small" onClick={() => remove(a.id)}>Delete</button>
            </div>
          </div>
        </div>
      )) : <div className="cf-empty">No applications yet. Add your first opportunity above.</div>}
    </div>
  );
}

export default function Applications() {
  const { id } = useParams();
  return id ? <Detail id={id} /> : <List />;
}
