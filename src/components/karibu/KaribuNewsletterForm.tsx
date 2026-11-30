"use client";

/**
 * KaribuNewsletterForm: the footer's email sign-up. Posts to the existing
 * `/api/newsletter` route exactly as the legacy footer does (CSRF token from
 * `/api/csrf-token` in the `x-csrf-token` header, JSON `{ email }`), restyled
 * for the light footer (52px field and button on one row). Server validation and rate limiting are unchanged.
 */

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";
import { Button, INPUT } from "@/components/karibu/kit";

type Status = "idle" | "success" | "error";

const ERROR_ID = "footer-newsletter-error";

export function KaribuNewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [csrfToken, setCsrfToken] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((res) => res.json())
      .then((json: { csrfToken?: string }) => setCsrfToken(json.csrfToken ?? ""))
      .catch(() => setStatus("idle"));
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    setStatus("idle");
    startTransition(async () => {
      try {
        const res = await fetch("/api/newsletter", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ email }),
        });
        const json = (await res.json()) as { message?: string; error?: string };
        if (!res.ok) {
          setStatus("error");
          setMessage(json.error || "Failed to subscribe.");
          return;
        }
        setStatus("success");
        setMessage(json.message ?? "You're subscribed!");
        setEmail("");
      } catch {
        setStatus("error");
        setMessage("Network error. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Newsletter sign-up">
      <label htmlFor="footer-newsletter-email" className="mb-2 block font-inter text-small text-ink">
        Community updates by email
      </label>
      <div className="flex gap-2">
        <input
          id="footer-newsletter-email"
          type="email"
          name="email"
          required
          autoComplete="email"
          aria-invalid={status === "error"}
          aria-describedby={status === "error" ? ERROR_ID : undefined}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className={`${INPUT} min-w-0 flex-1`}
        />
        <Button type="submit" variant="outline" loading={isPending} className="shrink-0">
          Subscribe
        </Button>
      </div>
      <p id={ERROR_ID} role="alert" className="font-inter text-caption font-semibold text-error">
        {status === "error" && (
          <span className="mt-2 flex items-start gap-1.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{message} Please try again.</span>
          </span>
        )}
      </p>
      <p role="status" className="font-inter text-caption text-ink-soft">
        {status === "success" ? message : ""}
      </p>
    </form>
  );
}
