import { NextRequest, NextResponse } from "next/server";
import { agent } from "@/lib/fal";

export const runtime = "nodejs";

/** GET /api/conversations — sidebar list (most recent first). */
export async function GET() {
  try {
    const page = await agent.conversations.list({ limit: 30 });
    return NextResponse.json({ conversations: page.data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list conversations" },
      { status: 502 },
    );
  }
}

/**
 * GET /api/conversations?items=<conversationId> — rebuild a thread.
 * Returns ordered items (inputs, answers, outputs) plus the billed
 * generation cost summary for the conversation.
 * TODO(day2): split into /api/conversations/[id] if this grows.
 */
export async function POST(req: NextRequest) {
  const { conversationId } = (await req.json()) as { conversationId: string };
  try {
    const [items, summary] = await Promise.all([
      agent.conversations.items.list(conversationId, { limit: 100 }),
      agent.conversations.generationSummary(conversationId),
    ]);
    return NextResponse.json({ items: items.data, summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load conversation" },
      { status: 502 },
    );
  }
}
