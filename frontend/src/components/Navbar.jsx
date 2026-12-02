import { Link, useLocation } from "react-router-dom";
import Brand from "./Brand";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const location = useLocation();
  const { user } = useAuth();
  const isAuth = ["/login", "/register"].includes(location.pathname);
  return (
    <header className="top-nav public-nav">
      <Brand />
      {!isAuth && (
        <nav className="public-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#about">About</a>
        </nav>
      )}
      <div className="nav-actions">
        {user ? (
          <Link className="btn btn-primary btn-small" to="/dashboard/overview">Open dashboard</Link>
        ) : (
          <>
            <Link className="btn btn-outline btn-small" to="/login">Login</Link>
            <Link className="btn btn-primary btn-small" to="/register">Get Started</Link>
          </>
        )}
      </div>
    </header>
  );
}
