# Creative Agent — GoStudio assignment

**Live app:** https://gostudio-creative-agent-nu.vercel.app

A chat app for making images and short films with an AI agent, built on the
fal Agent SDK. You describe what you want in plain words. The agent makes a
plan, shows its work as it goes, and puts the result in the thread. Then you
ask for changes in the same chat — warmer, tighter crop, animate this —
instead of starting again.

I built it this way because most creative tools ask you to learn models,
settings and prompt tricks before you can make anything. A clear brief should
be enough to start, the way you would brief a designer.

## How to use it

1. **Describe the goal.** Write it the way you would brief a designer:
   subject, mood, format. Attach a reference image if you have one. If you do
   not know where to start, the example goals on the page fill the composer
   for you.
2. **Read the plan.** The agent replies with a short plan before it runs
   anything, so you can see what it understood.
3. **Approve or adjust.** Approve the plan to run it, or reject it and say
   what to change. Nothing runs without your say-so. If the agent needs a
   detail from you, it asks in the thread instead of guessing.
4. **Refine, animate, download.** Every result has Refine, Animate, Download
   and Copy link actions. Refine attaches the result to your next message, so
   "make it warmer" refers to the right image.

The page also has a "How to use this" section with a worked example you can
click through — plan card, approval buttons and result actions included —
before you write anything yourself.

## What is in it, and why

- **Goal composer with reference attach.** One place to write, with optional
  aspect ratio and video duration settings. The settings stay visible as a
  plain summary line ("This run: aspect 9:16 · video 5s") so there is no
  hidden state.
- **Plan card with approve / reject.** The agent shows its steps first and
  waits. This is the trust layer: you see the work before it happens.
- **Live activity timeline.** Long generations feel broken when nothing
  moves. The timeline shows each step the agent is on, with status, while it
  works.
- **Clarification and approval cards.** When the agent pauses to ask
  something, the question appears as a card in the thread with clear
  choices, and your answer continues the same run.
- **Refine / Animate / Download / Copy link on every result.** A first result
  is rarely final. Keeping the follow-up actions on the result itself keeps
  the creative loop in one place.
- **Assets strip.** All results from the conversation collected in one row,
  so the thread works like a small project board, not just a chat log.
- **History strip.** Past conversations are listed at the top. Switch between
  them or remove one. Removing the open conversation clears the thread too,
  so the page never shows a chat that no longer exists.
- **Refresh resume.** Close the tab mid-generation and come back: the thread
  rebuilds and a run still in progress simply continues updating.
- **Honest states everywhere.** Every button responds. If generation is
  paused in the preview, your goal stays saved in the thread with a clear
  message and options to try again or edit it — never a dead button or a
  raw error. Upload problems, failed reopening of an old chat, and cancelled
  runs all say what happened in plain words.

## How it is built

Next.js (App Router) with React and TypeScript. The browser never talks to
fal directly: every Agent SDK call happens in a server route handler, and
all SDK access is wrapped in one module, `src/lib/fal.ts`.

```
Browser ──POST /api/chat──────────────▶ start a run
Browser ──GET  /api/responses/:id─────▶ poll for updates (~1.8s)
Browser ──POST /api/responses/:id─────▶ answer a question / approve / cancel
Browser ──POST /api/plans/run─────────▶ run an approved plan
Browser ──POST /api/upload────────────▶ upload a reference image
Browser ──POST /api/conversations─────▶ rebuild a thread after refresh
Browser ──GET  /api/health────────────▶ deploy check
```

A few decisions worth explaining:

- **Polling instead of a held-open stream.** Each update from fal is
  complete state, so the client replaces its view rather than appending to
  it. Every server call stays short, generations can run for minutes, and a
  refresh in the middle simply resumes. It is boring in the best way, and it
  never loses a turn.
- **One conversation, kept by the agent.** Follow-up turns reuse the same
  conversation, and refinements point at the earlier result, so "warmer"
  knows which image it means.
- **Guardrails on the server** (`src/lib/guard.ts`). A per-visitor turn
  limit (12 turns in 10 minutes) and a daily turn cap (60 by default) keep a
  public preview from being hammered. When a limit trips, the reply is a
  friendly in-thread message, not an error page.
- **Optional passcode gate** (`src/middleware.ts`). Set a passcode in the
  server environment and visitors pass it once to get a cookie. Leave it
  unset and the app is open, which is what local development wants.
- **Health check** (`/api/health`). One URL that confirms the deployment is
  up and configured, so a setup problem is a ten-second diagnosis instead of
  a failed generation.
- **SDK version pin.** The project pins `@fal-ai/client@1.11.0-alpha.4`
  exactly, because the Agent SDK (`createFalClient().agent`) exists in that
  build and not in the later alphas or the stable release — I verified this
  against the published packages. Keeping all SDK access in `src/lib/fal.ts`
  means a future version swap is a one-file change.

## Design

The look comes from **Marigold Kitchen**, a template in Forma, my own
template library — not a generic AI theme. Fraunces for display type, Karla
for body text, regular and medium weights only.

| Role   | Colour    |
| ------ | --------- |
| Paper  | `#faf6ef` |
| Surface| `#fffdf8` |
| Soft   | `#f6e8dc` |
| Ink    | `#3d2c20` |
| Muted  | `#7a675a` |
| Line   | `#e7dac9` |
| Clay   | `#a85b38` |
| Olive  | `#6d7250` |
| Amber  | `#c47b12` |

Warm paper background, brown ink, clay and olive accents. No neon, no
gradients, no glow. The layout is one grid: headline and numbered example
goals at the top, then thread, assets and composer sharing a single reading
column so everything lines up. Labels are plain sentence case, written the
way a person would say them.

## Run it locally

You need Node 22.22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Other scripts: `npm run typecheck` and `npm run build`.

## Honest limitations

- Plan steps are view-and-run in this version. You can approve or reject the
  whole plan, but not edit individual steps yet.
- Result links from fal expire after a while, so Download matters. The app
  does not re-host results yet.
- The guardrail counters live in server memory. That is fine for a preview;
  an exact global cap across instances would need a shared store.
- History is kept in your browser, so it does not follow you to another
  device. Accounts would fix that.
- If the server is not configured for generation, the app says so plainly
  in the thread and keeps your goal saved, instead of failing silently.

## What I would build next (V2)

- Editable plan steps — change one step without rejecting the whole plan
- A model picker, with the trade-offs explained in plain words
- Streamed updates instead of polling, where the platform allows it
- Accounts with a personal library, so history follows the user
- An export pack that bundles the final results of a conversation
- Conversation forking — try two directions from the same result
- One-tap starting points like "Product ad" or "Logo pack"

---

Built by Sourab Reddy Malla for the GoStudio Product Engineering Intern
assignment. Happy to walk through any part of the code.
