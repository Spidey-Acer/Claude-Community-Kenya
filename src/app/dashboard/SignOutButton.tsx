"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { DashIcon } from "@/redesign/member/DashIcons";

/**
 * Signs the member out and returns them to the home page.
 * variant "redesign" is the quiet sidebar row of the member shell; the default keeps the original button.
 */
export function SignOutButton({ variant = "legacy", className, iconOnly = false }: { variant?: "legacy" | "redesign"; className?: string; iconOnly?: boolean }) {
  const [isPending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await signOut({ redirect: false });
      window.location.href = "/";
    });
  }

  if (variant === "redesign") {
    const label = isPending ? "Signing out" : "Sign out";
    return (
      <button type="button" onClick={handleSignOut} disabled={isPending} title={iconOnly ? "Sign out" : undefined} className={className}>
        <DashIcon name="signout" />
        {iconOnly ? <span className="sr-only">{label}</span> : label}
      </button>
    );
  }

  return (
    <button
      onClick={handleSignOut}
      disabled={isPending}
      className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border-default bg-bg-secondary px-4 py-2 text-xs font-mono text-text-secondary hover:border-red/40 hover:text-red transition-colors disabled:opacity-50"
    >
      <LogOut className="h-3.5 w-3.5" />
      {isPending ? "Signing out..." : "Sign out"}
    </button>
  );
}
