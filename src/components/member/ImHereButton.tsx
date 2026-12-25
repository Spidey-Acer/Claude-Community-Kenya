"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BTN_PRIMARY } from "@/components/karibu/kit/tokens";

/** Self check-in for a lab participant, through the existing check-in route. */
export function ImHereButton({ cohort }: { cohort: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function checkIn() {
    setState("busy");
    setError(null);
    try {
      const { csrfToken } = await (await fetch("/api/csrf-token")).json();
      const res = await fetch(`/api/impact-lab/check-in?cohort=${encodeURIComponent(cohort)}`, {
        method: "POST",
        headers: { "x-csrf-token": csrfToken },
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Could not check you in.");
      setState("done");
      router.refresh();
    } catch (e) {
      setState("idle");
      setError(e instanceof Error ? e.message : "Could not check you in.");
    }
  }

  return (
    <>
      <button type="button" onClick={checkIn} disabled={state !== "idle"} className={`${BTN_PRIMARY} disabled:opacity-60`}>
        {state === "done" ? "You are checked in" : state === "busy" ? "Checking in..." : "I'm here"}
      </button>
      {error && <p role="alert" className="font-inter text-small text-error">{error}</p>}
    </>
  );
}
