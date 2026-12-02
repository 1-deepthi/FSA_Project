import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { INDUSTRIES, ROLES } from "../constants";
import Notice from "../components/Notice";

const REMINDERS = [["preparation", "Preparation reminders"], ["interview", "Interview reminders"], ["weekly", "Weekly progress summary"]];

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState(user.role || "");
  const [industry, setIndustry] = useState(user.industry || "Technology");
  const [rem, setRem] = useState(user.reminders || {});
  const [msg, setMsg] = useState({ tone: "", text: "" });
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwMsg, setPwMsg] = useState({ tone: "", text: "" });
  const [delPw, setDelPw] = useState("");
  const [delMsg, setDelMsg] = useState("");

  const roles = ROLES.includes(role) || !role ? ROLES : [role, ...ROLES];

  async function save() {
    setMsg({ tone: "", text: "" });
    try {
      const { user: u } = await api.updateProfile({ name, email, role, industry, reminders: rem });
      setUser(u);
      setMsg({ tone: "success", text: "Profile settings saved." });
    } catch (err) {
      setMsg({ tone: "error", text: err.message });
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    setPwMsg({ tone: "", text: "" });
    try {
      await api.changePassword(pw.current, pw.next);
      setPw({ current: "", next: "" });
      setPwMsg({ tone: "success", text: "Password changed. Your other devices have been signed out." });
    } catch (err) {
      setPwMsg({ tone: "error", text: err.message });
    }
  }

  async function logoutEverywhere() {
    await api.logoutAll().catch(() => {});
    await logout();
    navigate("/login");
  }

  async function deleteAccount(e) {
    e.preventDefault();
    if (!window.confirm("This permanently deletes your account and all your data. Continue?")) return;
    try {
      await api.deleteAccount(delPw);
      await logout();
      navigate("/");
    } catch (err) {
      setDelMsg(err.message);
    }
  }

  const initials = name.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">ACCOUNT</span>
          <h1>Profile & Settings</h1>
          <p>Update your profile, preferences and security.</p>
        </div>
      </div>

      <div className="settings-layout">
        <section className="panel">
          <div className="profile-header">
            <div className="avatar avatar-large">{initials}</div>
            <div><h2>{name}</h2><p>{email}</p></div>
          </div>
          <div className="settings-form">
            <label>Full name<input required value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label>Email address<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>Target role
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="">Not set</option>
                {roles.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <label>Target industry
              <select value={industry} onChange={(e) => setIndustry(e.target.value)}>
                {INDUSTRIES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
          </div>
          {msg.text && <Notice tone={msg.tone}>{msg.text}</Notice>}
          <div className="panel-actions"><button className="btn btn-primary" onClick={save}>Save Changes</button></div>
        </section>

        <aside className="panel">
          <span className="eyebrow">PREFERENCES</span>
          <h2>Notifications</h2>
          {REMINDERS.map(([k, label]) => (
            <label className="toggle-row" key={k}>
              <div><strong>{label}</strong><small>Saved to your account (email delivery is not set up yet).</small></div>
              <input type="checkbox" checked={!!rem[k]} onChange={(e) => setRem({ ...rem, [k]: e.target.checked })} />
            </label>
          ))}
          <small>Click “Save Changes” to store these.</small>
        </aside>
      </div>

      <div className="settings-layout">
        <section className="panel">
          <span className="eyebrow">SECURITY</span>
          <h2>Change password</h2>
          <form className="settings-form" onSubmit={changePassword}>
            <label>Current password<input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
            <label>New password<input type="password" autoComplete="new-password" placeholder="8+ characters, letter + number" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></label>
            {pwMsg.text && <Notice tone={pwMsg.tone}>{pwMsg.text}</Notice>}
            <div className="cf-actions">
              <button className="btn btn-primary" disabled={!pw.current || pw.next.length < 8}>Update password</button>
              <button type="button" className="btn btn-outline" onClick={logoutEverywhere}>Log out of all devices</button>
            </div>
          </form>
        </section>

        <aside className="panel cf-danger">
          <span className="eyebrow">DANGER ZONE</span>
          <h2>Delete account</h2>
          <p>Permanently removes your account, resumes, results and applications. This cannot be undone.</p>
          <form onSubmit={deleteAccount} className="settings-form">
            <label>Confirm with your password<input type="password" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} /></label>
            {delMsg && <Notice tone="error">{delMsg}</Notice>}
            <div className="cf-actions"><button className="btn btn-danger" disabled={!delPw}>Delete my account</button></div>
          </form>
        </aside>
      </div>
    </div>
  );
}
