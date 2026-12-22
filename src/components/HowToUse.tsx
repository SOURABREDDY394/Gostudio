"use client";

import { useState } from "react";

const STEPS = [
  ["Describe the goal", "Write it the way you would brief a designer: subject, mood, format. Attach a reference image if you have one."],
  ["Read the plan", "For bigger jobs the agent shows its plan first — the steps, in order, before anything is made."],
  ["Approve or adjust", "Approve the plan to run it, or reject it and say what to change. Nothing runs without your say-so."],
  ["Refine, animate, download", "Ask for changes in the same chat, turn a still into a short film, then download the result."],
] as const;

/**
 * "How to use this" — plain steps plus a worked example the visitor can
 * actually click through. The example is clearly labelled and uses the
 * same visual language as a real thread (plan card, activity, result
 * plate), so what they practise here is what a live run looks like.
 */
export function HowToUse({ onTryExample }: { onTryExample: (goal: string) => void }) {
  const [step, setStep] = useState(0);
  const [decision, setDecision] = useState<"none" | "approved" | "rejected">("none");
  const [note, setNote] = useState<string | undefined>();
  const goal = "Product photo of a sneaker on a wet street, early morning light";

  return (
    <section className="howto" id="how-to-use" aria-label="How to use this">
      <div className="howto-head">
        <h3>How to use this</h3>
        <p>Four steps. The example on the right is live — press its buttons.</p>
      </div>
      <ol className="howto-steps">
        {STEPS.map(([title, body], i) => (
          <li key={title}>
            <button
              type="button"
              className={i === step ? "active" : ""}
              aria-pressed={i === step}
              onClick={() => setStep(i)}
            >
              <span className="no">{String(i + 1).padStart(2, "0")}</span>
              <span>
                <span className="what">{title}</span>
                {i === step ? <span className="how">{body}</span> : null}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="howto-example" aria-label="Worked example">
        <p className="example-tag">Example — try the buttons</p>
        <div className="user-bubble">
          <span className="who">You</span>
          <p>{goal}</p>
        </div>

        <div className="plan-card">
          <h4>Morning street product shot</h4>
          <p className="plan-meta">3 steps · approval asked before the film step</p>
          <ol>
            <li>Compose the still — sneaker, wet pavement, first light</li>
            <li>Grade it warm, keep the reflections honest</li>
            <li>Optional: a five-second slow push-in <em>· needs approval</em></li>
          </ol>
          {decision === "none" ? (
            <div className="howto-actions">
              <button type="button" className="primary" onClick={() => { setDecision("approved"); setNote(undefined); }}>
                Approve plan
              </button>
              <button type="button" onClick={() => { setDecision("rejected"); setNote("Plan rejected. In a real chat you would now type what to change — warmer light, closer crop — and the agent replans."); }}>
                Reject
              </button>
            </div>
          ) : decision === "approved" ? (
            <>
              <div className="activity">
                <ul>
                  <li><span className="activity-dot">✓</span> Picked an image model for product work</li>
                  <li><span className="activity-dot">✓</span> Wrote the prompt from your brief</li>
                  <li><span className="activity-dot">✓</span> Made the still, graded it warm</li>
                </ul>
              </div>
              <figure className="artifact example-plate">
                <div className="plate-art" role="img" aria-label="Example result plate: a sneaker on a wet street at dawn, shown as a warm colour study" />
                <figcaption>
                  <button type="button" onClick={() => setNote("Refine attaches this result below — then you describe the change, like “closer crop, less shine”.")}>Refine</button>
                  <button type="button" onClick={() => setNote("Animate turns this still into a short film. It asks for your approval first, in this same thread.")}>Animate</button>
                  <button type="button" onClick={() => setNote("Download saves the full-size file. Links expire, so downloading is how you keep a result.")}>Download</button>
                  <span className="artifact-kind">image · example</span>
                </figcaption>
              </figure>
              <button type="button" onClick={() => { setDecision("none"); setNote(undefined); }}>
                Run the example again
              </button>
            </>
          ) : (
            <button type="button" onClick={() => { setDecision("none"); setNote(undefined); }}>
              See the plan again
            </button>
          )}
          {note ? <p className="howto-note" role="status">{note}</p> : null}
        </div>

        <button type="button" className="primary" onClick={() => onTryExample(goal)}>
          Put this goal in the composer
        </button>
      </div>
    </section>
  );
}
