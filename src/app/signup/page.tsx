"use client";

import { useEffect, useState, useTransition } from "react";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/karibu/AuthShell";
import { FormAlert, focusFirstInvalid, looksLikeEmail } from "@/components/karibu/auth-form";
import { PasswordInput } from "@/components/karibu/PasswordInput";
import { Button, Field, INPUT, INPUT_INVALID, LINK } from "@/components/karibu/kit";

type SignupField = "firstName" | "lastName" | "email" | "password";

/** Input classes: the kit `INPUT`, with the red border Field asks for on `aria-invalid`. */
const FIELD_CLASS = `${INPUT} ${INPUT_INVALID}`;

export default function SignupPage() {
  const router = useRouter();
  const { status } = useSession();
  const [csrfToken, setCsrfToken] = useState("");
  const [csrfFailed, setCsrfFailed] = useState(false);
  const [csrfAttempt, setCsrfAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<SignupField, string>>>({});
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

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
          body: JSON.stringify({ firstName, lastName, email, password }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error || "Signup failed. Please try again.");
          return;
        }
        const signInResult = await signIn("credentials", {
          email,
          password,
          redirect: false,
        });
        if (signInResult?.error) {
          router.push("/login");
          return;
        }
        window.location.href = "/dashboard";
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  return (
    <AuthShell
      mascot
      heading="Create your account"
      lead="Join Kenya's independent, volunteer-run Claude community."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className={LINK}>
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
