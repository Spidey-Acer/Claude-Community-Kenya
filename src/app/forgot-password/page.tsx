"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { CsrfRetry } from "@/components/karibu/get-involved/CsrfRetry";
import { useCsrfToken } from "@/components/karibu/get-involved/useCsrfToken";
import { AuthShell } from "@/components/karibu/AuthShell";
import { FormAlert, focusFirstInvalid, looksLikeEmail } from "@/components/karibu/auth-form";
import { Button, Field, INPUT, INPUT_INVALID, LINK } from "@/components/karibu/kit";

export default function ForgotPasswordPage() {
  const { token: csrfToken, failed: csrfFailed, retry: retryCsrf } = useCsrfToken();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [submitted, setSubmitted] = useState(false);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const [isPending, startTransition] = useTransition();

  // The confirmation mounts with its content, so a screen reader would not announce it; move focus there.
  useEffect(() => {
    if (submitted) confirmationRef.current?.focus();
  }, [submitted]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formElement = e.currentTarget;
    if (!email.trim()) {
      setEmailError("Enter your email address.");
      focusFirstInvalid(formElement);
      return;
    }
    if (!looksLikeEmail(email.trim())) {
      setEmailError("Enter a valid email address, like you@email.com.");
      focusFirstInvalid(formElement);
      return;
    }
    setEmailError(undefined);

    startTransition(async () => {
      try {
        const res = await fetch("/api/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ email }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error || "Something went wrong. Try again.");
          return;
        }
        setSubmitted(true);
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  function handleResend() {
    setSubmitted(false);
    setError(null);
  }

  const backToSignIn = (
    <Link href="/login" className={LINK}>
      Back to sign in
    </Link>
  );

  if (submitted) {
    return (
      <AuthShell heading="Check your email" footer={backToSignIn}>
        <div ref={confirmationRef} tabIndex={-1} role="status" className="space-y-4 focus:outline-none">
          <CheckCircle2 aria-hidden="true" className="size-8 text-clay" />
          <p className="font-inter text-body text-ink">
            If an account exists for that email, a reset link has been sent.
          </p>
          <p className="font-inter text-small text-ink-soft">
            Check your inbox (and spam folder). The link expires in 60 minutes.
          </p>
          <Button variant="outline" onClick={handleResend}>
            Send it again
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      heading="Reset your password"
      lead="Enter your email and we'll send you a reset link."
      footer={backToSignIn}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Field label="Email" error={emailError}>
          {(control) => (
            <input
              {...control}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${INPUT} ${INPUT_INVALID}`}
              placeholder="you@email.com"
            />
          )}
        </Field>

        <FormAlert message={error} />
        {csrfFailed && <CsrfRetry onRetry={retryCsrf} />}

        <Button
          type="submit"
          loading={isPending}
          disabled={!csrfToken}
          reason={csrfToken || csrfFailed ? undefined : "Getting the form ready."}
          className="w-full"
        >
          Send reset link
        </Button>
      </form>
    </AuthShell>
  );
}
