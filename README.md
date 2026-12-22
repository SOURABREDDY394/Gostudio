# Creative Agent — GoStudio.ai assignment

An AI creative agent chat app built on the **fal Agent SDK**: describe a goal, watch the agent plan and work, and get images/videos inline in the thread — then refine, animate, or download them.

> Status: V1 feature-complete in code (chat loop, activity timeline, plan card,
> approvals, upload/refine/animate, assets strip, history strip, refresh-resume, cost guardrails). UI type from the Forma Neon template (Comfortaa + Barlow).
> Live generation is verified with the Day-0 smoke test once an AGENT-preset key
> is configured. See `../plan.md` for the full build plan, scope, and milestones.

## How it works

```
Browser ──POST /api/chat──▶ Next.js route ──agent.responses.create()──▶ fal Agent
Browser ──GET /api/responses/:id (poll ~1.8s)──▶ agent.responses.retrieve()
        ◀── snapshot (replace UI state: text, activity, operations, artifacts, pending inputs)
```

- The fal API key lives only on the server (`FAL_KEY`); the browser talks to route handlers.
- Polling (not SSE) keeps every serverless call short while generations run for minutes server-side at fal. Snapshots are complete state, so the client replaces rather than appends.
- Follow-ups reuse the fal `conversationId`; refinements reference prior artifacts with `fal.input_artifact`; uploads go through fal storage.
- Clarification/approval cards are first-class: video generations pause for cost approval by default.

## SDK version pin (important)

This project pins **`@fal-ai/client@1.11.0-alpha.4`** exactly. The Agent SDK (`createFalClient().agent`) exists in alpha.4 — verified against npm tarballs on 2026-12-19 — and is absent from alpha.5, alpha.6, and stable 1.11.0. All SDK access is wrapped in `src/lib/fal.ts`.

## Run locally

1. Create a fal API key with the **AGENT** permission preset (fal dashboard) and add credits.
2. `cp .env.example .env.local` and set `FAL_KEY`.
3. `npm install && npm run dev` (Node 22.22+).

## Deploy

Vercel: import the repo, set `FAL_KEY` (and `DEMO_PASSCODE` to gate the public demo), Node 22 runtime. Set a spending cap in the fal dashboard — the demo spends real credits. After deploying, open `/api/health` on the live URL: it reports whether the key is configured (never the key itself), so a missing environment variable is a 10-second diagnosis instead of a failed generation.

## Cost safety (the demo spends real credits)

fal bills **model runs only** (agent reasoning, sandbox and search are free), drawn from a **prepaid** balance — new fal accounts start at $0, with a $1 minimum top-up. Because billing is prepaid, the most a public demo can ever spend is the amount topped up; fal rejects requests once the balance falls below its lock threshold. On top of that hard cap, this app adds two brakes (`src/lib/guard.ts`): a per-IP rate limit (12 turns / 10 min) and a daily turn cap (`DEMO_DAILY_TURN_CAP`, default 60) that pauses new generations with a friendly message instead of spending. Video runs still pause for the visitor's approval (fal's default), and an exhausted balance returns a clear "credits used up" message rather than a raw error. In production the counters would move to a shared store (Supabase/Upstash) for an exact global cap; for a demo, the prepaid balance is the guarantee.

## Features (V1)

- [x] Goal → live agent activity → inline image/video results
- [x] Follow-up turns with conversation context
- [x] Clarification + approval cards, cancel, retry
- [x] Reference image upload, Refine / Animate artifact actions
- [x] Refresh resume (thread rebuilds from fal conversation items)
- [x] Plan card, aspect/duration settings, assets strip, starter prompts
- [x] Conversation history strip (list/switch/remove, localStorage) + refresh resume

## Roadmap (V2)

SSE streaming · editable plan steps · model picker · Supabase auth/library · final-artifact export pack · conversation forking · skill presets · pre-run cost estimates.

## Write-up

**User problems I focused on**

1. Creative tools make people learn models, prompts and settings before they
   can make anything. A goal in plain words should be enough to start.
2. Long generations feel broken when nothing moves. People need to see the
   agent working — plan, model choices, progress — not a spinner.
3. Spending is scary when it is invisible. Approvals before expensive runs and
   a visible plan turn "will this cost me?" into a choice, not a surprise.
4. A result is rarely final. Refining in-thread ("warmer", "9:16", "animate
   this") keeps the creative loop in one place instead of restarting.

**Features chosen, and why**

- Goal composer with reference-image attach and starter prompts — first-run
  guidance for people who do not know what to ask.
- Live activity timeline + plan card — the trust layer: see the work, approve
  the spend, then watch results land.
- Clarification/approval cards as first-class UI — video pauses for cost
  approval by default; without this the app hangs.
- Refine / Animate / Download on every result, plus an assets strip — the
  thread is the project, not a chat log.
- Refresh-resume from fal conversations — a closed tab never loses a generation.
- Cost guardrails (prepaid cap, per-IP rate limit, daily turn cap) — a public
  demo must be safe to leave running.

**One decision I would defend**

Polling snapshots instead of a held-open stream. Each fal update is complete
state, so the client replaces rather than appends — every server call stays
short, generations can run for minutes, and a refresh mid-video simply
resumes. It is boring in the best way, and it never loses a turn.

**What I would improve with more time (V2)**

Editable plan steps · model picker with pre-run cost estimates · SSE transport
· Supabase auth + personal library · final-asset export pack · conversation
forking · one-tap skill presets ("Product Ad", "Logo Pack").

**Honest limitations**

Artifact URLs from fal expire, so downloads matter; the demo re-hosts nothing
yet. Rate-limit counters are in-memory (exact global caps need a shared store).
Plan steps are view-and-run in V1, not yet editable.
