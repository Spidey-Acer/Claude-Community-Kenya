"use client";

/**
 * Real backend calls for the ported redesign forms. Each one posts to the fork's existing
 * API route with the CSRF header those routes require (`@/lib/csrf-client`), and sign-in goes
 * through NextAuth exactly as their own login page does. Nothing here changes their routes.
 */
import { signIn as nextAuthSignIn } from "next-auth/react";
import { csrfHeaders } from "@/lib/csrf-client";
import { ApiError } from "./errors";
import { statusToKind } from "./api";

async function post(path: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: await csrfHeaders(), body: JSON.stringify(body) });
  } catch {
    throw new ApiError("offline");
  }
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || json.success === false) {
    const message = typeof json.error === "string" ? json.error : undefined;
    const details = json.details && typeof json.details === "object" ? (json.details as Record<string, string>) : {};
    const fields = { ...(message ? { form: message } : {}), ...details };
    throw new ApiError(statusToKind(res.status), Object.keys(fields).length ? fields : undefined);
  }
  return json;
}

export async function realSignIn(email: string, password: string): Promise<void> {
  const result = await nextAuthSignIn("credentials", { email, password, redirect: false });
  if (!result || result.error) {
    throw new ApiError("validation", { form: "Invalid email or password." });
  }
}

function splitName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(/\s+/);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") || (parts[0] ?? "") };
}

export async function realSignUp(v: { name: string; email: string; password: string }): Promise<void> {
  await post("/api/signup", { ...splitName(v.name), email: v.email, password: v.password });
  const result = await nextAuthSignIn("credentials", { email: v.email, password: v.password, redirect: false });
  if (!result || result.error) {
    window.location.href = "/login";
    return;
  }
  // No redirect here: SignupForm sends the new member to /verify-email.
}

export async function realForgotPassword(email: string): Promise<void> {
  await post("/api/forgot-password", { email });
}

export async function realResetPassword(password: string): Promise<void> {
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  if (!token) throw new ApiError("validation", { form: "Missing or invalid reset token." });
  await post("/api/reset-password", { token, password });
}

export async function realNewsletter(email: string): Promise<void> {
  await post("/api/newsletter", { email });
}

/** POST /api/speakers/apply (their speakerSchema). */
export function realSpeakerApply(v: { name: string; email: string; topic: string; abstract: string; bio: string; category: string; preferredCity?: string }) {
  return post("/api/speakers/apply", v);
}

/** POST /api/volunteer/apply (their volunteerSchema). */
export function realVolunteerApply(v: { name: string; email: string; role: string; city?: string; experience: string; availability: string; motivation: string }) {
  return post("/api/volunteer/apply", v);
}

/** POST /api/ideas/submit (their ideaSchema). */
export function realIdeaSubmit(v: { title: string; description: string; stage: string; seekingRoles: string[]; timeline?: string; contactName: string; contactEmail: string }) {
  return post("/api/ideas/submit", v);
}

/** POST /api/contact (their contactSchema: name, email, subject, message). */
export function realContactMessage(v: { name: string; email: string; subject: string; message: string }) {
  return post("/api/contact", v);
}
