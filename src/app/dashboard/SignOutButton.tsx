"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { forgetEntry } from "@/lib/member/forget-entry";

export function SignOutButton() {
  const [isPending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await forgetEntry();
      await signOut({ redirect: false });
      window.location.href = "/";
    });
  }

  return (
    <button
      onClick={handleSignOut}
      disabled={isPending}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-4 py-2 text-small font-inter text-ink-soft hover:border-error hover:text-error transition-colors disabled:opacity-50"
    >
      <LogOut className="h-3.5 w-3.5" />
      {isPending ? "Signing out..." : "Sign out"}
    </button>
  );
}
