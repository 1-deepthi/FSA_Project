import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Brand from "../components/Brand";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const target = location.state?.from || "/dashboard/overview";

  if (user) return <Navigate to={target} replace />;

  async function submit(e) {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError("Please enter your email and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await login(form.email.trim(), form.password);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <Brand className="auth-brand" imageClassName="brand-image auth-logo" />
      <div className="auth-layout">
        <div className="auth-visual">
          <span className="hero-badge">WELCOME BACK</span>
          <h1>Your career<br />deserves a plan.</h1>
          <p>Continue your personalized journey toward becoming job-ready.</p>
          <div className="auth-illustration">
            <div className="illustration-card"><strong>78</strong><span>Readiness</span></div>
            <div className="illustration-person">◕</div>
            <div className="illustration-spark">✦</div>
          </div>
        </div>

        <div className="auth-card">
          <span className="eyebrow">ACCOUNT LOGIN</span>
          <h2>Welcome back</h2>
          <p>Log in to continue your preparation journey.</p>
          <form onSubmit={submit}>
            <label>Email address
              <input type="email" autoComplete="email" placeholder="you@example.com" value={form.email}
                     onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label>Password
              <input type="password" autoComplete="current-password" placeholder="Enter your password"
                     value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="btn btn-primary btn-full" type="submit" disabled={busy}>
              {busy ? "Logging in…" : "Login"}
            </button>
          </form>
          <p className="auth-switch">Don't have an account? <Link to="/register">Create account</Link></p>
        </div>
      </div>
    </div>
  );
}
