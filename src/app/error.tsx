"use client";

import { PlainCrash } from "@/redesign/states/PlainCrash";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PlainCrash error={error} reset={reset} />;
}
