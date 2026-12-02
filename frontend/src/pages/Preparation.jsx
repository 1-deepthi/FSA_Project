
import { useState } from "react";
import { api } from "../services/api";
import useApi from "../hooks/useApi";
import Loading from "../components/Loading";
import Notice from "../components/Notice";

export default function Preparation() {
  const { data: plan, loading, error, setData } = useApi(api.plan);
  const [pending, setPending] = useState(null);
  const [actionError, setActionError] = useState("");

  if (loading) return <div className="page"><Loading /></div>;
  if (error) return <div className="page"><Notice tone="error">{error}</Notice></div>;

  async function toggle(task) {
    setPending(task.index);
    setActionError("");

    try {
      setData(await api.setTask(task.index, !task.done));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="page preparation-page">
      <div className="page-header preparation-header">
        <div>
          <span className="eyebrow">YOUR LEARNING JOURNEY</span>
          <h1>14-Day Preparation Plan</h1>
          <p>
            Build the skills and confidence needed for your{" "}
            <strong>{plan.role || "target"}</strong> role.
          </p>
        </div>

        <div className="preparation-score">
          <strong>{plan.percent}%</strong>
          <span>Overall progress</span>
        </div>
      </div>

      <section className="panel preparation-progress">
        <div className="preparation-progress-heading">
          <div>
            <span className="eyebrow">YOUR PROGRESS</span>
            <h2>{plan.completed} of {plan.total} milestones completed</h2>
          </div>
          <strong>{plan.percent}%</strong>
        </div>

        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${plan.percent}%` }}
          />
        </div>
      </section>

      <section className="panel preparation-roadmap">
        <div className="roadmap-heading">
          <div>
            <span className="eyebrow">STEP-BY-STEP ROADMAP</span>
            <h2>Your learning milestones</h2>
            <p>Complete each milestone at your own pace.</p>
          </div>
          <span className="roadmap-count">
            {plan.total} milestones
          </span>
        </div>

        {actionError && <Notice tone="error">{actionError}</Notice>}

        <div className="preparation-task-list">
          {plan.tasks.map((task, index) => (
            <label
              className={`preparation-task ${task.done ? "completed" : ""}`}
              key={task.index}
            >
              <div className="preparation-task-number">
                {String(index + 1).padStart(2, "0")}
              </div>

              <input
                type="checkbox"
                checked={task.done}
                disabled={pending === task.index}
                onChange={() => toggle(task)}
              />

              <div className="preparation-task-content">
                <span className="preparation-task-date">{task.when}</span>
                <strong>{task.title}</strong>
                <p>{task.description}</p>
              </div>

              <span className={`preparation-task-status ${task.done ? "is-complete" : ""}`}>
                {pending === task.index
                  ? "Updating..."
                  : task.done
                    ? "Completed"
                    : "To do"}
              </span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
