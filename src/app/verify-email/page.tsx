"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/karibu/AuthShell";
import { FormAlert } from "@/components/karibu/auth-form";
import { Button } from "@/components/karibu/kit";
import { leaveFor, safeCallback, withCallback } from "@/lib/guest/links";

type Status = "verifying" | "success" | "error" | "sign-in";

function VerifyInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const callback = safeCallback(searchParams.get("callbackUrl"));
  const { status: session } = useSession();
  const [resend, setResend] = useState<{ sending: boolean; ok?: string; error?: string }>({ sending: false });
  const [status, setStatus] = useState<Status>("verifying");
  const [error, setError] = useState<string>("");
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot guarded by ranRef
      setStatus("error");
      return;
    }

    (async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token");
        const { csrfToken } = await csrfRes.json();
        const res = await fetch("/api/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ token }),
        });
        const json = await res.json();
        if (res.status === 401) {
          setStatus("sign-in");
          return;
        }
        if (!res.ok || !json.success) {
          setStatus("error");
          setError(json.error || "Verification failed.");
          return;
        }
        setStatus("success");
      } catch {
        setStatus("error");
        setError("Network error. Please try again.");
      }
    })();
  }, [token]);

  async function sendNewLink() {
    setResend({ sending: true });
    try {
      const { csrfToken } = await (await fetch("/api/csrf-token")).json();
      const res = await fetch("/api/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify({ callbackUrl: callback ?? undefined }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setResend({ sending: false, error: json.error || "We could not send it, try again later." });
        return;
      }
      setResend({ sending: false, ok: json.message });
    } catch {
      setResend({ sending: false, error: "We could not send it, try again later." });
    }
  }

  const heading =
    status === "verifying"
      ? "Confirming your email"
      : status === "sign-in"
        ? "Sign in to finish"
        : status === "success"
        ? "Email confirmed"
        : token
          ? "That link did not work"
          : "Confirm your email";
  const lead =
    status === "verifying"
      ? "Hold on while we confirm your address."
      : status === "sign-in"
        ? "Then your email is confirmed."
        : status === "success"
        ? "Thanks for confirming. You're all set."
        : token
          ? "Something went wrong with the link."
          : "We can send you a link.";

  return (
    <AuthShell heading={heading} lead={lead}>
      {/* On error the FormAlert is the one live region; nesting role=alert in role=status would announce twice. */}
      <div
        role={status === "error" ? undefined : "status"}
        aria-live={status === "error" ? undefined : "polite"}
        className="space-y-4"
      >
        {status === "verifying" && (
          <p className="flex items-center gap-3 font-inter text-body text-ink-soft">
            <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
            Confirming your email address...
          </p>
        )}

        {status === "sign-in" && (
          <>
            <p className="font-inter text-body text-ink">
              Use the password you chose when you created the account. If you did not create it, reset the password
              first.
            </p>
            <Button
              href={withCallback("/login", withCallback(`/verify-email?token=${encodeURIComponent(token)}`, callback))}
              className="w-full"
            >
              Sign in
            </Button>
            <Button href="/forgot-password" variant="outline" className="w-full">
              Reset password
            </Button>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 aria-hidden="true" className="size-8 text-clay" />
            <p className="font-inter text-body text-ink">Your email address has been confirmed.</p>
            <Button onClick={() => leaveFor(callback, "/dashboard", window.location)} className="w-full">
              Continue
            </Button>
          </>
        )}

        {status === "error" && (
          <>
            <FormAlert message={error} />
            <p className="font-inter text-small text-ink-soft">
              A link works once, for 24 hours. If you already confirmed, just sign in. If not, sign in and ask for a new
              link.
            </p>
            {session === "authenticated" ? (
              <>
                <FormAlert message={resend.error ?? null} />
                {resend.ok ? (
                  <p role="status" className="font-inter text-small text-ink">
                    {resend.ok}
                  </p>
                ) : (
                  <Button onClick={sendNewLink} loading={resend.sending} className="w-full">
                    Send a new link
                  </Button>
                )}
              </>
            ) : (
              // Signing in from here comes back to this page, where the new link can be asked for.
              <Button href={withCallback("/login", withCallback("/verify-email", callback))} variant="outline" className="w-full">
                Sign in
              </Button>
            )}
          </>
        )}
      </div>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <VerifyInner />
    </Suspense>
  );
}
