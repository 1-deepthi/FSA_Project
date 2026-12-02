export default function StatCard({ label, value, change, icon, tone = "blue" }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}>{icon}</div>
      <div className="stat-content">
        <span>{label}</span>
        <strong>{value}</strong>
        {change && <small>{change}</small>}
      </div>
    </div>
  );
}
