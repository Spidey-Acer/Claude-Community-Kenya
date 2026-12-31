"use client";

/**
 * The New Year countdown: a clock on a kanga until midnight in Nairobi, when the
 * cloth tears into confetti and the year appears behind it. One page serves the
 * projector, phones, and whoever opens it after midnight. It makes no sound.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Maximize, Minimize, PartyPopper } from "lucide-react";
import { GlobeMark } from "@/components/karibu/GlobeMark";
import { LAST_SECONDS, NEW_YEAR, visitorsMidnight, type Countdown } from "@/lib/new-year/new-year";
import { printYear } from "@/lib/new-year/paint";
import { NewYearCloth } from "./NewYearCloth";
import { useNewYearClock } from "./useNewYearClock";
import { useFullscreen, useScreenAwake } from "./useStageScreen";
import styles from "./NewYear.module.css";

/** Phones may sleep before this. From here on, nobody should have to wake one. */
const STAY_AWAKE_SECONDS = 10 * 60;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
function onMotionChange(change: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}
const never = () => () => {};

const pad = (n: number) => String(n).padStart(2, "0");
const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** Said aloud by a screen reader at these moments only, not every second. */
function announcement({ left }: Countdown): string {
  if (left === 0) return `Happy New Year. It is ${NEW_YEAR} in Kenya.`;
  if (left <= LAST_SECONDS) return `${LAST_SECONDS} seconds to midnight.`;
  // Each stands for a short while only, so a visitor who arrives later is not told an old time.
  if (left <= 60 && left > 40) return "One minute to midnight.";
  if (left <= 600 && left > 580) return "Ten minutes to midnight.";
  return "";
}

/** Two figures that hold still: this face's digits differ in width, so each has a cell of its own. */
function Figures({ value, unit }: { value: number; unit: string }) {
  return (
    <span className={styles.unit}>
      <span className={styles.figures}>
        {[...pad(value)].map((digit, i) => <span key={i}>{digit}</span>)}
      </span>
      <span className={styles.unitName}>{unit}</span>
    </span>
  );
}

function Clock({ time }: { time: Countdown }) {
  const { hours, minutes, seconds, left } = time;
  if (left <= LAST_SECONDS) {
    return (
      <p role="timer" aria-label={count(left, "second")} className={styles.last}>
        <span key={left} aria-hidden="true">{left}</span>
      </p>
    );
  }
  return (
    <>
      <h1 className={styles.title}>{NEW_YEAR} starts in</h1>
      <div role="timer" aria-label={`${count(hours, "hour")}, ${count(minutes, "minute")}`} className={styles.clock}>
        <Figures value={hours} unit="hours" />
        <Figures value={minutes} unit="minutes" />
        <Figures value={seconds} unit="seconds" />
      </div>
    </>
  );
}

/** The year in the community's print. The figures are plain cream until the print is ready. */
function Year() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.style.setProperty("--print", `url(${printYear(1600, 540)})`);
      el.dataset.printed = "true";
    } catch (error) {
      console.info("New Year print off:", error);
    }
  }, []);
  const [century, year] = [String(NEW_YEAR).slice(0, 2), String(NEW_YEAR).slice(2)];
  return (
    <span ref={ref} aria-hidden="true" className={styles.year}>
      <span>{century}</span>
      <span>{year}</span>
    </span>
  );
}

type Props = { serverNow: number; rehearse: number | null; wishesOpen: boolean };

export function NewYearCountdown({ serverNow, rehearse, wishesOpen }: Props) {
  const time = useNewYearClock(serverNow, rehearse);
  const arrived = time.left === 0;
  // Fixed on the first render: someone who opens the page on New Year's Day gets confetti, not a torn clock.
  const [sawClock] = useState(!arrived);
  const [throws, setThrows] = useState(0);
  const still = useSyncExternalStore(onMotionChange, () => window.matchMedia(REDUCED_MOTION).matches, () => false);
  const theirs = useSyncExternalStore(never, () => visitorsMidnight(), () => null);
  const fullscreen = useFullscreen();
  useScreenAwake(!arrived && (fullscreen.on || time.left <= STAY_AWAKE_SECONDS));

  return (
    <main className={`karibu ${styles.stage}`} data-arrived={arrived || undefined} data-last={(!arrived && time.left <= LAST_SECONDS) || undefined}>
      {arrived && (
        <div className={styles.night} data-burst={sawClock || undefined}>
          <h1 className={styles.greeting}>
            <span className={styles.happy}>Happy New Year<span className="sr-only"> {NEW_YEAR}</span></span>
            <Year />
          </h1>
          <p className={styles.saying} lang="sw">Heri ya Mwaka Mpya</p>
          {!still && (
            <button type="button" className={styles.again} onClick={() => setThrows((n) => n + 1)}>
              <PartyPopper aria-hidden="true" /> More confetti
            </button>
          )}
        </div>
      )}
      <NewYearCloth burst={arrived} throws={throws} sawClock={sawClock} still={still} secondsLeft={time.left} />
      {!arrived && (
        <div className={styles.face}>
          <Clock time={time} />
          {time.left > LAST_SECONDS && (
            <p className={styles.where}>
              Midnight in Nairobi{theirs && <> <span>{theirs} where you are</span></>}
            </p>
          )}
        </div>
      )}
      <div className={styles.bar}>
        <Link href="/" className={styles.home} aria-label="Claude Community Kenya, home">
          <GlobeMark size={28} />
          <span>Claude Community Kenya</span>
        </Link>
        {rehearse !== null && <Link href="/new-year" className={styles.barLink}>End rehearsal</Link>}
        {wishesOpen && <Link href="/new-year/wishes" className={styles.barLink}>Write a wish</Link>}
        {fullscreen.supported && (
          <button type="button" className={styles.full} onClick={fullscreen.toggle} aria-label={fullscreen.on ? "Leave full screen" : "Full screen"}>
            {fullscreen.on ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          </button>
        )}
      </div>
      <p className="sr-only" role="status">{announcement(time)}</p>
    </main>
  );
}
