import type { AgentPlanBlock } from "@fal-ai/client";

/**
 * Read-only view of a plan block (multi-step tasks) with a Run button.
 * Step editing (plans.update) is V2; V1 shows the plan and runs it via
 * POST /api/plans/run, which returns a new response to poll.
 */
export function PlanCard({
  plan,
  onRun,
}: {
  plan: AgentPlanBlock;
  onRun: (plan: AgentPlanBlock) => void;
}) {
  return (
    <div className="plan-card">
      <h4>{plan.data.title ?? "Plan"}</h4>
      <p className="plan-meta">
        {plan.data.steps.length} steps
        {plan.data.steps.some((s) => s.requires_approval)
          ? " · approval asked before paid steps"
          : " · runs in order, results land in this thread"}
      </p>
      <ol>
        {plan.data.steps.map((step) => (
          <li key={step.id}>
            {step.label}
            {step.requires_approval ? <em> · needs approval</em> : null}
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => onRun(plan)}>
        Run plan
      </button>
    </div>
  );
}
