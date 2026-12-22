import { NextRequest, NextResponse } from "next/server";
import { agent } from "@/lib/fal";
import { BALANCE_ERROR_MESSAGE, checkTurn, clientIp, isBalanceError } from "@/lib/guard";

export const runtime = "nodejs";

/**
 * POST /api/plans/run
 * Body: { planId, conversationId, revision }
 *
 * Runs a plan block the agent proposed for a multi-step task.
 * `revision` is the plan block's revision the user saw; fal checks it
 * against the stored plan (expected_revision) so a stale card cannot
 * run an outdated plan — a mismatch fails instead of executing.
 *
 * Running a plan creates a NEW agent response that executes the steps,
 * so we return its responseId and the client polls it exactly like a
 * normal chat turn (GET /api/responses/[id]).
 */
export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    planId?: string;
    conversationId?: string;
    revision?: number;
  };

  if (!body.planId || !body.conversationId || body.revision === undefined) {
    return NextResponse.json(
      { error: "planId, conversationId and revision are required" },
      { status: 400 },
    );
  }

  // Running a plan spends credits like a chat turn, so it shares the
  // same cost brake (see lib/guard).
  const guard = checkTurn(clientIp(req));
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const created = await agent.plans.run(
      body.planId,
      { conversation: body.conversationId, expected_revision: body.revision },
      // One key per click: a retried POST recovers the same run
      // instead of executing (and billing) the plan twice.
      { idempotencyKey: crypto.randomUUID() },
    );
    return NextResponse.json({
      responseId: created.id,
      conversationId: created.fal.conversation_id,
    });
  } catch (err) {
    if (isBalanceError(err)) {
      return NextResponse.json({ error: BALANCE_ERROR_MESSAGE }, { status: 402 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run plan" },
      { status: 502 },
    );
  }
}
