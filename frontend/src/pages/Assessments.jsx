import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../services/api";
import useApi from "../hooks/useApi";
import Loading from "../components/Loading";
import Notice from "../components/Notice";

/** /dashboard/assessments/:id → review of a finished attempt */
function Review({ id }) {
  const navigate = useNavigate();
  const load = useCallback(() => api.assessmentReview(id), [id]);
  const { data, loading, error } = useApi(load);

  if (loading) return <div className="page"><Loading /></div>;
  if (error) {
    return (
      <div className="page">
        <Notice tone="error">{error}</Notice>
        <Link className="btn btn-outline" to="/dashboard/assessments">Back to assessment</Link>
      </div>
    );
  }
  return (
    <div className="page">
      <div className="result-centered">
        <div className="result-icon">✓</div>
        <span className="eyebrow">ASSESSMENT COMPLETE</span>
        <h1>{data.score}%</h1>
        <h2>{data.correct >= 6 ? "Strong work!" : "Keep practising."}</h2>
        <p>You answered {data.correct} of {data.total} questions correctly. Your result has been saved to your account.</p>
        <div className="result-metrics">
          <div><strong>{data.correct}/{data.total}</strong><span>Correct answers</span></div>
          <div><strong>{data.total - data.correct}</strong><span>To review</span></div>
          <div><strong>Saved</strong><span>In your history</span></div>
        </div>
        <div className="cf-actions" style={{ justifyContent: "center" }}>
          <button className="btn btn-outline" onClick={() => navigate("/dashboard/assessments")}>Retake</button>
          <Link className="btn btn-primary" to="/dashboard/progress">View progress →</Link>
        </div>
      </div>

      <section className="panel">
        <span className="eyebrow">ANSWER REVIEW</span>
        <h2>What you got right and wrong</h2>
        {data.review.map((q, i) => (
          <div className="cf-review" key={i}>
            <strong>{i + 1}. {q.prompt}</strong>
            {q.options.map((o, n) => {
              const cls = n === q.correct ? "right" : n === q.yours ? "wrong" : "";
              const tag = n === q.correct ? " ✓ correct" : n === q.yours ? " ✗ your answer" : "";
              return <span key={n} className={`opt ${cls}`}>{String.fromCharCode(65 + n)}. {o}{tag}</span>;
            })}
            <small>{q.explanation}</small>
          </div>
        ))}
      </section>
    </div>
  );
}

function Quiz() {
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.assessmentQuestions().then(setQuiz).catch((e) => setError(e.message));
  }, []);

  if (error && !quiz) return <div className="page"><Notice tone="error">{error}</Notice></div>;
  if (!quiz) return <div className="page"><Loading /></div>;

  const qs = quiz.questions;
  const q = qs[i];
  const answered = Object.keys(answers).length;

  async function finish() {
    setBusy(true);
    setError("");
    try {
      const { id } = await api.submitAssessment(qs.map((_, n) => answers[n]));
      navigate(`/dashboard/assessments/${id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">ASSESSMENTS</span>
          <h1>{quiz.title}</h1>
          <p>Eight questions tailored to your {quiz.role} role. Answers are graded on the server.</p>
        </div>
      </div>
      <div className="assessment-layout">
        <section className="assessment-card">
          <div className="question-top">
            <span>Question {i + 1} of {qs.length}</span>
            <div className="question-progress"><i style={{ width: `${((i + 1) / qs.length) * 100}%` }} /></div>
          </div>
          <h2>{q.prompt}</h2>
          <div className="options">
            {q.options.map((o, n) => (
              <button key={o} className={`option ${answers[i] === n ? "selected" : ""}`}
                      onClick={() => setAnswers({ ...answers, [i]: n })}>
                <span>{String.fromCharCode(65 + n)}</span>{o}
              </button>
            ))}
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="assessment-actions">
            <button className="btn btn-outline" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
            {i < qs.length - 1 ? (
              <button className="btn btn-primary" disabled={answers[i] === undefined} onClick={() => setI(i + 1)}>Next</button>
            ) : (
              <button className="btn btn-primary" disabled={answered !== qs.length || busy} onClick={finish}>
                {busy ? "Submitting…" : "Submit assessment"}
              </button>
            )}
          </div>
        </section>
        <aside className="assessment-side">
          <span className="eyebrow">ASSESSMENT INFO</span>
          <h3>{quiz.title}</h3>
          <div><span>Questions</span><strong>{qs.length}</strong></div>
          <div><span>Answered</span><strong>{answered}</strong></div>
          <div><span>Difficulty</span><strong>{quiz.difficulty}</strong></div>
        </aside>
      </div>
    </div>
  );
}

export default function Assessments() {
  const { id } = useParams();
  return id ? <Review id={id} /> : <Quiz />;
}
