import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Brand from "../components/Brand";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../constants";

export default function Register() {
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", role: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { user, register } = useAuth();
  const navigate = useNavigate();

  if (user) return <Navigate to="/dashboard/overview" replace />;

  async function submit(e) {
    e.preventDefault();
    if (!form.name || !form.email || !form.password || !form.confirm || !form.role) {
      setError("Please complete all fields.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      setError("Password must be at least 8 characters and include a letter and a number.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password, role: form.role });
      navigate("/dashboard/analyze-job", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div className="auth-page">
      <Brand className="auth-brand" imageClassName="brand-image auth-logo" />
      <div className="auth-layout">
        <div className="auth-visual">
          <span className="hero-badge">BUILD YOUR FUTURE</span>
          <h1>Turn your gaps<br />into growth.</h1>
          <p>Create your account and start your personalized job readiness journey.</p>
          <div className="register-stats">
            <div><strong>01</strong><span>Target role</span></div>
            <div><strong>02</strong><span>Skill gaps</span></div>
            <div><strong>03</strong><span>Readiness</span></div>
          </div>
        </div>

        <div className="auth-card">
          <span className="eyebrow">GET STARTED</span>
          <h2>Create your account</h2>
          <p>Set up your profile and begin preparing for your target role.</p>
          <form onSubmit={submit}>
            <label>Full name
              <input autoComplete="name" placeholder="Enter your full name" value={form.name} onChange={set("name")} />
            </label>
            <label>Email address
              <input type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set("email")} />
            </label>
            <div className="two-inputs">
              <label>Password
                <input type="password" autoComplete="new-password" placeholder="8+ characters, letter + number"
                       value={form.password} onChange={set("password")} />
              </label>
              <label>Confirm password
                <input type="password" autoComplete="new-password" placeholder="Confirm password"
                       value={form.confirm} onChange={set("confirm")} />
              </label>
            </div>
            <label>Target job role
              <select value={form.role} onChange={set("role")}>
                <option value="">Select your target role</option>
                {ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="btn btn-primary btn-full" type="submit" disabled={busy}>
              {busy ? "Creating account…" : "Create Account"}
            </button>
          </form>
          <p className="auth-switch">Already have an account? <Link to="/login">Login</Link></p>
        </div>
      </div>
    </div>
  );
}
