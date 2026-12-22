"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentAnswer, AgentArtifact, AgentPlanBlock } from "@fal-ai/client";
import type { ChatSettings, Turn } from "@/lib/types";
import { isStopped } from "@/lib/snapshot";
import { Composer } from "@/components/Composer";
import { HowToUse } from "@/components/HowToUse";
import { TurnView } from "@/components/TurnView";
import { artifactUrl } from "@/lib/snapshot";

/**
 * Chat page. Transport model (see plan.md §3):
 *  1. POST /api/chat creates the task, returns responseId.
 *  2. Poll GET /api/responses/[id] every ~1.8s; each snapshot REPLACES
 *     the stored one. Polling stops when the snapshot is stopped
 *     (terminal or waiting_for_input) and resumes after an answer.
 *  3. conversationId + active responseId persist in localStorage so a
 *     refresh resumes mid-generation.
 */
const POLL_MS = 1800;

type HistoryEntry = { id: string; title: string; updatedAt: number };

function readHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem("gostudio:history");
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch { return []; }
}
function writeHistory(entries: HistoryEntry[]) {
  localStorage.setItem("gostudio:history", JSON.stringify(entries.slice(0, 30)));
}
async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.error === "string") return data.error;
  } catch { /* non-JSON error body */ }
  return `${fallback} (${res.status})`;
}

/**
 * A stored conversation "input" item holds the original AgentRequest
 * input: either a plain string or user messages with content parts
 * (input_text / input_image / fal.input_artifact). These helpers pull
 * the human-readable text and reference images back out for rebuild.
 */
function inputParts(input: unknown): Array<{ type?: string; text?: string; image_url?: string }> {
  if (typeof input === "string") return [{ type: "input_text", text: input }];
  if (!Array.isArray(input)) return [];
  const parts: Array<{ type?: string; text?: string; image_url?: string }> = [];
  for (const message of input) {
    const content = (message as { content?: unknown })?.content;
    if (typeof content === "string") parts.push({ type: "input_text", text: content });
    else if (Array.isArray(content)) parts.push(...content);
  }
  return parts;
}

function extractInputText(input: unknown): string {
  const text = inputParts(input)
    .filter((p) => p.type === "input_text" && p.text)
    .map((p) => p.text)
    .join(" ");
  return text || "(continued task)";
}

function extractInputImages(input: unknown): string[] {
  return inputParts(input)
    .filter((p) => p.type === "input_image" && p.image_url)
    .map((p) => p.image_url as string);
}

