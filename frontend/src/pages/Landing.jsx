import React from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import cypherIcon from "../assets/cypher-icon.png";

const features = [
  ["01", "Resume & ATS Analysis", "See how well your resume matches the requirements of a target job."],
  ["02", "Skill Gap Detection", "Identify missing, weak and high-priority skills with clear next steps."],
  ["03", "Personalized Preparation", "Follow a preparation plan built around your specific job readiness gaps."],
  ["04", "Mock Interviews", "Practice technical and behavioral questions and review your performance."],
];

export default function Landing() {
  return (
    <div className="public-page">
      <Navbar />

      <section className="hero-section">
        <div className="hero-copy">
          <span className="hero-badge">YOUR CAREER, FORGED WITH PURPOSE</span>
          <h1>Know where you stand.<br /><span>Know what you're missing.</span><br />Become job-ready.</h1>
          <p>
            Cypher brings resume analysis, skill-gap discovery, personalized
            preparation and mock interviews into one structured career readiness journey.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary btn-large" to="/dashboard/analyze-job">Analyze a Job →</Link>
            <Link className="btn btn-outline btn-large" to="/register">Get Started</Link>
          </div>
          <div className="hero-proof">
            <span>✓ Role-specific</span>
            <span>✓ Progress-driven</span>
            <span>✓ Student-focused</span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="floating-card score-floating">
            <span>Job Readiness</span>
            <strong>78<span>/100</span></strong>
            <small>↑ 12% this month</small>
          </div>
          <div className="dashboard-preview">
            <div className="preview-top">
              <div className="preview-dots"><i/><i/><i/></div>
              <span>Cypher</span>
            </div>
            <div className="preview-body">
              <div className="preview-sidebar">
                <img className="preview-brand-icon" src={cypherIcon} alt="Cypher"/><span>Dashboard</span><span>Analyze</span><span>Skills</span><span>Interview</span>
              </div>
              <div className="preview-content">
                <span className="eyebrow">GOOD MORNING, DEEPTHI</span>
                <h3>Your career readiness</h3>
                <div className="preview-cards">
                  <div className="mini-score"><strong>78</strong><span>/100</span></div>
                  <div className="mini-lines"><i/><i/><i/></div>
                </div>
                <div className="preview-wide"><span>Top priority</span><strong>Tableau</strong><small>High skill gap</small></div>
              </div>
            </div>
          </div>
          <div className="floating-card skill-floating">
            <span>Top Skill Gap</span>
            <strong>Tableau</strong>
            <small>High priority</small>
          </div>
        </div>
      </section>

      <section className="section how-section" id="how-it-works">
        <div className="section-heading centered">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>One journey. Every step toward readiness.</h2>
          <p>Cypher turns a job description into a practical preparation journey.</p>
        </div>
        <div className="steps-grid">
          {["Choose your role", "Analyze & compare", "Prepare & practice", "Improve & reassess"].map((title, i) => (
            <div className="step-card" key={title}>
              <div className="step-number">0{i + 1}</div>
              <h3>{title}</h3>
              <p>{[
                "Select your target role and add the job description.",
                "Compare your resume with the role's requirements.",
                "Work through personalized resources and assessments.",
                "Practice interviews and track your improved readiness."
              ][i]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section feature-section" id="features">
        <div className="section-heading">
          <span className="eyebrow">WHAT CYPHER DOES</span>
          <h2>Everything you need to prepare with clarity.</h2>
        </div>
        <div className="feature-grid">
          {features.map(([number, title, text]) => (
            <div className="feature-card" key={number}>
              <span className="feature-number">{number}</span>
              <h3>{title}</h3>
              <p>{text}</p>
              <span className="feature-arrow">↗</span>
            </div>
          ))}
        </div>
      </section>

      <section className="cta-section" id="about">
        <div>
          <span className="eyebrow">READY TO FORGE YOUR CAREER?</span>
          <h2>Stop guessing. Start preparing.</h2>
          <p>Understand your gaps before you apply, then work on exactly what matters.</p>
        </div>
        <Link className="btn btn-white btn-large" to="/register">Start with Cypher →</Link>
      </section>

      <footer className="public-footer">
        <strong>Cypher</strong>
        <span>© 2026 Cypher. Built for job readiness.</span>
      </footer>
    </div>
  );
}
