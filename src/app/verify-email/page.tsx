"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/redesign/auth/AuthShell";
import { FormAlert } from "@/components/karibu/auth-form";
import { Button } from "@/components/karibu/kit";

type Status = "check-inbox" | "verifying" | "success" | "error";

function VerifyInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = useState<Status>(token ? "verifying" : "check-inbox");
  const [error, setError] = useState<string>("");
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    // No token means the member has just signed up. Show a generic check-your-inbox message
    // instead of treating it as a failed verification.
    if (!token) return;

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

  const heading =
    status === "check-inbox" ? "Check your inbox" :
    status === "verifying" ? "Verifying your email" : status === "success" ? "Email verified" : "Verification failed";
  const lead =
    status === "check-inbox" ? "We sent you a link to confirm your email address." :
    status === "verifying"
      ? "Hold on while we confirm your address."
      : status === "success"
        ? "Thank you. Your email is confirmed."
        : "Something went wrong with the link.";

  return (
    <AuthShell title={heading} lead={lead}>
      {/* On error the FormAlert is the one live region; nesting role=alert in role=status would announce twice. */}
      <div
        role={status === "error" ? undefined : "status"}
        aria-live={status === "error" ? undefined : "polite"}
        className="space-y-4"
      >
        {status === "check-inbox" && (
          <>
            <p className="font-inter text-body text-ink">
              Open the verification email and follow the link inside. If it is not there, check your spam folder.
            </p>
            <Button href="/dashboard" variant="outline" className="w-full">
              Go to dashboard
            </Button>
          </>
        )}

        {status === "verifying" && (
          <p className="flex items-center gap-3 font-inter text-body text-ink-soft">
            <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
            Confirming your email address...
          </p>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 aria-hidden="true" className="size-8 text-clay" />
            <p className="font-inter text-body text-ink">Your email address has been confirmed.</p>
            <Button href="/dashboard" className="w-full">
              Go to dashboard
            </Button>
          </>
        )}

        {status === "error" && (
          <>
            <FormAlert message={error} />
            <p className="font-inter text-small text-ink-soft">
              If your link expired, sign in and request a new verification email from your dashboard.
            </p>
            <Button href="/login" variant="outline" className="w-full">
              Sign in
            </Button>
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
