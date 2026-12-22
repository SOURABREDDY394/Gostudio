import type { AgentResponseView } from "@fal-ai/client";

/**
 * The agent's visible work: tool calls and reasoning from fal.activities.
 * Rendered as a compact timeline that collapses once the turn finishes.
 * Activities are optional in the snapshot — absence is normal.
 */
export function ActivityTimeline({ snapshot }: { snapshot: AgentResponseView }) {
  const activities = snapshot.fal.activities ?? [];
  if (activities.length === 0) return null;

  const running = activities.some((a) => a.status === "running");
  return (
    <details open={running} className="activity">
      <summary>
        {running ? "Agent is working…" : `Agent steps (${activities.length})`}
      </summary>
      <ul>
        {activities.map((a) => (
          <li key={a.id} data-status={a.status}>
            <span className={`activity-dot ${a.status}`}>{a.status === "running" ? "◌" : "✓"}</span> {a.label}
            {a.duration_ms ? <em> · {(a.duration_ms / 1000).toFixed(1)}s</em> : null}
            {a.kind === "reasoning" ? <p>{a.content}</p> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}
