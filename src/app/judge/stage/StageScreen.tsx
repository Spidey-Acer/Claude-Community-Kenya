"use client";

import { useEffect, useState } from "react";
import { clockLabel, segmentAt, type PitchSegment } from "@/lib/impact-lab/event-format";

interface Person {
  name: string;
  projectName: string | null;
}

interface StageState {
  timer: { startedAt: string; seconds: number; serverNow: string } | null;
  current: Person | null;
  next: Person | null;
  position: number | null;
  total: number;
}

const POLL_MS = 1500;
const TICK_MS = 200;
const RED_AT_SECONDS = 10;

/**
 * The room's clock. Derived from the server's start time on every tick, never
 * counted locally, so a missed poll or a sleepy laptop cannot make it drift
 * from the judges' phones. If the connection drops it keeps counting from the
 * last known start and says it is offline.
 */
export function StageScreen({
  cohort,
  pitchSeconds,
  segments,
}: {
  cohort: string;
  pitchSeconds: number;
  segments: readonly PitchSegment[];
}) {
  const [stage, setStage] = useState<StageState | null>(null);
  const [offsetMs, setOffsetMs] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    async function poll() {
      try {
        const response = await fetch(`/api/impact-lab/stage?cohort=${encodeURIComponent(cohort)}`);
        const json = await response.json();
        if (!live) return;
        if (!response.ok || !json.success) {
          setProblem(
            response.status === 401 || response.status === 403
              ? "Sign in at /judge or /admin on this laptop first, then reload."
              : "Could not refresh. Trying again."
          );
          return;
        }
        setStage(json as StageState);
        if (json.timer) setOffsetMs(new Date(json.timer.serverNow).getTime() - Date.now());
        setProblem(null);
      } catch {
        if (live) setProblem("Offline. The clock is still right.");
      }
    }
    void poll();
    const polling = setInterval(() => void poll(), POLL_MS);
    const ticking = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => {
      live = false;
      clearInterval(polling);
      clearInterval(ticking);
    };
  }, [cohort]);

  const timer = stage?.timer ?? null;
  const total = timer?.seconds ?? pitchSeconds;
  const elapsed = timer ? Math.max(0, (now + offsetMs - new Date(timer.startedAt).getTime()) / 1000) : 0;
  const remaining = Math.max(0, Math.ceil(total - elapsed));
  const isOver = timer !== null && remaining === 0;
  // The steps only describe a full-length pitch. Someone starting a longer
  // clock gets the plain countdown rather than steps that end early.
  const steps = total === pitchSeconds ? segments : [];
  const active = timer && !isOver ? segmentAt(steps, elapsed) : null;

  const tone = isOver || (timer && remaining <= RED_AT_SECONDS) ? "text-red" : "text-green-primary";

  return (
    <main className="flex min-h-screen flex-col justify-between gap-8 bg-bg-primary p-8 lg:p-14">
      <header className="flex items-baseline justify-between gap-6 font-mono text-xl uppercase tracking-wider text-text-secondary">
        <p>{stage?.position ? `Pitch ${stage.position} of ${stage.total}` : "Finals"}</p>
        {problem && (
          <p role="status" className="text-amber">
            {problem}
          </p>
        )}
      </header>

      <section aria-live="polite">
        {stage?.current ? (
          <>
            <h1 className="break-words font-mono text-5xl font-bold text-text-primary lg:text-7xl">{stage.current.name}</h1>
            {stage.current.projectName && (
              <p className="mt-3 break-words text-3xl text-text-secondary lg:text-4xl">{stage.current.projectName}</p>
            )}
          </>
        ) : (
          <h1 className="font-mono text-5xl font-bold text-text-primary lg:text-7xl">Finals are next</h1>
        )}
      </section>

      <section>
        <p role="timer" className={`font-mono text-[9rem] font-bold leading-none tabular-nums lg:text-[16rem] ${tone}`}>
          {isOver ? "TIME" : clockLabel(timer ? remaining : pitchSeconds)}
        </p>
        {steps.length > 0 && (
          <ol className="mt-6 flex gap-3">
            {steps.map((step, index) => {
              const isActive = active?.index === index;
              const isDone = isOver || (active !== null && index < active.index);
              return (
                <li
                  key={step.label}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex-1 border-t-4 pt-3 font-mono text-lg lg:text-2xl ${
                    isActive
                      ? "border-green-primary text-text-primary"
                      : isDone
                        ? "border-green-primary/40 text-text-dim"
                        : "border-border-default text-text-dim"
                  }`}
                >
                  <span className="block">{step.label}</span>
                  <span className="block tabular-nums">
                    {isActive && active ? Math.ceil(active.remaining) : step.seconds}s
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <footer className="min-h-10 font-mono text-2xl text-text-secondary lg:text-3xl">
        {stage?.next ? <p>Next up: {stage.next.name}</p> : null}
      </footer>
    </main>
  );
}
