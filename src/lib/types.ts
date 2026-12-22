/**
 * UI-side types. The server returns full AgentResponseView snapshots;
 * the client stores the latest snapshot per response and renders from it.
 * Snapshots are complete state: replace, never append.
 */
import type {
  AgentArtifact,
  AgentInputRequest,
  AgentOperation,
  AgentResponseView,
} from "@fal-ai/client";

export type { AgentArtifact, AgentInputRequest, AgentOperation, AgentResponseView };

/** One user turn plus the agent response that answers it. */
export interface Turn {
  /** Client-generated id for React keys; stable across polls. */
  localId: string;
  userText: string;
  /** Reference image URLs attached to this turn, if any. */
  imageUrls: string[];
  /** fal response id, set once the server accepts the task. */
  responseId?: string;
  /** Latest snapshot for this turn (replaced on every poll). */
  snapshot?: AgentResponseView;
  /** Local error (network / server), distinct from snapshot.error. */
  localError?: string;
  /** Graceful in-thread notice (e.g. generation paused) — not an error. */
  notice?: string;
  /** Names of reference files attached to this turn. */
  attachmentNames?: string[];
}

export interface ChatSettings {
  aspectRatio?: "1:1" | "16:9" | "9:16" | "4:3" | "3:4" | "3:2" | "2:3" | "21:9";
  duration?: number;
}
