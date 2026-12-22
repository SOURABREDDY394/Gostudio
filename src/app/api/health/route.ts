import { NextResponse } from "next/server";
import { isFalConfigured } from "@/lib/fal";

export const runtime = "nodejs";

/**
 * GET /api/health
 * Deploy sanity check: confirms the server is up and whether a fal key
 * is configured, without ever exposing the key itself. After deploying,
 * open this URL first — if falKeyConfigured is false, the FAL_KEY
 * environment variable is missing on the host.
 */
export async function GET() {
  return NextResponse.json({
    ok: true,
    falKeyConfigured: isFalConfigured,
    demoGateEnabled: Boolean(process.env.DEMO_PASSCODE?.trim()),
    sdk: "@fal-ai/client@1.11.0-alpha.4",
  });
}
