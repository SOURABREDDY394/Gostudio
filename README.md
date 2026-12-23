# Creative Agent — GoStudio Assignment

**A chat app for making images and short films with an AI agent.**
You describe what you want in plain words. The agent makes a plan, shows its
work as it goes, and puts the result in the thread. Then you ask for changes
in the same chat — warmer, tighter crop, animate this — instead of starting
again.

| | |
| --- | --- |
| **Live app** | https://gostudio-creative-agent-nu.vercel.app |
| **Walkthrough video** | https://www.loom.com/share/1b26078c76984796ac1269c40a341e93 |
| **Built by** | Sourab Reddy Malla — GoStudio Product Engineering Intern assignment |

---

## Contents

- [Why I built it this way](#why-i-built-it-this-way)
- [How to use it](#how-to-use-it)
- [Features](#features)
- [Architecture](#architecture)
- [API routes](#api-routes)
- [Design](#design)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Safety and guardrails](#safety-and-guardrails)
- [Honest limitations](#honest-limitations)
- [What I would build next (V2)](#what-i-would-build-next-v2)

---

## Why I built it this way

Most creative tools ask you to learn models, settings and prompt tricks
before you can make anything. I think a clear brief should be enough to
start — the way you would brief a designer.

So the product is built around three ideas:

1. **Describe the goal, not the settings.** Subject, mood, format, in plain
   words. Settings exist, but they stay a small visible summary, never the
   main event.
2. **Show the plan before running it.** The agent says what it understood
   and what it will do. Nothing runs without your approval. That is the
   trust layer.
3. **Keep the whole loop in one thread.** Plan, progress, result, refine,
   animate, download — one conversation, like working with a person, not a
   form you submit and wait on.

## How to use it

1. **Describe the goal.** Write it the way you would brief a designer:
   subject, mood, format. Attach a reference image if you have one. If you
   do not know where to start, the example goals on the page fill the
   composer for you.
2. **Read the plan.** The agent replies with a short plan before it runs
   anything, so you can see what it understood.
3. **Approve or adjust.** Approve the plan to run it, or reject it and say
   what to change. If the agent needs a detail from you, it asks in the
   thread instead of guessing.
4. **Refine, animate, download.** Every result has Refine, Animate, Download
   and Copy link actions. Refine attaches the result to your next message,
   so "make it warmer" refers to the right image.

The page also has a **"How to use this"** section with a worked example you
can click through — plan card, approval buttons and result actions included
— before you write anything yourself.

## Features

- **Goal composer with reference attach.** One place to write, with optional
  aspect ratio and video duration settings. The settings stay visible as a
  plain summary line ("This run: aspect 9:16 · video 5s") so there is no
  hidden state.
- **Plan card with approve / reject.** The agent shows its steps first and
  waits. You see the work before it happens.
- **Live activity timeline.** Long generations feel broken when nothing
  moves. The timeline shows each step the agent is on, with status, while
  it works.
- **Clarification and approval cards.** When the agent pauses to ask
  something, the question appears as a card in the thread with clear
  choices, and your answer continues the same run.
- **Refine / Animate / Download / Copy link on every result.** A first
  result is rarely final. Keeping the follow-up actions on the result
  itself keeps the creative loop in one place.
- **Assets strip.** All results from the conversation collected in one row,
  so the thread works like a small project board, not just a chat log.
- **History strip.** Past conversations are listed at the top. Switch
  between them or remove one. Removing the open conversation clears the
  thread too, so the page never shows a chat that no longer exists.
- **Refresh resume.** Close the tab mid-generation and come back: the
  thread rebuilds and a run still in progress simply continues updating.
- **Honest states everywhere.** Every button responds. If generation is
  paused in the preview, your goal stays saved in the thread with a clear
  message and options to try again or edit it — never a dead button or a
  raw error. Upload problems, failed reopening of an old chat, and
  cancelled runs all say what happened in plain words.

## Architecture

Next.js (App Router) with React and TypeScript, built on the fal Agent SDK.

**The browser never talks to fal directly.** Every Agent SDK call happens
in a server route handler, and all SDK access is wrapped in one module,
`src/lib/fal.ts`. The API key lives only in the server environment — it is
never sent to the browser and never prefixed for client exposure.

```
┌─────────┐   goal / approve / refine    ┌──────────────────┐   Agent SDK   ┌─────┐
│ Browser │ ───────────────────────────▶ │ Next.js server   │ ────────────▶ │ fal │
│  (chat  │ ◀─────────────────────────── │ route handlers   │ ◀──────────── │     │
│   UI)   │   complete state, polled     │ (key stays here) │   run state   └─────┘
└─────────┘                              └──────────────────┘
```

### Request lifecycle

1. The browser posts a goal to `/api/chat`. The server starts an agent run
   and returns immediately.
2. The browser polls `/api/responses/:id` about every 1.8 seconds. Each
   response is **complete state**, so the client replaces its view rather
   than appending to it.
3. If the agent pauses — a clarification question or an approval — the
   browser posts the answer back to the same route and the same run
   continues.
4. Approving a plan runs it through `/api/plans/run`. Results land in the
   thread with their actions attached.
5. After a refresh, `/api/conversations` rebuilds the thread, and a run
   still in progress resumes updating.

### Decisions worth explaining

- **Polling instead of a held-open stream.** Each update from fal is
  complete state, so replacing the view is simple and correct. Every
  server call stays short, generations can run for minutes, and a refresh
  in the middle simply resumes. It is boring in the best way, and it never
  loses a turn.
- **One conversation, kept by the agent.** Follow-up turns reuse the same
  conversation, and refinements point at the earlier result, so "warmer"
  knows which image it means.
- **All SDK access in one file.** `src/lib/fal.ts` is the only place that
  touches the fal client. The project pins `@fal-ai/client@1.11.0-alpha.4`
  exactly, because the Agent SDK (`createFalClient().agent`) exists in that
  build and not in the later alphas or the stable release — I verified this
  against the published packages. A future version swap is a one-file
  change.
- **Health check** (`/api/health`). One URL that confirms the deployment is
  up and configured, so a setup problem is a ten-second diagnosis instead
  of a failed generation.

## API routes

All routes are server-side Next.js route handlers under `src/app/api/`.

| Route | Method | What it does |
| --- | --- | --- |
| `/api/chat` | POST | Start a run from a goal (with optional reference + settings) |
| `/api/responses/:id` | GET | Poll a run for its latest complete state |
| `/api/responses/:id` | POST | Answer a question, approve, or cancel a run |
| `/api/plans/run` | POST | Run a plan the user approved |
| `/api/upload` | POST | Upload a reference image |
| `/api/conversations` | POST | Rebuild a thread after refresh |
| `/api/health` | GET | Deployment / configuration check |

## Design

The look comes from **Marigold Kitchen**, a template in Forma, my own
template library — not a generic AI theme. Fraunces for display type, Karla
for body text, regular and medium weights only.

| Role | Colour |
| --- | --- |
| Paper | `#faf6ef` |
| Surface | `#fffdf8` |
| Soft | `#f6e8dc` |
| Ink | `#3d2c20` |
| Muted | `#7a675a` |
| Line | `#e7dac9` |
| Clay | `#a85b38` |
| Olive | `#6d7250` |
| Amber | `#c47b12` |

Warm paper background, brown ink, clay and olive accents. No neon, no
gradients, no glow. The layout is one grid: headline and numbered example
goals at the top, then thread, assets and composer sharing a single reading
column so everything lines up. Labels are plain sentence case, written the
way a person would say them.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router) |
| UI | React 19, TypeScript |
| Agent / generation | fal Agent SDK (`@fal-ai/client`, pinned — see Architecture) |
| Hosting | Vercel |
| Runtime | Node 22.22+ |

## Project structure

```
src/
  app/
    page.tsx              Main chat page — thread, history, composer wiring
    layout.tsx            Root layout and fonts
    globals.css           Design tokens and styles (Marigold Kitchen)
    api/                  Server route handlers (see API routes above)
  components/
    Composer.tsx          Goal input, reference attach, run settings
    PlanCard.tsx          Plan steps with approve / reject
    PendingInputCard.tsx  Clarification and approval questions in-thread
    ActivityTimeline.tsx  Live step-by-step progress
    TurnView.tsx          One conversation turn, rendered by kind
    ArtifactCard.tsx      A result with Refine / Animate / Download / Copy
    HowToUse.tsx          "How to use this" worked example
  lib/
    fal.ts                The only module that talks to the fal SDK
    guard.ts              Server-side usage guardrails
    snapshot.ts           Run-state snapshot handling for polling
    types.ts              Shared types between client and server
  middleware.ts           Optional passcode gate for the demo
```

## Run it locally

You need Node 22.22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Then open http://localhost:3000.

Other scripts: `npm run typecheck` and `npm run build`.

### Environment variables

Set these in `.env.local` locally, or in your host's environment settings in
production. All of them are **server-side only** — none is exposed to the
browser.

| Variable | Required | What it is |
| --- | --- | --- |
| `FAL_KEY` | Yes | fal API key with the Agent permission preset, used by the server route handlers |
| `DEMO_PASSCODE` | No | Shared passcode that gates the demo (checked by middleware). Leave empty to keep the app open |
| `DEMO_DAILY_TURN_CAP` | No | Max agent turns per day across all demo visitors (default 60) |

## Safety and guardrails

- **Approval before execution.** The agent shows its plan and waits. The
  user is always in control of what runs.
- **Server-side API access.** The key never reaches the browser; the
  client only ever talks to this app's own route handlers.
- **Bounded usage** (`src/lib/guard.ts`). A per-visitor turn limit (12
  turns in 10 minutes) and a daily turn cap (60 by default) keep a public
  preview from being hammered, so one run — or one visitor — cannot go on
  forever. When a limit trips, the reply is a friendly in-thread message,
  not an error page.
- **Optional passcode gate** (`src/middleware.ts`). Set a passcode in the
  server environment and visitors pass it once to get a cookie. Leave it
  unset and the app is open, which is what local development wants.
- **Honest failure states.** Paused generation, upload problems and
  cancelled runs are explained in the thread in plain words, with the goal
  kept saved so nothing the user wrote is lost.

## Honest limitations

- Plan steps are view-and-run in this version. You can approve or reject
  the whole plan, but not edit individual steps yet.
- Result links from fal expire after a while, so Download matters. The app
  does not re-host results yet.
- The guardrail counters live in server memory. That is fine for a
  preview; an exact global cap across instances would need a shared store.
- History is kept in your browser, so it does not follow you to another
  device. Accounts would fix that.
- If the server is not configured for generation, the app says so plainly
  in the thread and keeps your goal saved, instead of failing silently.

## What I would build next (V2)

- Editable plan steps — change one step without rejecting the whole plan
- A gallery of results across conversations, with sharing a chat by link
- A model picker, with the trade-offs explained in plain words
- Streamed updates instead of polling, where the platform allows it
- Accounts with a personal library, so history follows the user
- An export pack that bundles the final results of a conversation
- Conversation forking — try two directions from the same result
- One-tap starting points like "Product ad" or "Logo pack"

---

Built by **Sourab Reddy Malla** for the GoStudio Product Engineering Intern
assignment. Happy to walk through any part of the code on a review call.
