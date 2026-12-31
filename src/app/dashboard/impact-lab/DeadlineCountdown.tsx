"use client";

import { deadlineLabel } from "@/components/member/dates";

/**
 * Live countdown to the submission deadline, pinned above the Impact Lab stack.
 *
 * Two things make this worth a component rather than a static "2h left" string:
 * it counts against the server's clock (venue phones are routinely minutes out,
 * and a fast clock tells a team they have no time when they do), and it re-reads
 * the deadline every minute, so an organiser who extends the window reaches every
 * screen without anyone reloading. It renders nothing it cannot vouch for — no
 * deadline, or a failed first load, means no card, never a blocked page.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  countdownTone,
  describeRemaining,
  formatRemaining,
  type CountdownTone,
} from "./countdown-format";

/** How often the digits advance. */
const TICK_MS = 1_000;
/** How often the deadline itself is re-read, so an extension propagates. */
const REFETCH_MS = 60_000;
/** Pulse the digits only inside this much time — the last minute. */
const PULSE_WINDOW_MS = 60_000;

/**
 * Fired once when the countdown crosses zero, so the submission form can flip
 * itself read-only without a reload. `SubmitProject` listens for it.
 */
export const SUBMISSIONS_CLOSED_EVENT = "cck:submissions-closed";

/**
 * Fired after every successful window refetch, carrying the server's current
 * close time and status. `SubmitProject` follows it, so a moved deadline reaches
 * an open form without a second polling loop.
 */
export const SUBMISSIONS_WINDOW_EVENT = "cck:submissions-window";

/** Payload of `SUBMISSIONS_WINDOW_EVENT`. */
export interface SubmissionsWindowDetail {
  closeAt: string;
  status: "no_team" | "open" | "closed";
}

interface WindowResponse {
  success?: boolean;
  status?: "no_team" | "open" | "closed";
  closeAt?: string | null;
  serverNow?: string;
}

/** Card and digit classes per colour state, using the dashboard's own tokens. */
const TONE_STYLES: Record<CountdownTone, { card: string; digits: string }> = {
  calm: { card: "border-sand", digits: "text-ink" },
  warn: { card: "border-clay bg-paper-alt", digits: "text-clay" },
  urgent: { card: "border-error bg-paper-card", digits: "text-error" },
  closed: { card: "border-sand", digits: "text-ink-muted" },
};

export function DeadlineCountdown({
  cohort,
  compact = false,
}: {
  cohort?: string;
  /**
   * Stacked layout with smaller digits, for the 20rem side rail on the
   * revealed-phase dashboard. The default keeps the full-width card, whose
   * `sm:` breakpoints are viewport-based and would put the digits beside the
   * label inside a rail that has no room for it.
   */
  compact?: boolean;
}) {
  const cohortQuery = cohort ? `?cohort=${encodeURIComponent(cohort)}` : "";
  const [closeAt, setCloseAt] = useState<string | null>(null);
  /** Server time minus local time, so a wrong device clock cancels out. */
  const [offsetMs, setOffsetMs] = useState(0);
  /** The server's own verdict; it can close the window before `closeAt`. */
  const [serverClosed, setServerClosed] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  /** The close event is announced once per mount, not once per tick. */
  const announcedClose = useRef(false);
  /** Whether this mount ever saw an open window — the thing that can close. */
  const wasOpen = useRef(false);

  const loadWindow = useCallback(async () => {
    try {
      const res = await fetch(`/api/impact-lab/submission${cohortQuery}`);
      const json: WindowResponse = await res.json();
      // A failed refetch keeps the deadline already on screen: one blip of
      // venue wifi must not blank a running clock for everyone watching it.
      // A solo event refuses this route but still sends its closing time.
      const solo = (json as { code?: string }).code === "USE_ENTRY_FORM";
      if ((!solo && (!res.ok || !json.success)) || !json.closeAt) return;
      setCloseAt(json.closeAt);
      setServerClosed(json.status === "closed");
      setOffsetMs(json.serverNow ? Date.parse(json.serverNow) - Date.now() : 0);
      window.dispatchEvent(
        new CustomEvent<SubmissionsWindowDetail>(SUBMISSIONS_WINDOW_EVENT, {
          detail: { closeAt: json.closeAt, status: json.status ?? "open" },
        })
      );
    } catch {
      // Same reason: stay on the last known deadline rather than disappear.
    }
  }, [cohortQuery]);

  // First read, then a visibility-aware poll. A backgrounded tab on a phone has
  // its timers throttled anyway; skipping the fetch keeps a pocketed screen
  // from hammering the endpoint on wake.
  useEffect(() => {
    // The deadline lives on the server, so the first read has to happen on
    // mount; every setState below runs in the fetch continuation, not inline.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- subscribe-on-mount, state is set after the await
    void loadWindow();
    const poll = setInterval(() => {
      if (!document.hidden) void loadWindow();
    }, REFETCH_MS);
    return () => clearInterval(poll);
  }, [loadWindow]);

  useEffect(() => {
    if (!closeAt) return;
    const deadline = Date.parse(closeAt);
    if (Number.isNaN(deadline)) return;

    const tick = () => setRemaining(deadline - (Date.now() + offsetMs));
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [closeAt, offsetMs]);

  const closed = serverClosed || (remaining !== null && remaining <= 0);

  // Announce the crossing, not the state: a page opened after the deadline
  // fires nothing, because there is no open form to flip.
  useEffect(() => {
    if (remaining === null) return;
    if (remaining > 0) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current || announcedClose.current) return;
    announcedClose.current = true;
    window.dispatchEvent(new CustomEvent(SUBMISSIONS_CLOSED_EVENT));
  }, [remaining]);

  if (!closeAt || remaining === null) return null;

  const tone: CountdownTone = closed ? "closed" : countdownTone(remaining);
  const styles = TONE_STYLES[tone];
  const pulsing = !closed && remaining > 0 && remaining <= PULSE_WINDOW_MS;

  return (
    <section
      aria-label="Submission deadline"
      className={`w-full rounded-card border bg-paper-card ${compact ? "p-3 lg:p-5" : "p-4 sm:p-5"} ${styles.card}`}
    >
      <div
        className={
          compact
            ? "flex items-center justify-between gap-3 lg:flex-col lg:items-start"
            : "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-x-6"
        }
      >
        <div className="min-w-0 flex-1">
          <p className="font-inter text-caption text-ink-muted">
            Submissions
          </p>
          <p className="mt-1.5 font-inter text-small text-ink-soft">
            {closed
              ? "Submissions are closed"
              : `Submissions close ${deadlineLabel(new Date(closeAt))}`}
          </p>
        </div>

        <div className="min-w-0">
          <p
            aria-hidden="true"
            className={`font-inter tabular-nums font-semibold leading-none break-normal ${
              compact ? "text-title lg:text-display" : "text-display sm:text-display-sm"
            } ${styles.digits} ${
              pulsing ? "motion-safe:animate-pulse" : ""
            }`}
          >
            {formatRemaining(closed ? 0 : remaining)}
          </p>
          <p className="mt-1.5 font-inter text-caption text-ink-muted">
            {closed ? "submissions are closed" : "left to submit"}
          </p>
        </div>
      </div>

      {/* Minute-resolution, so a screen reader is not read a new number every
          second. The string only changes about once a minute, so React leaves
          the live region untouched in between. */}
      <span aria-live="polite" className="sr-only">
        {describeRemaining(closed ? 0 : remaining)}
      </span>
    </section>
  );
}
