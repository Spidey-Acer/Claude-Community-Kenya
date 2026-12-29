"use client";

/**
 * The two parts of the guest dashboard that move without a reload: the clock,
 * and whether this phone holds typed answers that have not been sent.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { BTN_ON_BAND, BTN_PRIMARY, LEAD, SUBHEAD } from "@/components/karibu/kit/tokens";
import { CARD_PATH, guestView, hasDraft, type GuestCard, type GuestFacts, type GuestView } from "@/lib/member/guest-view";
import { PANEL } from "./HomeSection";

const TICK_MS = 10_000;

interface LiveProps {
  facts: GuestFacts;
  /** The server's clock, so a phone set wrong still counts down correctly. */
  serverNow: string;
}

function useView({ facts, serverNow }: LiveProps): GuestView {
  const [live, setLive] = useState({ now: serverNow, saved: facts.saved });
  useEffect(() => {
    const skew = new Date(serverNow).getTime() - Date.now();
    const read = () => {
      let saved = false;
      try {
        saved = hasDraft(window.localStorage.getItem(`cck.entry.${facts.cohort}`));
      } catch {
        // Private mode: no draft to find.
      }
      setLive({ now: new Date(Date.now() + skew).toISOString(), saved });
    };
    read();
    const timer = window.setInterval(read, TICK_MS);
    window.addEventListener("pageshow", read);
    document.addEventListener("visibilitychange", read);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pageshow", read);
      document.removeEventListener("visibilitychange", read);
    };
  }, [serverNow, facts.cohort]);
  return guestView({ ...facts, saved: live.saved }, new Date(live.now));
}

function Action({ action, className }: { action: NonNullable<GuestCard["action"]>; className: string }) {
  // The card page needs a full document load: see NextStepCard.
  return action.href === CARD_PATH ? (
    <a href={action.href} className={className}>{action.label}</a>
  ) : (
    <Link href={action.href} className={className}>{action.label}</Link>
  );
}

export function GuestNextStep(props: LiveProps) {
  const { next, warning } = useView(props);
  return (
    <section aria-label="Your next step" className="rounded-panel bg-band-bg p-5 text-on-band sm:p-8">
      {warning && (
        <p role="alert" className="mb-3 rounded-card bg-paper px-3 py-2 font-inter text-body font-semibold text-ink">
          {warning.text}
        </p>
      )}
      <h2 className="break-words font-display text-title font-medium tracking-tight sm:text-title-sm">{next.title}</h2>
      <p className="mt-2 max-w-[56ch] font-inter text-body">{next.body}</p>
      {next.action && <Action action={next.action} className={`mt-5 w-full sm:w-auto ${BTN_ON_BAND}`} />}
    </section>
  );
}

export function GuestEntry(props: LiveProps) {
  const { entry } = useView(props);
  return (
    <div className={PANEL}>
      <h3 className={`tabular-nums ${SUBHEAD}`}>{entry.title}</h3>
      <p className={`mt-1 ${LEAD}`}>{entry.body}</p>
      {entry.action && <Action action={entry.action} className={`mt-3 w-full sm:w-auto ${BTN_PRIMARY}`} />}
    </div>
  );
}
