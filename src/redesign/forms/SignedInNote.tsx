"use client";

import { useMember } from "@/redesign/lib/session-client";

/** Shows who is signed in on prefilled forms. Renders nothing when signed out. */
export function SignedInNote() {
  const m = useMember();
  if (!m) return null;
  const name = `${m.firstName} ${m.lastName}`.trim() || m.email;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-sand-2 bg-paper px-4 py-3 text-sm">
      <span className="bead-ring grid size-9 shrink-0 place-items-center rounded-full p-[2px]"><span className="grid size-full place-items-center rounded-full bg-paper-card font-semibold text-ink">{name[0]?.toUpperCase()}</span></span>
      <p className="text-ink-soft">Signed in as <span className="font-semibold text-ink">{name}</span>. We filled in your details.</p>
    </div>
  );
}
