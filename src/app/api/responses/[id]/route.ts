import { NextRequest, NextResponse } from "next/server";
import { agent } from "@/lib/fal";
import type { AgentAnswer } from "@fal-ai/client";

export const runtime = "nodejs";

/**
 * GET /api/responses/[id] — latest snapshot for polling.
 * The client replaces its stored snapshot with this response.
 * Note: derived getters (output_text, artifacts, pending_inputs) are
 * computed by the SDK and omitted by JSON.stringify, so we read them
 * explicitly into a plain presentation object.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const snap = await agent.responses.retrieve(id);
    return NextResponse.json({
      id: snap.id,
      status: snap.status,
      output: snap.output,
      output_text: snap.output_text,
      artifacts: snap.artifacts,
      final_artifacts: snap.final_artifacts,
      pending_inputs: snap.pending_inputs,
      error: snap.error,
      fal: snap.fal,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to read task" },
      { status: 502 },
    );
  }
}

/**
 * POST /api/responses/[id]
 * Body: { action: "answer", inputRequestId, answer } | { action: "cancel" }
 * Answers continue the same response id; the client resumes polling.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = (await req.json()) as
    | { action: "answer"; inputRequestId: string; answer: AgentAnswer }
    | { action: "cancel" };

  try {
    if (body.action === "cancel") {
      await agent.responses.cancel(id);
      return NextResponse.json({ ok: true });
    }
    await agent.responses.answer(
      id,
      { input_request_id: body.inputRequestId, answer: body.answer },
      { idempotencyKey: crypto.randomUUID() },
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 502 },
    );
  }
}
