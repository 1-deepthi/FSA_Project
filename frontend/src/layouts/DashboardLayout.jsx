import { Outlet, Link, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Brand from "../components/Brand";

export default function DashboardLayout() {
  const navigate = useNavigate();
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="dashboard-main">
        <div className="mobile-topbar">
          <Brand className="mobile-brand" imageClassName="brand-image mobile-logo" />
          <Link to="/dashboard/overview" style={{color:"white"}}>Dashboard</Link>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
