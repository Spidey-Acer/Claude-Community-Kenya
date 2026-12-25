"use client";

import { useEffect, useState, useTransition } from "react";
import { Mail, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";

export function VerifyEmailBanner({
  title = "Verify your email",
  body,
}: {
  title?: string;
  body?: string;
} = {}) {
  const [csrfToken, setCsrfToken] = useState("");
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => setCsrfToken(d.csrfToken))
      .catch(() => {});
  }, []);

  function handleResend() {
    if (!csrfToken) return;
    startTransition(async () => {
      try {
        const res = await fetch("/api/resend-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setStatus("error");
          setMsg(json.error || "Failed to send.");
          return;
        }
        setStatus("sent");
        setMsg(json.message || "Verification email sent.");
      } catch {
        setStatus("error");
        setMsg("Network error.");
      }
    });
  }

  return (
    <div className="mb-8 rounded-card border border-clay bg-paper-alt p-4">
      <div className="flex flex-wrap items-start gap-3">
        <Mail className="h-5 w-5 text-clay shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-inter text-small font-semibold text-clay">
            {title}
          </p>
          <p className="mt-1 text-caption text-ink-soft">
            {body ?? "We sent a verification link to your inbox. If you don't see it, check spam or resend."}
          </p>
          {status === "sent" && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-caption font-inter text-clay">
              <CheckCircle2 className="h-3 w-3" /> {msg}
            </p>
          )}
          {status === "error" && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-caption font-inter text-error">
              <AlertTriangle className="h-3 w-3" /> {msg}
            </p>
          )}
        </div>
        <button
          onClick={handleResend}
          disabled={isPending || !csrfToken || status === "sent"}
          className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-band-bg bg-band-bg px-3 py-1.5 text-small font-inter font-semibold text-on-band hover:bg-band-bg-hover transition-colors disabled:opacity-50"
        >
          {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
          {isPending ? "Sending..." : status === "sent" ? "Sent" : "Resend"}
        </button>
      </div>
    </div>
  );
}
