"use client";

import Link from "next/link";
import { BTN_PRIMARY, CARD, EYEBROW, LEAD, SUBHEAD } from "@/components/karibu/kit/tokens";
import { soloCopy, type SoloState } from "@/components/member/solo-event-copy";
import { DeadlineCountdown } from "./DeadlineCountdown";

/** The Impact Lab page for a solo event, until its results are published. */
export function SoloPanel({ state }: { state: SoloState }) {
  const copy = soloCopy(state);
  return (
    <div className="space-y-4">
      {state.stage === "open" && <DeadlineCountdown cohort={state.cohort} />}
      <section className={`${CARD} p-4 sm:p-6`} aria-label={copy.eyebrow}>
        <p className={EYEBROW}>{copy.eyebrow}</p>
        <h2 className={`mt-1 ${SUBHEAD}`}>{copy.title}</h2>
        <p className={`mt-1 ${LEAD}`}>{copy.description}</p>
        {copy.action && (
          <Link href={copy.action.href} className={`mt-4 self-stretch sm:self-start ${BTN_PRIMARY}`}>
            {copy.action.label}
          </Link>
        )}
      </section>
    </div>
  );
}
