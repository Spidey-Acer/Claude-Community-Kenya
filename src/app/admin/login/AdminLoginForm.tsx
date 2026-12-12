"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { signIn, signOut, useSession } from "next-auth/react";
import { AuthShell } from "@/redesign/auth/AuthShell";
import { Field, PasswordField, Submit } from "@/redesign/auth/AuthForms";
import { announceAuth } from "@/redesign/auth/stage/events";
import { HeroProvider } from "@/redesign/layout/HeroProvider";
import { btn } from "@/redesign/member/primitives";
import { cn } from "@/redesign/lib/format";

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"]);

/**
 * Admin sign-in. Same split frame as the member sign-in (`/login`), so staff
 * see one design from the front door to the panel; only the copy and the
 * destination differ. Server-side parent (`page.tsx`) already redirected
 * authenticated admins to /admin before we get here, so this component only
 * needs to handle:
 *   1. Submitting credentials and routing to /admin on success.
 *   2. The "you're signed in but not an admin" recovery state — show a
 *      sign-out button instead of the submit, so the user can swap accounts
 *      without bouncing through the layout's access-denied screen.
 */
export function AdminLoginForm() {
  const { data: session, status } = useSession();
  const [isPending, startTransition] = useTransition();
  const [v, setV] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const sessionRole = (session?.user as { role?: string } | undefined)?.role;
  const signedInNonAdmin = status === "authenticated" && (!sessionRole || !ADMIN_ROLES.has(sessionRole));

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) next.email = "Enter your staff email.";
    if (!v.password) next.password = "Enter your password.";
    setErrors(next);
    if (next.email || next.password) {
      announceAuth("error");
      return;
    }

    startTransition(async () => {
      announceAuth("pending");
      const result = await signIn("credentials", { email: v.email, password: v.password, redirect: false });
      if (result?.error) {
        announceAuth("error");
        setErrors({ form: "Invalid email or password." });
        return;
      }
      announceAuth("success");
      // Full reload so the server-rendered layout picks up the new session
      // cookie and re-evaluates the admin-redirect in page.tsx.
      window.location.assign("/admin");
    });
  }

  return (
    <HeroProvider>
      <div className="karibu cck-rd admin-dark">
        <AuthShell
          hideThemeToggle
          title="Staff sign in."
          lead="The admin panel is for the volunteer team. Members sign in on the regular page."
          panelTitle="Run the community from one calm place."
          panelLead="Review applications, publish events and posts, manage the Impact Lab and keep the showcase tidy."
          switcher={
            <>
              Not on the team?{" "}
              <Link href="/login" className="font-medium text-clay hover:underline hover:underline-offset-4">
                Member sign in.
              </Link>
            </>
          }
        >
          <form noValidate onSubmit={handleSubmit} className="space-y-5">
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              value={v.email}
              onChange={(t) => setV({ ...v, email: t })}
              error={errors.email}
            />
            <PasswordField
              label="Password"
              name="password"
              autoComplete="current-password"
              value={v.password}
              onChange={(t) => setV({ ...v, password: t })}
              error={errors.password}
            />

            {signedInNonAdmin && (
              <p role="alert" className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-[13px] text-error">
                This account doesn&apos;t have admin access. Sign out and sign in with a staff account.
              </p>
            )}
            {errors.form && (
              <p role="alert" className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-[13px] text-error">
                {errors.form}
              </p>
            )}

            {signedInNonAdmin ? (
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/admin/login" })}
                className={cn(btn.base, btn.quiet, "h-12 w-full rounded-xl text-[15px]")}
              >
                Sign out
              </button>
            ) : (
              <Submit pending={isPending} loadingLabel="Checking your access...">
                Sign in to the panel
              </Submit>
            )}
          </form>
        </AuthShell>
      </div>
    </HeroProvider>
  );
}
