/**
 * Shared HTTP helpers for the redesign's client calls. The real calls live in ./real-api.ts and
 * post to the fork's own API routes. There are no mock calls here.
 */
import type { ErrorKind } from "./errors";

export function statusToKind(status: number): ErrorKind {
  if (status === 401 || status === 419) return "session-expired";
  if (status === 404) return "not-found";
  if (status === 422 || status === 400) return "validation";
  if (status === 429) return "rate-limited";
  return "server";
}
