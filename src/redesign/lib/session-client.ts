"use client";

import { useSession } from "next-auth/react";

export type SignedInMember = { firstName: string; lastName: string; email: string };

/** The signed-in member from NextAuth, or null when signed out. Used only to prefill forms. */
export function useMember(): SignedInMember | null {
  const { data } = useSession();
  const user = data?.user;
  if (!user?.email) return null;
  const parts = (user.name ?? "").trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" "), email: user.email };
}
