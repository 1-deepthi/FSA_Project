import { Link } from "react-router-dom";
import cypherLogo from "../assets/cypher-logo.png";

export default function Brand({ to = "/", className = "brand", imageClassName = "brand-image" }) {
  return (
    <Link className={className} to={to} aria-label="Cypher home">
      <img className={imageClassName} src={cypherLogo} alt="Cypher — Analyze • Improve • Get Hired" />
    </Link>
  );
}
