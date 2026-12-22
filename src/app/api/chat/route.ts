import { NextRequest, NextResponse } from "next/server";
import { agent, FAL_NOT_CONFIGURED_MESSAGE, isFalConfigured } from "@/lib/fal";
import { BALANCE_ERROR_MESSAGE, checkTurn, clientIp, isBalanceError } from "@/lib/guard";
import type { AgentInputContent, AgentRequest } from "@fal-ai/client";

export const runtime = "nodejs";

/**
 * POST /api/chat
 * Body: { text, conversationId?, imageUrls?, artifactId?, settings? }
 *
 * Creates a new agent response and returns its id immediately.
 * The client then polls GET /api/responses/[id]. This keeps every
 * serverless invocation short even though generations take minutes.
 *
 * Follow-ups pass conversationId. Refinements pass artifactId, which is
 * sent as a fal.input_artifact part so the agent reuses the media
 * without a re-upload.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    text: string;
    conversationId?: string;
    imageUrls?: string[];
    artifactId?: string;
    settings?: { aspectRatio?: string; duration?: number };
  };

  if (!body.text?.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  // Fail clearly (not with a raw SDK 502) when the deploy has no key yet.
  if (!isFalConfigured) {
    return NextResponse.json({ error: FAL_NOT_CONFIGURED_MESSAGE }, { status: 503 });
  }

  // Cost brake: every turn spends prepaid fal credits (see lib/guard).
  const guard = checkTurn(clientIp(req));
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const content: AgentInputContent[] = [{ type: "input_text", text: body.text }];
  for (const url of body.imageUrls ?? []) {
    content.push({ type: "input_image", image_url: url });
  }
  if (body.artifactId) {
    content.push({ type: "fal.input_artifact", artifact_id: body.artifactId });
  }

  // Only send generation settings when the user actually picked some.
  // Sending empty preferences is pointless, and settings are feature-gated
  // on some accounts, so an unnecessary override can fail the whole task.
  const hasSettings =
    body.settings?.aspectRatio !== undefined || body.settings?.duration !== undefined;
  const request: AgentRequest = {
    input: [{ role: "user" as const, content }],
    conversation: body.conversationId,
    ...(hasSettings
      ? {
          fal: {
            generation_settings_overrides: {
              preferences: {
                aspect_ratio: body.settings?.aspectRatio as never,
                duration: body.settings?.duration,
              },
            },
          },
        }
      : {}),
  };

  // One key per user action: a retried POST recovers the same task
  // instead of creating (and billing) a duplicate.
  const idempotencyKey = crypto.randomUUID();

  try {
    const created = await agent.responses.create(request, { idempotencyKey });
    return NextResponse.json({
      responseId: created.id,
      conversationId: created.fal.conversation_id,
    });
  } catch (err) {
    // Generation settings are feature-gated on some accounts (403).
    // If that is what failed, retry once without the overrides so the
    // prompt-only flow still works — the user loses aspect/duration
    // control for this turn, not the whole task. A fresh idempotency
    // key is used because this is a different request body.
    const status = (err as { status?: number })?.status;
    const message = err instanceof Error ? err.message : "";
    // Prepaid balance exhausted: say so plainly instead of a raw 502.
    if (isBalanceError(err)) {
      return NextResponse.json({ error: BALANCE_ERROR_MESSAGE }, { status: 402 });
    }
    if (hasSettings && (status === 403 || message.includes("403"))) {
      try {
        const created = await agent.responses.create(
          { input: request.input, conversation: request.conversation },
          { idempotencyKey: crypto.randomUUID() },
        );
        return NextResponse.json({
          responseId: created.id,
          conversationId: created.fal.conversation_id,
          settingsIgnored: true,
        });
      } catch (retryErr) {
        return NextResponse.json(
          { error: retryErr instanceof Error ? retryErr.message : "Failed to create task" },
          { status: 502 },
        );
      }
    }
    return NextResponse.json(
      { error: message || "Failed to create task" },
      { status: 502 },
    );
  }
}
