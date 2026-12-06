"use client";

import { Suspense, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CsrfRetry } from "@/components/karibu/get-involved/CsrfRetry";
import { useCsrfToken } from "@/components/karibu/get-involved/useCsrfToken";
import { AuthShell } from "@/components/karibu/AuthShell";
import { FormAlert, focusFirstInvalid } from "@/components/karibu/auth-form";
import { PasswordInput } from "@/components/karibu/PasswordInput";
import { Button, Field, LINK } from "@/components/karibu/kit";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { token: csrfToken, failed: csrfFailed, retry: retryCsrf } = useCsrfToken();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [success, setSuccess] = useState(false);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const [isPending, startTransition] = useTransition();

  // The confirmation mounts with its content, so a screen reader would not announce it; move focus there.
  useEffect(() => {
    if (success) confirmationRef.current?.focus();
  }, [success]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPasswordError(undefined);
    setConfirmError(undefined);
    const formElement = e.currentTarget;

    if (!token) {
      setError("Missing or invalid reset token.");
      return;
    }
    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      focusFirstInvalid(formElement);
      return;
    }
    if (password !== confirmPassword) {
      setConfirmError("Passwords don't match.");
      focusFirstInvalid(formElement);
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch("/api/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ token, password }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error || "Failed to reset password.");
          return;
        }
        setSuccess(true);
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  const backToSignIn = (
    <Link href="/login" className={LINK}>
      Back to sign in
    </Link>
  );

  if (success) {
    return (
      <AuthShell heading="Password updated">
        <div ref={confirmationRef} tabIndex={-1} role="status" className="space-y-4 focus:outline-none">
          <p className="font-inter text-body text-ink-soft">You can now sign in with your new password.</p>
          <Button href="/login" className="w-full">
            Sign in
          </Button>
        </div>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell heading="Set a new password" footer={backToSignIn}>
        <div className="space-y-4">
          <FormAlert message="Missing reset token. Request a new link." />
          <Button href="/forgot-password" variant="outline" className="w-full">
            Request a new reset link
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      heading="Set a new password"
      lead="Choose a password you haven't used before."
      footer={backToSignIn}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Field label="New password" error={passwordError}>
          {(control) => (
            <PasswordInput
              {...control}
              name="password"
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
          )}
        </Field>

        <Field label="Confirm password" error={confirmError}>
          {(control) => (
            <PasswordInput
              {...control}
              name="confirmPassword"
              maxLength={128}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Type it again"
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
          Update password
        </Button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
