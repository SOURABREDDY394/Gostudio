import type { NextRequest } from "next/server";

/**
 * Cost guardrails for the public demo.
 *
 * The deployed app spends the owner's prepaid fal credits, so a public
 * link needs brakes. Three layers, cheapest first:
 *
 * 1. Per-IP rate limit (this file): at most MAX_TURNS_PER_IP agent turns
 *    per IP in a rolling 10-minute window. Stops one visitor (or a bot)
 *    from hammering the Generate button.
 * 2. Daily turn cap (this file): at most DEMO_DAILY_TURN_CAP turns per
 *    day across all visitors (default 60). When it trips, the API
 *    returns a friendly 429 instead of spending more.
 * 3. fal's own Spending Controls + the prepaid balance (dashboard):
 *    the hard backstop. Credits are prepaid, so the most this demo can
 *    ever spend is the amount topped up — fal rejects requests once
 *    the balance falls below its lock threshold.
 *
 * Honest limitation: layers 1–2 keep counters in memory, and a
 * serverless platform may run several instances, so the effective cap
 * is "per instance", not a perfect global count. That is fine for a
 * demo brake; layer 3 is the guarantee. (V2 would move the counters
 * to Supabase/Upstash for an exact global cap.)
 */

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_TURNS_PER_IP = 12;
const DAILY_TURN_CAP = Number(process.env.DEMO_DAILY_TURN_CAP ?? 60);

// ip -> timestamps of recent turns (pruned to the window on each check)
const turnsByIp = new Map<string, number[]>();

// Global daily counter. The day key is the UTC date; for a demo brake
// the exact midnight boundary does not matter.
let dailyCount = 0;
let dailyKey = "";

export function clientIp(req: NextRequest): string {
  // Behind Vercel's proxy the real client IP is the first entry of
  // x-forwarded-for. Locally there is no proxy, so fall back to a
  // single shared bucket.
  const forwarded = req.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

type GuardResult = { ok: true } | { ok: false; status: number; error: string };

/**
 * Check (and record) one agent turn for this IP. Call this before
 * creating a fal response or running a plan — both spend credits.
 */
export function checkTurn(ip: string): GuardResult {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== dailyKey) {
    dailyKey = today;
    dailyCount = 0;
  }
  if (dailyCount >= DAILY_TURN_CAP) {
    return {
      ok: false,
      status: 429,
      error:
        "The live demo has reached today's generation budget. The demo video shows the full flow — or try again tomorrow.",
    };
  }

  const recent = (turnsByIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_TURNS_PER_IP) {
    return {
      ok: false,
      status: 429,
      error: "Too many generations in a short window — give it a few minutes and try again.",
    };
  }

  recent.push(now);
  turnsByIp.set(ip, recent);
  dailyCount += 1;
  return { ok: true };
}

/**
 * True when a fal error means "the prepaid balance is exhausted"
 * (HTTP 402, or a balance/credit message). The routes turn this into
 * a clear message instead of a raw 502, so an evaluator who arrives
 * after the credits run out understands what happened.
 */
export function isBalanceError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 402) return true;
  const message = err instanceof Error ? err.message : "";
  return /insufficient|balance|out of credits|lock threshold|payment required/i.test(message);
}

export const BALANCE_ERROR_MESSAGE =
  "The demo's fal credits are used up for now, so new generations are paused. The demo video shows the full flow end to end.";
