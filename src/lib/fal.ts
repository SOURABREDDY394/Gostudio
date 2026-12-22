import { createFalClient } from "@fal-ai/client";

/**
 * Single server-side fal client.
 *
 * VERSION PIN: the Agent SDK exists in @fal-ai/client@1.11.0-alpha.4
 * (verified against the npm tarballs on 2026-12-19). It is absent from
 * alpha.5, alpha.6 and stable 1.11.0, so package.json pins alpha.4 exactly.
 * All SDK access goes through this module so a future version swap is a
 * one-file change.
 *
 * The key must have the AGENT permission preset. It is read from the
 * FAL_KEY environment variable and never reaches the browser: every SDK
 * call happens inside a route handler.
 */
export const fal = createFalClient({
  credentials: process.env.FAL_KEY,
});

export const agent = fal.agent;

/** True when an AGENT-preset key is present in the server environment. */
export const isFalConfigured = Boolean(process.env.FAL_KEY?.trim());

export const FAL_NOT_CONFIGURED_MESSAGE =
  "Generation is paused in this preview right now. " +
  "Your goal is saved in the thread — please try again shortly.";
