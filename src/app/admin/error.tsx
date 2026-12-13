"use client";

import { PlainCrash } from "@/redesign/states/PlainCrash";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PlainCrash error={error} reset={reset} homeHref="/admin" homeLabel="Go back" />;
}
