"use client";

import { Suspense, useEffect, useState, useTransition } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/karibu/AuthShell";
import { FormAlert, focusFirstInvalid, looksLikeEmail } from "@/components/karibu/auth-form";
import { PasswordInput } from "@/components/karibu/PasswordInput";
import { Button, Field, INPUT, INPUT_INVALID, LINK } from "@/components/karibu/kit";
import { safeCallback, withCallback } from "@/lib/guest/links";

type SignupField = "firstName" | "lastName" | "email" | "password";

/** Input classes: the kit `INPUT`, with the red border Field asks for on `aria-invalid`. */
const FIELD_CLASS = `${INPUT} ${INPUT_INVALID}`;

function SignupInner() {
  const router = useRouter();
  const callback = safeCallback(useSearchParams().get("callbackUrl"));
  /** The server's answer once the form is in; the same for a new and a taken address. */
  const [done, setDone] = useState<string | null>(null);
  /** Set when the account was made but the mail was refused. Sending the form again would only look like success. */
  const [refused, setRefused] = useState<string | null>(null);
  const { status } = useSession();
  const [csrfToken, setCsrfToken] = useState("");
  const [csrfFailed, setCsrfFailed] = useState(false);
  const [csrfAttempt, setCsrfAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<SignupField, string>>>({});
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (status === "authenticated") router.replace(callback ?? "/dashboard");
  }, [status, callback, router]);

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => {
        setCsrfToken(d.csrfToken);
        if (!d.csrfToken) setCsrfFailed(true);
      })
      .catch(() => setCsrfFailed(true));
  }, [csrfAttempt]);

  function retryCsrf() {
    setCsrfFailed(false);
    setCsrfAttempt((count) => count + 1);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const firstName = (form.get("firstName") as string).trim();
    const lastName = (form.get("lastName") as string).trim();
    const email = (form.get("email") as string).trim();
    const password = form.get("password") as string;

    const problems: Partial<Record<SignupField, string>> = {};
    if (!firstName) problems.firstName = "Enter your first name.";
    if (!lastName) problems.lastName = "Enter your last name.";
    if (!email) problems.email = "Enter your email address.";
    else if (!looksLikeEmail(email)) problems.email = "Enter a valid email address, like you@email.com.";
    if (!password) problems.password = "Choose a password.";
    else if (password.length < 8) problems.password = "Password must be at least 8 characters.";
    setFieldErrors(problems);
    if (Object.keys(problems).length > 0) {
      focusFirstInvalid(formElement);
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch("/api/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ firstName, lastName, email, password, callbackUrl: callback ?? undefined }),
        });
        const json = await res.json();
        if (res.status === 502 && json.error) {
          setRefused(json.error);
          return;
        }
        if (!res.ok || !json.success) {
          setError(json.error || "Signup failed. Please try again.");
          return;
        }
        setDone(json.message);
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  const signInHref = withCallback("/login", callback);

  if (refused) {
    return (
      <AuthShell heading="We could not send the email">
        <div role="alert" className="space-y-4">
          <p className="font-inter text-body text-ink">{refused}</p>
          <Button href={withCallback("/login", withCallback("/verify-email", callback))} className="w-full">
            Sign in
          </Button>
        </div>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell heading="Next step" lead={done}>
        <div role="status" className="space-y-4">
          <p className="font-inter text-small text-ink-soft">
            If an email is on its way, open the link in it, then sign in. Check your spam folder too. If you already had
            an account, sign in or <Link href="/forgot-password" className={LINK}>reset your password</Link>.
          </p>
          <Button href={signInHref} className="w-full">
            Sign in
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      mascot
      heading="Create your account"
      lead="Join Kenya's independent, volunteer-run Claude community."
      footer={
        <>
          Already have an account?{" "}
          <Link href={signInHref} className={LINK}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Field label="First name" error={fieldErrors.firstName}>
          {(control) => (
            <input
              {...control}
              name="firstName"
              type="text"
              maxLength={60}
              autoComplete="given-name"
              className={FIELD_CLASS}
              placeholder="Wanjiru"
            />
          )}
        </Field>
        <Field label="Last name" error={fieldErrors.lastName}>
          {(control) => (
            <input
              {...control}
              name="lastName"
              type="text"
              maxLength={60}
              autoComplete="family-name"
              className={FIELD_CLASS}
              placeholder="Mwangi"
            />
          )}
        </Field>

        <Field label="Email" error={fieldErrors.email}>
          {(control) => (
            <input
              {...control}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              className={FIELD_CLASS}
              placeholder="you@email.com"
            />
          )}
        </Field>

        <Field label="Password" hint="At least 8 characters." error={fieldErrors.password}>
          {(control) => <PasswordInput {...control} name="password" maxLength={128} autoComplete="new-password" />}
        </Field>

        <p className="font-inter text-small text-ink-muted">
          By creating an account you agree to the{" "}
          <Link href="/code-of-conduct" className="font-semibold text-clay hover:text-clay-dark">
            CCK Code of Conduct
          </Link>
          .
        </p>

        <FormAlert message={error} />

        {csrfFailed && (
          <div role="alert" className="flex flex-wrap items-center gap-3 font-inter text-small text-error">
            <span>We could not get the form ready, so it cannot be sent yet.</span>
            <Button variant="outline" onClick={retryCsrf}>
              Try again
            </Button>
          </div>
        )}

        <Button type="submit" loading={isPending} disabled={!csrfToken} className="w-full">
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <SignupInner />
    </Suspense>
  );
}
