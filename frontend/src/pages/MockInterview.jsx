import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import cypherIcon from "../assets/cypher-icon.png";
import { api } from "../services/api";
import Loading from "../components/Loading";
import Notice from "../components/Notice";

export default function MockInterview() {
  const [meta, setMeta] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [start, setStart] = useState(false);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordError, setRecordError] = useState("");
  const recorder = useRef(null);
  const chunks = useRef([]);

  useEffect(() => {
    api.interviewQuestions().then(setMeta).catch((e) => setLoadError(e.message));
  }, []);

  if (loadError) return <div className="page"><Notice tone="error">{loadError}</Notice></div>;
  if (!meta) return <div className="page"><Loading /></div>;

  const qs = meta.questions;
  const answeredCount = Object.values(answers).filter((x) => x?.trim()).length;

  async function record() {
    if (recording) {
      recorder.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recorder.current = mr;
      chunks.current = [];
      mr.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunks.current, { type: mr.mimeType || "audio/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `cypher-answer-${i + 1}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      setRecording(true);
      setRecordError("");
    } catch {
      setRecordError("Microphone permission was denied or recording is not supported. You can type your answer instead.");
    }
  }

  async function finish() {
    setBusy(true);
    setError("");
    try {
      setResult(await api.submitInterview(qs.map((_, n) => answers[n] || "")));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function again() {
    setStart(false);
    setResult(null);
    setI(0);
    setAnswers({});
  }

  if (!start) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <span className="eyebrow">INTERVIEW PRACTICE</span>
            <h1>Mock Interview</h1>
            <p>Practise behavioural and technical questions for your target role.</p>
          </div>
        </div>
        <div className="interview-start panel">
          <div className="interview-avatar"><img src={cypherIcon} alt="Cypher" /></div>
          <span className="eyebrow">{meta.role.toUpperCase()} · PRACTICE SESSION</span>
          <h2>Ready for your mock interview?</h2>
          <p>
            Answer {qs.length} questions in your own words. Type your responses; recording audio is optional and
            stays on your device. Feedback comes from {meta.aiEnabled ? "Gemini AI" : "simple rules that check length, structure and evidence"}.
          </p>
          <div className="interview-features">
            <span>◉ {qs.length} questions</span><span>◷ 10–15 minutes</span><span>✦ Written feedback</span>
          </div>
          <button className="btn btn-primary btn-large" onClick={() => setStart(true)}>Start Mock Interview →</button>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="page">
        <div className="result-centered">
          <div className="result-icon">✓</div>
          <span className="eyebrow">SESSION COMPLETE · {result.source === "ai" ? "AI FEEDBACK" : "RULE-BASED FEEDBACK"}</span>
          <h1>{result.score}%</h1>
          <h2>Average answer score</h2>
          <p>You answered {result.answered} of {result.total} questions. Review the tips below and improve clarity, structure and evidence.</p>
          <div className="cf-actions" style={{ justifyContent: "center" }}>
            <button className="btn btn-outline" onClick={again}>Start again</button>
            <Link className="btn btn-primary" to="/dashboard/progress">View progress</Link>
          </div>
        </div>
        <section className="panel">
          <span className="eyebrow">YOUR FEEDBACK</span>
          {result.items.map((it, n) => (
            <div className="cf-review" key={n}>
              <div className="cf-row"><strong>{it.question}</strong><span className="cf-badge">{it.score}/100</span></div>
              <ul className="cf-tips">{it.tips.map((t, k) => <li key={k}>{t}</li>)}</ul>
            </div>
          ))}
          {result.source === "rules" && (
            <small>Rule-based scores check length, structure and use of numbers. They cannot judge whether the content is correct.</small>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">MOCK INTERVIEW · {i + 1}/{qs.length}</span>
          <h1>{meta.role} Interview</h1>
        </div>
        <span className="recording-badge">{recording ? "● Recording" : "Practice mode"}</span>
      </div>
      <div className="interview-layout">
        <section className="interview-room">
          <span className="eyebrow">QUESTION {i + 1}</span>
          <h2>{qs[i]}</h2>
          <textarea rows="6" maxLength={4000} aria-label="Your answer"
                    style={{ width: "100%", maxWidth: 650, border: "1px solid #dce2ec", borderRadius: 10, padding: 14 }}
                    placeholder="Structure your answer: situation, action, result..."
                    value={answers[i] || ""} onChange={(e) => setAnswers({ ...answers, [i]: e.target.value })} />
          {recordError && <Notice tone="error">{recordError}</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="cf-actions">
            <button className={`btn ${recording ? "btn-outline" : "btn-primary"}`} onClick={record}>
              {recording ? "Stop & save recording" : "Record answer (optional)"}
            </button>
          </div>
          <p className="interview-tip">Audio is recorded in your browser and downloaded to your device. It is not uploaded.</p>
          <div className="assessment-actions">
            <button className="btn btn-outline" disabled={i === 0 || recording} onClick={() => setI(i - 1)}>Previous</button>
            {i < qs.length - 1 ? (
              <button className="btn btn-primary" disabled={recording} onClick={() => setI(i + 1)}>Next question</button>
            ) : (
              <button className="btn btn-primary" disabled={recording || busy || answeredCount === 0} onClick={finish}>
                {busy ? "Reviewing your answers…" : "Finish interview"}
              </button>
            )}
          </div>
        </section>
        <aside className="interview-side panel">
          <span className="eyebrow">SESSION CHECKLIST</span>
          {qs.map((_, n) => (
            <div key={n}><span>Question {n + 1}</span><strong>{answers[n]?.trim() ? "Answered" : "Pending"}</strong></div>
          ))}
        </aside>
      </div>
    </div>
  );
}
