/**
 * Plain-language error catalogue. Never show raw technical text to people.
 * Each entry answers: what happened, what to do next, and offers a primary and a secondary action.
 */
export type ErrorKind =
  | "offline"
  | "load-failed"
  | "not-found"
  | "server"
  | "validation"
  | "submit-failed"
  | "session-expired"
  | "rate-limited";

export interface FriendlyError {
  kind: ErrorKind;
  kicker: string;
  title: string;
  message: string;
  next: string;
  primary: string;
  secondary?: { label: string; href?: string };
}

export const errorCopy: Record<ErrorKind, Omit<FriendlyError, "kind">> = {
  offline: {
    kicker: "Sorry",
    title: "You seem to be offline",
    message: "We could not reach Claude Community Kenya because your device lost its internet connection.",
    next: "Check your Wi-Fi or mobile data. We will keep what you typed, so you can try again once you are back.",
    primary: "Try again",
    secondary: { label: "Keep browsing" },
  },
  "load-failed": {
    kicker: "Sorry",
    title: "This section did not load",
    message: "Something on our side stopped this part of the page from loading. Nothing is wrong with your device.",
    next: "Try again in a moment. If it keeps happening, tell us on WhatsApp and we will look at it.",
    primary: "Try again",
    secondary: { label: "Go to the home page", href: "/" },
  },
  "not-found": {
    kicker: "404 \u00b7 Not found",
    title: "This page wandered off",
    message: "The link may be old, or the page may have moved when we tidied the site.",
    next: "Try the home page, browse events, or start with Learn.",
    primary: "Go home",
    secondary: { label: "See events", href: "/events" },
  },
  server: {
    kicker: "Sorry",
    title: "Something went wrong on our side",
    message: "Our server had a problem finishing your request. It is not something you did.",
    next: "Please try again. If it still fails, wait a few minutes. The volunteers are notified automatically.",
    primary: "Try again",
    secondary: { label: "Go to the home page", href: "/" },
  },
  validation: {
    kicker: "Almost there",
    title: "A few details need another look",
    message: "Some fields are missing or not quite in the right format.",
    next: "We have marked each one in the form. Fix them and send it again.",
    primary: "Review the form",
  },
  "submit-failed": {
    kicker: "Sorry",
    title: "We could not send that",
    message: "Your form did not reach us. Your answers are still in the form, so nothing is lost.",
    next: "Try sending it again. If it keeps failing, message us on WhatsApp and we will sort it out.",
    primary: "Try again",
    secondary: { label: "Ask on WhatsApp", href: "https://chat.whatsapp.com/HSNkqvKklyZBvI3zcpEMhX" },
  },
  "session-expired": {
    kicker: "Welcome back",
    title: "Please sign in again",
    message: "For your safety, you were signed out after a while without activity.",
    next: "Sign in again and we will bring you straight back to where you were.",
    primary: "Sign in",
    secondary: { label: "Not now" },
  },
  "rate-limited": {
    kicker: "Slow down",
    title: "That was a lot of requests at once",
    message: "To keep the site fast for everyone, we pause repeated attempts for a short while.",
    next: "Wait about a minute, then try again. Your work is still here.",
    primary: "Try again",
    secondary: { label: "Close" },
  },
};

export function friendly(kind: ErrorKind): FriendlyError {
  return { kind, ...errorCopy[kind] };
}

/** Map a fetch Response or thrown value to a friendly error kind. */
export function classify(input: unknown): ErrorKind {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  if (input instanceof ApiError) return input.kind;
  return "server";
}

export class ApiError extends Error {
  constructor(public kind: ErrorKind, public fieldErrors?: Record<string, string>) {
    super(kind);
  }
}
