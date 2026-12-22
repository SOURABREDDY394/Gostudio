"use client";

import { useState } from "react";
import type { AgentAnswer, AgentInputRequest } from "@fal-ai/client";

/**
 * Renders a fal.input_request: either clarification questions (option
 * chips, single/multi select, optional free text) or an approval
 * (Approve / Reject). This card is load-bearing: video generations pause
 * for cost approval by default, so without it tasks hang.
 */
export function PendingInputCard({
  request,
  onAnswer,
}: {
  request: AgentInputRequest;
  onAnswer: (requestId: string, answer: AgentAnswer) => void;
}) {
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [text, setText] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<string | undefined>();
  const answer = (label: string, ans: AgentAnswer) => {
    setSent(label);
    onAnswer(request.id, ans);
  };
  if (sent) {
    return (
      <div className="pending-input">
        <p role="status">{sent}</p>
      </div>
    );
  }

  if (request.kind === "approval") {
    return (
      <div className="pending-input">
        <p>{request.prompt}</p>
        <div>
          <button
            type="button"
            onClick={() => answer("Approved — the agent is carrying on below.", { kind: "approval", decision: "approve" })}
          >
            Approve
          </button>
          <button
            type="button"
            onClick={() => answer("Rejected — tell the agent below what to change instead.", { kind: "approval", decision: "reject" })}
          >
            Reject
          </button>
        </div>
      </div>
    );
  }

  const toggle = (questionId: string, optionId: string, multiple: boolean) => {
    setSelected((prev) => {
      const current = prev[questionId] ?? [];
      if (!multiple) return { ...prev, [questionId]: [optionId] };
      return {
        ...prev,
        [questionId]: current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId],
      };
    });
  };

  const submit = () => {
    answer("Sent — the agent is carrying on below.", {
      kind: "answers",
      answers: request.questions.map((q) => ({
        question_id: q.id,
        selected_option_ids: selected[q.id] ?? [],
        text: q.allow_text ? text[q.id] || undefined : undefined,
      })),
    });
  };

  return (
    <div className="pending-input">
      <p>{request.prompt}</p>
      {request.questions.map((q) => (
        <fieldset key={q.id}>
          <legend>{q.text}</legend>
          {q.options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={(selected[q.id] ?? []).includes(opt.id)}
              onClick={() => toggle(q.id, opt.id, q.multiple)}
            >
              {opt.label}
            </button>
          ))}
          {q.allow_text ? (
            <input
              value={text[q.id] ?? ""}
              onChange={(e) => setText((p) => ({ ...p, [q.id]: e.target.value }))}
              placeholder="Or type your answer"
            />
          ) : null}
        </fieldset>
      ))}
      <button type="button" onClick={submit}>
        Continue
      </button>
    </div>
  );
}
