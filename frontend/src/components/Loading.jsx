export default function Loading({ label = "Loading…", full = false }) {
  return (
    <div className={`cf-loading ${full ? "full" : ""}`} role="status">
      <span className="cf-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
