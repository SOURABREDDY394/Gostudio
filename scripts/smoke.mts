/**
 * Day-0 smoke test: verifies the AGENT-preset key and the pinned SDK.
 * Run: FAL_KEY=... npx tsx scripts/smoke.mts
 * Costs one cheap image generation.
 */
import { createFalClient } from "@fal-ai/client";

if (!process.env.FAL_KEY) {
  console.error(
    "FAL_KEY is not set. Create an AGENT-preset key in the fal dashboard, " +
      "put it in .env.local as FAL_KEY=..., then run: " +
      "set -a; source .env.local; set +a; npx tsx scripts/smoke.mts",
  );
  process.exit(1);
}

const fal = createFalClient({ credentials: process.env.FAL_KEY });

const res = await fal.agent.run({
  input: "Generate one photorealistic image of a red panda wearing sunglasses. Use a fast, cheap model.",
});

console.log("status:", res.status);
console.log("phase:", res.fal.phase);
console.log("conversation:", res.fal.conversation_id);
console.log("text:", res.output_text.slice(0, 200));
console.log("artifacts:", JSON.stringify(res.artifacts, null, 2).slice(0, 1000));
console.log("pending inputs:", res.pending_inputs.length);
if (res.error) console.log("error:", res.error);
