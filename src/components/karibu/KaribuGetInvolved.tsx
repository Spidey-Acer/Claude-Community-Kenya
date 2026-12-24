"use client";

/**
 * KaribuGetInvolved: one page for the speaker, volunteer and idea forms.
 *
 * A fieldset of three radio cards picks the role; only the chosen role's form
 * is mounted, so field ids never collide. Each panel keeps the submission
 * contract of the form it came from (CSRF token, its own API route and
 * validation); this component only switches between them and keeps `?role=`
 * in the address so a link to one role can be shared.
 */

import { useState } from "react";
import Link from "next/link";
import type { Role } from "@/lib/get-involved";
import { H1, LEAD, WRAP } from "@/components/karibu/kit";
import { SpeakPanel } from "@/components/karibu/get-involved/SpeakPanel";
import { VolunteerPanel } from "@/components/karibu/get-involved/VolunteerPanel";
import { IdeaPanel } from "@/components/karibu/get-involved/IdeaPanel";

const OPTIONS: ReadonlyArray<{ role: Role; label: string; description: string }> = [
  { role: "speak", label: "Speak", description: "Give a talk, a deep-dive or a live demo." },
  { role: "volunteer", label: "Volunteer", description: "Help run events in your city." },
  { role: "idea", label: "Pitch an idea", description: "Share a project and what help you need." },
];

export function KaribuGetInvolved({ initialRole }: { initialRole: Role }) {
  const [role, setRole] = useState<Role>(initialRole);

  function selectRole(next: Role) {
    setRole(next);
    window.history.replaceState(null, "", `/get-involved?role=${next}`);
  }

  return (
    <>
      <div className={`${WRAP} pb-6 pt-8`}>
        <div className="mx-auto max-w-xl space-y-6">
          <div className="space-y-2">
            <h1 className={H1}>Get involved</h1>
            <p className={LEAD}>Speak at an event, help run one, or pitch an idea. Pick one to start.</p>
          </div>
          <fieldset>
            <legend className="mb-2 font-inter text-small font-semibold text-ink-soft">Ways to get involved</legend>
            <div className="grid gap-3">
              {OPTIONS.map(({ role: optionRole, label, description }) => (
                <label
                  key={optionRole}
                  className="flex min-h-16 cursor-pointer items-center gap-3 rounded-card border border-sand-2 bg-paper-card p-3 transition-colors has-[:checked]:border-2 has-[:checked]:border-clay has-[:checked]:bg-clay/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-clay has-[:focus-visible]:ring-offset-2 motion-reduce:transition-none"
                >
                  <input
                    type="radio"
                    name="role"
                    value={optionRole}
                    checked={role === optionRole}
                    onChange={() => selectRole(optionRole)}
                    className="size-5 shrink-0 accent-[var(--clay)]"
                  />
                  <span className="flex flex-col">
                    <span className="font-inter text-body font-semibold text-ink">{label}</span>
                    <span className="font-inter text-small text-ink-muted">{description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>
      {role === "speak" && <SpeakPanel />}
      {role === "volunteer" && <VolunteerPanel />}
      {role === "idea" && <IdeaPanel />}
      <p className={`${WRAP} pb-16 font-inter text-small text-ink-muted`}>
        <span className="mx-auto block max-w-xl">
          Does your organisation have a problem the community feels?{" "}
          <Link href="/impact-lab/partner" className="text-clay underline underline-offset-4 hover:text-clay-dark">
            Bring it to an Impact Lab
          </Link>
          .
        </span>
      </p>
    </>
  );
}