export default function Page() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [settings, setSettings] = useState<ChatSettings>({});
  const [attachedArtifact, setAttachedArtifact] = useState<AgentArtifact | undefined>();
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [resuming, setResuming] = useState(false);
  const [starting, setStarting] = useState(false);
  const [draft, setDraft] = useState<{ text: string; nonce: number } | undefined>();
  const [banner, setBanner] = useState<string | undefined>();
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateTurn = useCallback((localId: string, patch: Partial<Turn>) => {
    setTurns((prev) => prev.map((t) => (t.localId === localId ? { ...t, ...patch } : t)));
  }, []);

  const poll = useCallback(
    async (localId: string, responseId: string) => {
      try {
        const res = await fetch(`/api/responses/${responseId}`);
        if (!res.ok) throw new Error(`Poll failed (${res.status})`);
        const snapshot = await res.json();
        updateTurn(localId, { snapshot, localError: undefined });
        if (!isStopped(snapshot)) {
          pollTimer.current = setTimeout(() => poll(localId, responseId), POLL_MS);
        }
      } catch (err) {
        // Transient failures retry; the server-side task keeps running.
        pollTimer.current = setTimeout(() => poll(localId, responseId), POLL_MS * 2);
        updateTurn(localId, {
          localError: err instanceof Error ? err.message : "Connection lost, retrying…",
        });
      }
    },
    [updateTurn],
  );

  const submit = useCallback(
    async (text: string, files: File[], artifactId?: string) => {
      const localId = crypto.randomUUID();
      setStarting(true);
      const imageUrls: string[] = [];
      setTurns((prev) => [...prev, { localId, userText: text, imageUrls: [], attachmentNames: files.map((f) => f.name) }]);
      try {
        for (const file of files) {
          const form = new FormData();
          form.append("file", file);
          const up = await fetch("/api/upload", { method: "POST", body: form });
          if (up.ok) imageUrls.push((await up.json()).url);
          else throw new Error(await errorMessage(up, "Reference image upload failed"));
        }
        updateTurn(localId, { imageUrls });
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, conversationId, imageUrls, artifactId, settings }),
        });
        if (!res.ok) throw new Error(await errorMessage(res, "Could not start the task"));
        const { responseId, conversationId: convId } = await res.json();
        setConversationId(convId);
        localStorage.setItem("gostudio:conversationId", convId);
        setHistory((prev) => {
          const rest = prev.filter((h) => h.id !== convId);
          const title = prev.find((h) => h.id === convId)?.title ?? text.slice(0, 64);
          const next = [{ id: convId, title, updatedAt: Date.now() }, ...rest];
          writeHistory(next);
          return next;
        });
        localStorage.setItem("gostudio:active", JSON.stringify({ localId, responseId }));
        updateTurn(localId, { responseId });
        poll(localId, responseId);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to start task";
        // Paused preview reads as an agent reply, not a dead error.
        if (/paused/i.test(message)) updateTurn(localId, { notice: message });
        else updateTurn(localId, { localError: message });
      } finally {
        setStarting(false);
      }
    },
    [conversationId, settings, poll, updateTurn],
  );

  // Resume after refresh: rebuild the thread from the conversation's
  // items. Items arrive in sequence order: an "input" item starts a
  // turn (its text becomes the user bubble) and carries the response_id
  // that answered it. Instead of reassembling snapshots from raw output
  // items, we fetch each response's current snapshot from
  // GET /api/responses/[id] — one authoritative source for rendering,
  // and any response still running simply resumes polling.
  const loadConversation = useCallback(async (convId: string) => {
    setConversationId(convId);
    localStorage.setItem("gostudio:conversationId", convId);
    setResuming(true);
      try {
        const res = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId: convId }),
        });
        if (!res.ok) { setBanner("That chat could not be reopened just now — your current thread is untouched. Try again in a moment."); return; }
        const { items } = (await res.json()) as {
          items: Array<{
            type: string;
            response_id: string | null;
            sequence_number: number;
            input?: unknown;
          }>;
        };

        const rebuilt: Turn[] = [];
        for (const item of [...items].sort((a, b) => a.sequence_number - b.sequence_number)) {
          if (item.type !== "input") continue;
          rebuilt.push({
            localId: crypto.randomUUID(),
            userText: extractInputText(item.input),
            imageUrls: extractInputImages(item.input),
            responseId: item.response_id ?? undefined,
          });
        }
        setTurns(rebuilt);
        if (rebuilt.length === 0) return;

        // Fill in each turn's snapshot; resume polling for unfinished ones.
        for (const turn of rebuilt) {
          if (!turn.responseId) continue;
          const snapRes = await fetch(`/api/responses/${turn.responseId}`);
          if (!snapRes.ok) continue;
          const snapshot = await snapRes.json();
          updateTurn(turn.localId, { snapshot });
          if (!isStopped(snapshot)) poll(turn.localId, turn.responseId);
        }
      } catch {
        setBanner("That chat could not be reopened just now — your current thread is untouched. Try again in a moment.");
      } finally {
        setResuming(false);
      }
  }, [poll, updateTurn]);

  useEffect(() => {
    setHistory(readHistory());
    const convId = localStorage.getItem("gostudio:conversationId");
    if (convId) void loadConversation(convId);
    // Runs once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const answer = async (responseId: string, inputRequestId: string, ans: AgentAnswer) => {
    await fetch(`/api/responses/${responseId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "answer", inputRequestId, answer: ans }),
    });
    const turn = turns.find((t) => t.responseId === responseId);
    if (turn) poll(turn.localId, responseId);
  };

  const cancel = async (responseId: string) => {
    await fetch(`/api/responses/${responseId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel" }),
    });
  };

  // Running a plan creates a new agent response that executes the steps,
  // so it becomes its own turn and polls like any other turn.
  const runPlan = async (plan: AgentPlanBlock) => {
    if (!conversationId) {
      setTurns((prev) => [...prev, {
        localId: crypto.randomUUID(),
        userText: `Run plan: ${plan.data.title ?? "Plan"}`,
        imageUrls: [],
        notice: "Generation is paused in this preview right now. Your plan is saved here — please try again shortly.",
      }]);
      return;
    }
    const localId = crypto.randomUUID();
    setTurns((prev) => [
      ...prev,
      { localId, userText: `Run plan: ${plan.data.title ?? "Plan"}`, imageUrls: [] },
    ]);
    try {
      const res = await fetch("/api/plans/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: plan.id,
          conversationId,
          revision: plan.revision,
        }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, "Could not run the plan"));
      const { responseId } = await res.json();
      updateTurn(localId, { responseId });
      poll(localId, responseId);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to run plan";
      if (/paused/i.test(message)) updateTurn(localId, { notice: message });
      else updateTurn(localId, { localError: message });
    }
  };

  const busy = starting || turns.some((t) => t.snapshot && !isStopped(t.snapshot));
  const waiting = turns.some((t) => t.snapshot?.fal.phase === "waiting_for_input");
  // Every finished result in this conversation, newest last. The assets
  // strip is derived from the snapshots already in state — no extra
  // fetch — and clicking one attaches it for a refine turn.
  const assets = turns.flatMap((t) => t.snapshot?.artifacts ?? []);

  return (
    <main className="layout">
      <header className="app-header">
        <h1>Creative <em>Agent</em></h1>
        <div className="spacer" />
        <span className={`status-line${busy ? " working" : waiting ? " waiting" : ""}`}>
          <span className="dot" />
          {busy ? "Agent working" : waiting ? "Waiting for you" : "Ready"}
        </span>
        <a className="header-link" href="#how-to-use">How to use this</a>
        <button
          type="button"
          onClick={() => {
            setTurns([]);
            setConversationId(undefined);
            setAttachedArtifact(undefined);
            setBanner(undefined);
            localStorage.removeItem("gostudio:conversationId");
            localStorage.removeItem("gostudio:active");
          }}
        >
          New chat
        </button>
      </header>

      {history.length > 0 ? (
        <nav className="history" aria-label="Chat history">
          <span className="history-label">History</span>
          <div className="history-row">
            {history.map((h) => (
              <span key={h.id} className={`history-item${h.id === conversationId ? " active" : ""}`}>
                <button type="button" onClick={() => void loadConversation(h.id)} title={h.title}>
                  {h.title}
                </button>
                <button
                  type="button"
                  className="history-remove"
                  aria-label={`Remove ${h.title} from history`}
                  onClick={() => {
                    const next = history.filter((x) => x.id !== h.id);
                    setHistory(next);
                    writeHistory(next);
                    if (h.id === conversationId) {
                      setTurns([]);
                      setConversationId(undefined);
                      localStorage.removeItem("gostudio:conversationId");
                    }
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </nav>
      ) : null}

      {resuming ? (
        <div className="resume-skeleton" aria-label="Loading your chat">
          <div className="skeleton-line wide" />
          <div className="skeleton-line" />
          <div className="skeleton-block" />
          <p className="status">Bringing your chat back…</p>
        </div>
      ) : turns.length === 0 ? (
        <section className="hero">
          <p className="kicker">Pictures, video and sound — made to order</p>
          <h2>Describe it. <em>Watch it</em> get made.</h2>
          <p>
            Tell it what you want, in plain words. It picks the right models,
            writes the prompts and shows its work as it goes. Ask for changes
            in the same chat, the way you would talk to a designer.
          </p>
          <div className="examples">
            <h3>Start with one of these</h3>
            {[
              ["A product photograph", "A sneaker on a wet street, early morning light", "Product photo of a sneaker on a wet street, early morning light"],
              ["Four logo directions", "For a coffee brand called Ember — quiet, minimal", "Logo concepts for a coffee brand called Ember, minimal, 4 options"],
              ["A five-second film", "Waves at sunset, shot from a drone", "A 5-second video of waves crashing at sunset, drone shot"],
              ["Rework your own photo", "Attach a reference and ask for a watercolor", "Turn my uploaded photo into a watercolor illustration"],
            ].map(([what, how, goal], i) => (
              <button key={goal} type="button" className="example" onClick={() => setDraft({ text: goal, nonce: Date.now() })}>
                <span className="no">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="what">{what}</span>
                  <span className="how">{how}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {banner ? (
        <p className="attached-banner" role="status">
          {banner}
          <button type="button" onClick={() => setBanner(undefined)}>Dismiss</button>
        </p>
      ) : null}

      <HowToUse onTryExample={(goal) => setDraft({ text: goal, nonce: Date.now() })} />

      {assets.length > 0 ? (
        <section className="assets" aria-label="Generated assets">
          <h3>Assets in this chat</h3>
          <div className="assets-row">
            {assets.map((artifact) => {
              const url = artifactUrl(artifact);
              if (!url) return null;
              return (
                <button
                  key={artifact.id}
                  type="button"
                  className="asset-thumb"
                  title="Attach this result to refine it"
                  onClick={() => {
                      setAttachedArtifact(artifact);
                      setDraft({ text: "Change this: ", nonce: Date.now() });
                    }}
                >
                  {artifact.media_type === "video" ? (
                    <video src={url} muted playsInline preload="metadata" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt="Generated asset" loading="lazy" />
                  )}
                </button>
              );
            })}
          </div>
          <p className="hint">Tap an asset to attach it, then describe the change below.</p>
        </section>
      ) : null}

      <div className="thread">
        {turns.map((turn) => (
          <TurnView
            key={turn.localId}
            turn={turn}
            onAnswer={(rid, reqId, ans) => answer(rid, reqId, ans as AgentAnswer)}
            onCancel={cancel}
            onRefine={(artifact) => {
              setAttachedArtifact(artifact);
              setDraft({ text: "Change this: ", nonce: Date.now() });
            }}
            onAnimate={(artifact) =>
              submit("Animate this image into a short video", [], artifact.id)
            }
            onRunPlan={runPlan}
            onRetry={(t) => submit(t.userText, [])}
            onEditGoal={(text) => setDraft({ text, nonce: Date.now() })}
          />
        ))}
      </div>

      {attachedArtifact ? (
        <p className="attached-banner">
          Refining the attached result — describe the change below.
          <button type="button" onClick={() => setAttachedArtifact(undefined)}>
            Detach
          </button>
        </p>
      ) : null}
      <Composer
        draft={draft}
        busy={busy}
        settings={settings}
        onSettings={setSettings}
        onSubmit={(text, files) => {
          submit(text, files, attachedArtifact?.id);
          setAttachedArtifact(undefined);
        }}
      />
    </main>
  );
}
