export default function SkillCard({ name, level, status, description }) {
  const statusClass = status.toLowerCase().replace(" ", "-");
  return (
    <div className="skill-card">
      <div className="skill-card-top">
        <div>
          <h3>{name}</h3>
          <span className={`status-pill ${statusClass}`}>{status}</span>
        </div>
        <strong>{level}%</strong>
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${level}%` }} />
      </div>
      <p>{description}</p>
    </div>
  );
}
