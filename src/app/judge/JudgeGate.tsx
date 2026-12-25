"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { NightRecord } from "./JudgeBrief";
import { FormAlert } from "@/components/karibu/auth-form";
import { Button, Field, H1, INPUT, LEAD } from "@/components/karibu/kit";
import { EYEBROW } from "./judge-ui";
import { JudgeEventPicker } from "./JudgeEventPicker";

/** One live cohort's sign-in list, as GET /api/impact-lab/judge-roster returns it. */
interface RosterCohort {
  cohort: string;
  eventName: string;
  mode: "open" | "roster";
  judges: { id: string; name: string; title: string }[];
}

/** Option value for the picker — judge ids are unique per run, not globally. */
function optionValue(cohort: string, judgeId: string): string {
  return `${cohort}::${judgeId}`;
}

/**
 * The code door. Once a judge is through, this stays mounted only to own the
 * session — the sign-out it hands down lives in the scoring screen's header,
 * and the scoring screen owns everything else.
 *
 * Two doors, one form. When an organiser has switched a live cohort to roster
 * sign-in, the name field is replaced by a picker of that cohort's published
 * panel, so a judge cannot misspell their way into a second scorecard. Every
 * other case — including the moment before the roster has loaded — is the
 * typed-name form exactly as it was.
 */
export function JudgeGate({
  initialJudge,
  nights,
}: {
  initialJudge: string | null;
  nights?: Record<string, NightRecord>;
}) {
  const router = useRouter();
  const [judge, setJudge] = useState<string | null>(initialJudge);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rosterCohorts, setRosterCohorts] = useState<RosterCohort[]>([]);
  /** The chosen option, `cohort::judgeId`. Empty until a judge picks. */
  const [picked, setPicked] = useState("");

  // Fetched rather than server-rendered: an organiser may publish the panel or
  // flip the mode minutes before judging, by which time this page is already
  // open on the judges' phones. A failed fetch leaves the list empty, which
  // falls back to the typed-name form rather than blocking anyone at the door.
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const res = await fetch("/api/impact-lab/judge-roster");
        const json = await res.json();
        if (!live || !json?.success) return;
        setRosterCohorts(
          (json.cohorts as RosterCohort[]).filter(
            (c) => c.mode === "roster" && c.judges.length > 0
          )
        );
      } catch {
        // Keep the typed-name form; the code still works.
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const useRoster = rosterCohorts.length > 0;

  async function enter(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const [pickedCohort, pickedJudgeId] = picked.split("::");
      const body = useRoster
        ? { judgeId: pickedJudgeId, cohort: pickedCohort, code }
        : { name, code };
      const res = await fetch("/api/impact-lab/judge-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "That did not work.");
        return;
      }
      setJudge(json.judge as string);
      // The server reads the event record only for a signed-in judge.
      router.refresh();
    } catch {
      setError("That did not work. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/impact-lab/judge-access", { method: "DELETE" });
    setJudge(null);
    setName("");
    setCode("");
    setPicked("");
  }

  // Once through the door the picker owns the whole screen, header included:
  // its sticky header carries the judge's name and this sign-out, so a phone
  // never has two stacked headers competing for the top of the viewport.
  if (judge) {
    return <JudgeEventPicker nights={nights} judgeName={judge} onSignOut={() => void signOut()} />;
  }

  return (
    <div className="mx-auto w-full max-w-[420px] px-5 py-10 sm:px-0">
      <p className={EYEBROW}>Impact Lab</p>
      <h1 className={`mt-1 ${H1}`}>Judging</h1>
      <p className={`mt-2 ${LEAD}`}>
        {useRoster
          ? "Find yourself on the list and enter the access code from the organisers."
          : "Enter your name and the access code from the organisers."}
      </p>

      <form onSubmit={enter} className="mt-6 space-y-5">
        {useRoster ? (
          <Field label="Who are you?" hint="Not on the list? Ask an organiser to add you.">
            {(control) => (
              // A native select on purpose: it is the one picker that behaves
              // the same on every phone in the room. Grouped by event only when
              // there is more than one, so a single-event night is a flat list.
              <select
                {...control}
                value={picked}
                onChange={(e) => setPicked(e.target.value)}
                required
                className={INPUT}
              >
                <option value="">Select your name</option>
                {rosterCohorts.length === 1
                  ? rosterCohorts[0].judges.map((entry) => (
                      <option key={entry.id} value={optionValue(rosterCohorts[0].cohort, entry.id)}>
                        {entry.name} — {entry.title}
                      </option>
                    ))
                  : rosterCohorts.map((cohortEntry) => (
                      <optgroup key={cohortEntry.cohort} label={cohortEntry.eventName}>
                        {cohortEntry.judges.map((entry) => (
                          <option
                            key={`${cohortEntry.cohort}-${entry.id}`}
                            value={optionValue(cohortEntry.cohort, entry.id)}
                          >
                            {entry.name} — {entry.title}
                          </option>
                        ))}
                      </optgroup>
                    ))}
              </select>
            )}
          </Field>
        ) : (
          // Identity is the slug of this name, so "Jane D." and "Jane Doe"
          // are two different judges with two separate sets of scores.
          <Field label="Your name" hint="Type your name exactly the same way every time you sign in.">
            {(control) => (
              <input
                {...control}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
                className={INPUT}
              />
            )}
          </Field>
        )}
        <Field label="Access code">
          {(control) => (
            <input
              {...control}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              // Numeric keypad on a phone: judges are standing up, one-handed.
              inputMode="numeric"
              autoComplete="off"
              required
              className={`${INPUT} tracking-[0.4em]`}
            />
          )}
        </Field>

        <FormAlert message={error} />

        <Button type="submit" loading={busy} className="w-full">
          {busy ? "Checking…" : "Start judging"}
        </Button>
      </form>
    </div>
  );
}
