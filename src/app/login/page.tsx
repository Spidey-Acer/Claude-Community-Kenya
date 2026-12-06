"use client";

import { useState, useTransition, useEffect, Suspense } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "@/components/karibu/AuthShell";
import { FormAlert, focusFirstInvalid, looksLikeEmail } from "@/components/karibu/auth-form";
import { PasswordInput } from "@/components/karibu/PasswordInput";
import { Button, Field, INPUT, INPUT_INVALID, LINK } from "@/components/karibu/kit";

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"]);

/** Only trust same-origin relative callback paths — never full https:// URLs. */
function safeCallbackPath(raw: string | null): string | null {
  if (!raw) return null;
  try {
    // NextAuth sometimes encodes a full URL — extract just the pathname+search
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    return url.pathname + url.search;
  } catch {
    // Already a relative path like "/admin"
    return raw.startsWith("/") ? raw : null;
  }
}

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCallback = searchParams.get("callbackUrl");
  const { status, data: session } = useSession();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  // Redirect when session is confirmed. Uses router.replace to avoid adding a
  // history entry and to stay within the SPA navigation model (no full reload).
  useEffect(() => {
    if (status !== "authenticated") return;
    const role = (session?.user as { role?: string } | undefined)?.role;
    const safePath = safeCallbackPath(rawCallback);
    const dest = safePath ?? (role && ADMIN_ROLES.has(role) ? "/admin" : "/dashboard");
    router.replace(dest);
  }, [status, session, rawCallback, router]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const email = form.get("email") as string;
    const password = form.get("password") as string;

    const problems: { email?: string; password?: string } = {};
    if (!email.trim()) problems.email = "Enter your email address.";
    else if (!looksLikeEmail(email.trim())) problems.email = "Enter a valid email address, like you@email.com.";
    if (!password) problems.password = "Enter your password.";
    else if (password.length < 8) problems.password = "Password must be at least 8 characters.";
    setFieldErrors(problems);
    if (problems.email || problems.password) {
      focusFirstInvalid(formElement);
      return;
    }

    startTransition(async () => {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (result?.error) {
        setError("Invalid email or password.");
        return;
      }
      // router.refresh() updates server components and triggers a session
      // re-read — the useEffect above then fires and does the redirect.
      router.refresh();
    });
  }

  return (
    <AuthShell
      mascot
      heading="Sign in"
      lead="Welcome back."
      footer={
        <>
          New here?{" "}
          <Link href="/signup" className={LINK}>
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Field label="Email" error={fieldErrors.email}>
          {(control) => (
            <input
              {...control}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              className={`${INPUT} ${INPUT_INVALID}`}
              placeholder="you@email.com"
            />
          )}
        </Field>

        <div>
          <Field label="Password" error={fieldErrors.password}>
            {(control) => <PasswordInput {...control} name="password" autoComplete="current-password" />}
          </Field>
          <Link href="/forgot-password" className={LINK}>
            Forgot password?
          </Link>
        </div>

        <FormAlert message={error} />

        <Button type="submit" loading={isPending} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <LoginInner />
    </Suspense>
  );
}
