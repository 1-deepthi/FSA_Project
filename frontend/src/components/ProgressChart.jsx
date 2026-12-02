/** Readiness over time, drawn from the snapshots the server records after each milestone. */
export default function ProgressChart({ history = [], current = 0 }) {
  const n = history.length;
  const points = history.map((h, i) => [
    30 + (n === 1 ? 190 : (i * 380) / (n - 1)),
    170 - Math.max(0, Math.min(100, h.score)) * 1.35,
  ]);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");

  return (
    <div className="chart-card">
      <div className="chart-heading">
        <div>
          <span className="eyebrow">READINESS OVER TIME</span>
          <h3>{current}% current estimate</h3>
        </div>
        <span className="trend-badge">{n} milestone{n === 1 ? "" : "s"}</span>
      </div>
      {n < 2 ? (
        <div className="cf-empty">
          Complete a few activities (analyze a job, upload a resume, take an assessment) and your
          progress line will appear here.
        </div>
      ) : (
        <>
          <svg className="line-chart" viewBox="0 0 440 200" preserveAspectRatio="none" role="img"
               aria-label="Job readiness score over time">
            {[40, 80, 120, 160].map((y) => (
              <line key={y} x1="20" x2="430" y1={y} y2={y} className="grid-line" />
            ))}
            <path d={path} className="chart-line" />
            {points.map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="5" className="chart-dot" />
            ))}
          </svg>
          <div className="chart-labels">
            {history.map((h, i) => (
              <span key={i} title={`${h.label}: ${h.score}%`}>{h.label}</span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
