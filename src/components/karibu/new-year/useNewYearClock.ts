"use client";

import { useEffect, useState } from "react";
import { NEW_YEAR_AT, countdownAt, untilNextChange, type Countdown } from "@/lib/new-year/new-year";
import { readServerClock, timeOn, type ClockReading } from "@/lib/new-year/server-clock";

/** Long, because a hall of phones asks at once. The clock drifts a few ms in this time. */
const CHECK_EVERY_MS = 5 * 60 * 1000;
/** When the server could not be reached. */
const RETRY_MS = 15 * 1000;
/** One last check, so that every screen turns on the same second. */
const LAST_CHECK_AT_SECONDS = 45;

/**
 * The countdown on the server's clock. `serverNow` is the server's time when it
 * wrote the page, so the first paint is already right. `rehearse` starts a
 * pretend countdown from that many seconds and never asks for the real time.
 *
 * Once the year has turned it stays turned: a late correction of a few ms must
 * not take "Happy New Year" off the screen again.
 */
export function useNewYearClock(serverNow: number, rehearse: number | null): Countdown {
  const [reading, setReading] = useState(() => countdownAt(rehearse === null ? serverNow : NEW_YEAR_AT - rehearse * 1000));

  useEffect(() => {
    let clock: ClockReading = {
      serverAt: rehearse === null ? serverNow : NEW_YEAR_AT - rehearse * 1000,
      heardAt: performance.now(),
    };
    let ticking: ReturnType<typeof setTimeout> | undefined;
    let checking: ReturnType<typeof setTimeout> | undefined;
    let asking = false;
    let checkedLast = false;
    let ended = false;

    function tick() {
      clearTimeout(ticking);
      const now = timeOn(clock);
      const next = countdownAt(now);
      setReading((shown) => (shown.left === next.left ? shown : next));
      const wait = untilNextChange(now);
      if (wait === null) {
        ended = true;
        clearTimeout(checking);
        return;
      }
      if (!checkedLast && next.left <= LAST_CHECK_AT_SECONDS) {
        checkedLast = true;
        void check();
      }
      ticking = setTimeout(tick, wait);
    }

    async function check() {
      if (rehearse !== null || asking || ended) return;
      asking = true;
      clearTimeout(checking);
      const heard = await readServerClock();
      asking = false;
      if (ended) return;
      if (heard) {
        clock = heard;
        tick();
      }
      checking = setTimeout(check, heard ? CHECK_EVERY_MS : RETRY_MS);
    }

    // A phone in a pocket stops its timers, and some stop performance.now() too.
    function onShow() {
      if (document.hidden || ended) return;
      tick();
      void check();
    }

    ticking = setTimeout(tick, 0);
    void check();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("online", onShow);
    return () => {
      ended = true;
      clearTimeout(ticking);
      clearTimeout(checking);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("online", onShow);
    };
  }, [serverNow, rehearse]);

  return reading;
}
