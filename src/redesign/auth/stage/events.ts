/** Tiny event bus between the auth forms and the Claude stage. Forms announce outcomes; the stage reacts. */
export type AuthOutcome = "error" | "success" | "pending";
export const AUTH_EVENT = "cck:auth-outcome";

export function announceAuth(outcome: AuthOutcome) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<AuthOutcome>(AUTH_EVENT, { detail: outcome }));
}

/** A short pause so the success reaction is seen before the redirect. Skipped under reduced motion. */
export function celebrationPause(ms = 850) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
  return new Promise<void>((r) => setTimeout(r, ms));
}
