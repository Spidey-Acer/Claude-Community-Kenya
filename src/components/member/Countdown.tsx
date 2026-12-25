"use client";

import { useEffect, useState } from "react";
import { countdownLabel } from "@/lib/member/countdown";

/** Starts from the server's words, then keeps them current. */
export function Countdown({ to, initial }: { to: string; initial: string }) {
  const [label, setLabel] = useState(initial);
  useEffect(() => {
    const timer = window.setInterval(() => setLabel(countdownLabel(new Date(to), new Date())), 30_000);
    return () => window.clearInterval(timer);
  }, [to]);
  return <>{label}</>;
}
