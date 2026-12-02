export default function ReadinessScore({ score = 78 }) {
  const circumference = 2 * Math.PI * 48;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="readiness-score">
      <div className="score-ring">
        <svg viewBox="0 0 120 120">
          <circle className="ring-bg" cx="60" cy="60" r="48" />
          <circle
            className="ring-value"
            cx="60"
            cy="60"
            r="48"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="score-center">
          <strong>{score}</strong>
          <span>/100</span>
        </div>
      </div>
      <div>
        <span className="eyebrow">JOB READINESS SCORE</span>
        <h2>{score >= 80 ? "You're almost ready!" : "You're on the right track!"}</h2>
        <p>Your score combines resume quality, skills, projects and interview preparation.</p>
      </div>
    </div>
  );
}
