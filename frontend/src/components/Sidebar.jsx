import { NavLink, Link, useNavigate } from "react-router-dom";
import Brand from "./Brand";
import { useAuth } from "../context/AuthContext";

const items = [
  ["overview", "Dashboard", "⌂"],
  ["analyze-job", "Analyze Job", "⌕"],
  ["resume", "My Resume", "▣"],
  ["applications", "Applications", "▤"],
  ["skill-gaps", "Skill Gaps", "◈"],
  ["preparation", "Preparation Plan", "✓"],
  ["assessments", "Assessments", "◉"],
  ["mock-interview", "Mock Interview", "◌"],
  ["progress", "Progress", "↗"],
  ["settings", "Settings", "⚙"],
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initials = (user?.name || "?").split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();

  async function signOut() {
    await logout();
    navigate("/login");
  }

  return (
    <aside className="sidebar">
      <Brand to="/dashboard/overview" className="brand sidebar-brand" imageClassName="brand-image sidebar-logo" />

      <div className="sidebar-section-label">WORKSPACE</div>

      <nav className="sidebar-nav">
        {items.map(([path, label, icon]) => (
          <NavLink
            key={path}
            to={`/dashboard/${path}`}
            className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
          >
            <span className="sidebar-icon">{icon}</span>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-help">
          <div className="help-icon">?</div>
          <strong>Need help?</strong>
          <p>Review your career preparation journey.</p>
          <Link to="/dashboard/progress">View progress →</Link>
        </div>

        <div className="user-mini">
          <div className="avatar">{initials}</div>
          <div>
            <strong>{user?.name}</strong>
            <span>{user?.role || "No target role set"}</span>
          </div>
        </div>
        <button className="logout-btn" onClick={signOut}>Log out</button>
      </div>
    </aside>
  );
}
