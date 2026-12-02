import { Link } from "react-router-dom";

export default function NotFound() {
  return <div className="not-found"><div className="not-found-mark">404</div><span className="eyebrow">PAGE NOT FOUND</span><h1>Looks like this path needs a little forging.</h1><p>The page you're looking for doesn't exist or has moved.</p><Link className="btn btn-primary" to="/">Back to Cypher</Link></div>;
}
