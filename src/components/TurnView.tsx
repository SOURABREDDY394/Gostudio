"use client";

import { useState } from "react";
import type { AgentAnswer, AgentArtifact, AgentPlanBlock } from "@fal-ai/client";
import type { Turn } from "@/lib/types";
import { isWorking } from "@/lib/snapshot";
import { ActivityTimeline } from "./ActivityTimeline";
import { ArtifactCard } from "./ArtifactCard";
import { PendingInputCard } from "./PendingInputCard";
import { PlanCard } from "./PlanCard";

/**
 * Renders one turn from its latest snapshot. Output items render in
 * order: assistant text, plan blocks, operations (in-progress cells),
 * artifacts (media), and pending inputs. Unknown block kinds fall back
 * to their fallback_text — alpha SDKs add kinds without notice.
 */
export function TurnView({
  turn,
  onAnswer,
  onCancel,
  onRefine,
  onAnimate,
  onRunPlan,
  onRetry,
  onEditGoal,
}: {
  turn: Turn;
  onAnswer: (responseId: string, requestId: string, answer: AgentAnswer) => void;
  onCancel: (responseId: string) => void;
  onRefine: (artifact: AgentArtifact) => void;
  onAnimate: (artifact: AgentArtifact) => void;
  onRunPlan: (plan: AgentPlanBlock) => void;
  onRetry: (turn: Turn) => void;
  onEditGoal: (text: string) => void;
}) {
  const snap = turn.snapshot;
  const [cancelling, setCancelling] = useState(false);
  return (
    <section className="turn">
      <div className="user-bubble">
        <span className="who">You</span>
        {turn.imageUrls.map((url) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={url} src={url} alt="Reference" className="thumb" />
        ))}
        <p>{turn.userText}</p>
        {turn.attachmentNames?.length ? (
          <p className="turn-attachments">Attached: {turn.attachmentNames.join(", ")}</p>
        ) : null}
      </div>

      {!snap && !turn.localError ? <p className="status">Sending…</p> : null}
      {turn.notice ? (
        <div className="paused-card" role="status">
          <span className="who">Agent</span>
          <p>{turn.notice}</p>
          <p className="paused-hint">
            Your goal stays here in the thread. Edit it, try again in a
            little while, or read “How to use this” above to see the full flow.
          </p>
          <div className="howto-actions">
            <button type="button" onClick={() => onRetry(turn)}>Try again</button>
            <button type="button" onClick={() => onEditGoal(turn.userText)}>Edit this goal</button>
            <a href="#how-to-use">How to use this</a>
          </div>
        </div>
      ) : null}
      {turn.localError ? (
        <p className="status error">
          {turn.localError} <button onClick={() => onRetry(turn)}>Retry</button>
        </p>
      ) : null}

      {snap ? (
        <div className="agent-turn">
          <span className="who">Agent</span>
          <ActivityTimeline snapshot={snap} />
          {snap.output.map((item) => {
            switch (item.type) {
              case "message":
                return (
                  <div key={item.id}>
                    {item.content.map((part, i) =>
                      part.type === "output_text" ? (
                        <p key={i}>{part.text}</p>
                      ) : part.kind === "plan" ? (
                        <PlanCard key={part.id} plan={part as AgentPlanBlock} onRun={onRunPlan} />
                      ) : (
                        <p key={part.id}>{part.fallback_text}</p>
                      ),
                    )}
                  </div>
                );
              case "fal.operation":
                return item.status === "completed" ? null : (
                  <div key={item.id} className="operation">
                    <span className="spinner" aria-hidden="true" />
                    <span>
                      {item.name} — {item.status}
                      {item.progress?.message ? `: ${item.progress.message}` : ""}
                      {item.error ? ` (${item.error.message})` : ""}
                    </span>
                  </div>
                );
              case "fal.artifact":
                return (
                  <ArtifactCard
                    key={item.id}
                    artifact={item}
                    onRefine={onRefine}
                    onAnimate={onAnimate}
                  />
                );
              case "fal.input_request":
                return item.status === "pending" ? (
                  <PendingInputCard
                    key={item.id}
                    request={item}
                    onAnswer={(reqId, answer) => onAnswer(snap.id, reqId, answer)}
                  />
                ) : null;
              default:
                return null;
            }
          })}
          {snap.error ? <p className="status error">{snap.error.message}</p> : null}
          {isWorking(snap) ? (
            <button
              type="button"
              disabled={cancelling}
              onClick={() => { setCancelling(true); onCancel(snap.id); }}
            >
              {cancelling ? "Cancelling…" : "Cancel"}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
