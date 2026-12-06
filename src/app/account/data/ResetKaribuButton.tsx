"use client";

import { useState } from "react";
import { Button } from "@/components/karibu/kit";

/**
 * Sends a POST to /api/karibu/reset then hard-reloads the page so the
 * server component re-reads the (now absent) audience cookie.
 */
export function ResetKaribuButton() {
  const [pending, setPending] = useState(false);

  async function handleReset() {
    setPending(true);
    try {
      await fetch("/api/karibu/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } finally {
      window.location.reload();
    }
  }

  return (
    <Button variant="outline" onClick={handleReset} loading={pending}>
      Reset onboarding
    </Button>
  );
}
