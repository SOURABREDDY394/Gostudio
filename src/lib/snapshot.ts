import type { AgentResponseView } from "@fal-ai/client";

/**
 * Helpers for interpreting an AgentResponseView snapshot.
 * Kept dependency-free so they can run on both server and client.
 */

/** True when polling should stop: terminal status or waiting for the user. */
export function isStopped(snap: AgentResponseView): boolean {
  return (
    snap.status === "completed" ||
    snap.status === "incomplete" ||
    snap.status === "failed" ||
    snap.status === "cancelled" ||
    snap.fal.phase === "waiting_for_input"
  );
}

/** True while the agent is still working (show progress + cancel). */
export function isWorking(snap: AgentResponseView): boolean {
  return snap.status === "queued" || snap.fal.phase === "running";
}

/** First playable/downloadable file URL on an artifact, if present. */
export function artifactUrl(artifact: AgentResponseView["artifacts"][number]): string | undefined {
  return artifact.files?.[0]?.url;
}
