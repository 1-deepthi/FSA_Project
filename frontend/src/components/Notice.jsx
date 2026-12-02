export default function Notice({ children, tone = "info" }) {
  return (
    <div className={`cf-notice ${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
