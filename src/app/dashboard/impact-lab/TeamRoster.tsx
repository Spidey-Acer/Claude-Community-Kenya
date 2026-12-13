"use client";

import { useState } from "react";
import { useReducedMotion } from "framer-motion";
import { UserPlus, UserMinus, Search, Loader2 } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf-client";
import type { TeamMemberView } from "@/lib/impact-lab/teams/member";
import { UsSelect } from "@/components/uistacks/UsSelect";

type SearchHit =
  | { kind: "participant"; id: string; fullName: string; onTeam: string | null; checkedIn: boolean }
  | { kind: "account"; userId: string; fullName: string; checkedIn: boolean };

/**
 * Roster self-service for a team.
 *
 * Groups shifted on the night — people moved tables, some never arrived — so
 * any member can add whoever is actually sitting with them and drop a no-show,
 * without queueing at the check-in desk. The server resolves the caller's team
 * from their session, so this can only ever edit your own team.
 */
export function TeamRoster({
  members,
  onChanged,
  cohort,
  rosterLocked = false,
}: {
  members: TeamMemberView[];
  onChanged: () => void;
  /** The team's event — appended as `?cohort=` on every fetch. */
  cohort?: string;
  /**
   * True once an organiser has run "Finalize teams" for this run. Hides the
   * add/drop controls below — the server refuses them with 423 regardless,
   * this just stops the UI from inviting an action it will reject.
   */
  rosterLocked?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const cohortQuery = cohort ? `?cohort=${encodeURIComponent(cohort)}` : "";
  const cohortSearchParam = cohort ? `&cohort=${encodeURIComponent(cohort)}` : "";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Teammate selected in the hand-over control. "" until the leader picks. */
  const [handoverTo, setHandoverTo] = useState("");
  /** Teammate whose remove control is showing its "are you sure?" step. */
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  async function runSearch(value: string) {
    setQuery(value);
    setError(null);
    if (value.trim().length < 2) {
      setHits([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `/api/impact-lab/team/search?q=${encodeURIComponent(value.trim())}${cohortSearchParam}`
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Search failed. Try again.");
        setHits([]);
        return;
      }
      setHits(json.results as SearchHit[]);
    } catch {
      setError("Search failed. Check your connection.");
      setHits([]);
    } finally {
      setSearching(false);
    }
  }

  async function mutate(
    body: { participantId: string } | { userId: string },
    method: "POST" | "DELETE"
  ) {
    const busyKey = "participantId" in body ? body.participantId : body.userId;
    setBusyId(busyKey);
    setConfirmingId(null);
    setError(null);
    setNotice(null);
    setWarning(null);
    try {
      const res = await fetch(`/api/impact-lab/team/roster${cohortQuery}`, {
        method,
        headers: await csrfHeaders(),
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "That did not work. Try again.");
        return;
      }
      setNotice(json.message ?? "Team updated.");
      setWarning(json.warning ?? null);
      setQuery("");
      setHits([]);
      onChanged();
    } catch {
      setError("That did not work. Check your connection.");
    } finally {
      setBusyId(null);
    }
  }

  const memberIds = new Set(members.map((m) => m.id));
  const leader = members.find((m) => m.isLeader) ?? null;
  const iAmLeader = leader?.isSelf ?? false;
  const teammates = members.filter((m) => !m.isSelf);

  /**
   * Claim the leader role (no argument) or hand it to a teammate.
   *
   * Claimed once, then handed over: the leader presents, organisers chase
   * them, and they own the team's track change. An open take-over let a
   * second person seize a role somebody was already acting on, so the server
   * refuses it and only the sitting leader can name a successor.
   */
  async function setLeader(participantId?: string) {
    setBusyId("leader");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/impact-lab/team/leader${cohortQuery}`, {
        method: "POST",
        headers: await csrfHeaders(),
        ...(participantId ? { body: JSON.stringify({ participantId }) } : {}),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "That did not work. Try again.");
        return;
      }
      setNotice(json.message ?? "Team leader updated.");
      setHandoverTo("");
      onChanged();
    } catch {
      setError("That did not work. Check your connection.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-[var(--dash-line)] bg-[var(--dash-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm uppercase tracking-wider text-ink">
            Fix your team
          </h3>
          <p className="mt-1 text-sm text-ink-muted">
            Add whoever is actually sitting with you, or drop someone who never
            showed up.
          </p>
        </div>
        {!rosterLocked && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg border border-[var(--dash-line)] px-3 py-2 text-xs uppercase tracking-wider text-ink-soft transition-colors hover:border-clay/40 hover:text-clay"
            aria-expanded={open}
          >
            {open ? "Done" : "Edit team"}
          </button>
        )}
      </div>

      {rosterLocked && (
        <p
          role="status"
          className="mt-3 rounded-lg border border-clay/30 bg-clay/10 px-3 py-2 text-sm text-clay"
        >
          Teams are locked. See the desk to change a team.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--dash-line)] pt-4">
        <span className="text-xs uppercase tracking-wider text-ink-muted">
          Team leader
        </span>
        {leader ? (
          <span className="rounded border border-clay/30 bg-clay/10 px-2.5 py-1 text-xs text-clay">
            {leader.isSelf ? "You" : leader.fullName}
          </span>
        ) : (
          <span className="text-sm text-ink-muted">Nobody yet</span>
        )}
        {/* Unclaimed: anyone may take it. Claimed by somebody else: no
            control at all — the role only moves when its holder hands it
            over, so a button here would only produce a refusal. */}
        {!leader && (
          <button
            type="button"
            onClick={() => setLeader()}
            disabled={busyId === "leader"}
            className="rounded-lg border border-[var(--dash-line)] px-3 py-1.5 text-xs uppercase tracking-wider text-ink-soft transition-colors hover:border-clay/40 hover:text-clay disabled:opacity-50"
          >
            {busyId === "leader" ? "Saving…" : "I'll be team leader"}
          </button>
        )}
        {iAmLeader && teammates.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="leader-handover" className="sr-only">
              Hand leadership to a teammate
            </label>
            <UsSelect
              id="leader-handover"
              value={handoverTo}
              onChange={(e) => setHandoverTo(e.target.value)}
              className="rounded-lg border border-[var(--dash-line)] bg-[var(--dash-canvas)] px-2.5 py-1.5 text-xs text-ink focus:border-clay focus:outline-none"
            >
              <option value="">Hand over to…</option>
              {teammates.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </UsSelect>
            <button
              type="button"
              onClick={() => setLeader(handoverTo)}
              disabled={!handoverTo || busyId === "leader"}
              className="rounded-lg border border-[var(--dash-line)] px-3 py-1.5 text-xs uppercase tracking-wider text-ink-soft transition-colors hover:border-clay/40 hover:text-clay disabled:opacity-50"
            >
              {busyId === "leader" ? "Saving…" : "Hand over"}
            </button>
          </div>
        )}
      </div>

      {open && !rosterLocked && (
        <div className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="roster-search"
              className="text-xs uppercase tracking-wider text-ink-muted"
            >
              Search everyone registered
            </label>
            <div className="relative mt-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="roster-search"
                type="text"
                value={query}
                onChange={(e) => runSearch(e.target.value)}
                placeholder="Type at least two letters of their name"
                autoComplete="off"
                className="w-full rounded-lg border border-[var(--dash-line)] bg-[var(--dash-canvas)] py-2.5 pl-9 pr-3 text-base sm:text-sm text-ink placeholder:text-ink-muted focus:border-clay focus:outline-none"
              />
              {searching && (
                <Loader2
                  className={`absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted ${
                    reduceMotion ? "" : "animate-spin"
                  }`}
                  aria-hidden="true"
                />
              )}
            </div>

            {hits.length > 0 && (
              <ul className="mt-3 divide-y divide-[var(--dash-line)] overflow-hidden rounded-lg border border-[var(--dash-line)]">
                {hits.map((hit) => {
                  const key = hit.kind === "participant" ? hit.id : hit.userId;
                  const already = hit.kind === "participant" && memberIds.has(hit.id);
                  return (
                    <li
                      key={key}
                      className="flex items-center justify-between gap-3 bg-[var(--dash-canvas)] px-3 py-2.5"
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 truncate text-sm text-ink">
                          {hit.fullName}
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] uppercase tracking-wider ${
                              hit.checkedIn
                                ? "bg-clay/10 text-clay"
                                : "bg-[var(--dash-canvas)] text-ink-muted"
                            }`}
                          >
                            {hit.checkedIn ? "in the room" : "not checked in"}
                          </span>
                        </span>
                        {hit.kind === "participant" && hit.onTeam && !already && (
                          <span className="block text-xs text-clay">
                            Currently on {hit.onTeam}. Adding moves them here
                          </span>
                        )}
                        {hit.kind === "account" && (
                          <span className="block text-xs text-ink-muted">
                            Has an account, not on the roster yet
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={already || busyId === key}
                        onClick={() =>
                          mutate(
                            hit.kind === "participant"
                              ? { participantId: hit.id }
                              : { userId: hit.userId },
                            "POST"
                          )
                        }
                        className="shrink-0 rounded-md border border-clay/30 bg-clay/10 px-2.5 py-1.5 text-[11px] uppercase tracking-wider text-clay transition-colors hover:bg-clay/20 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {already ? (
                          "on your team"
                        ) : (
                          <>
                            <UserPlus className="mr-1 inline h-3 w-3" aria-hidden="true" />
                            add
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {query.trim().length >= 2 && !searching && hits.length === 0 && (
              <p className="mt-3 text-sm text-ink-muted">
                Nobody registered matches that name.
              </p>
            )}
            <p className="mt-2 text-xs text-ink-muted">
              Adding someone who has not checked in keeps their seat for them.
            </p>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wider text-ink-muted">
              Remove a no-show
            </p>
            <ul className="mt-2 space-y-2">
              {members
                .filter((m) => !m.isSelf)
                .map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[var(--dash-line)] bg-[var(--dash-canvas)] px-3 py-2.5"
                  >
                    <span className="min-w-0 truncate text-sm text-ink">
                      {m.fullName}
                      {!m.checkedIn && (
                        <span className="ml-2 text-xs text-clay">not checked in</span>
                      )}
                    </span>
                    {m.checkedIn ? null : confirmingId === m.id ? (
                      <div className="flex min-w-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
                        <span className="text-xs text-ink-soft">
                          Remove {m.fullName.trim().split(/\s+/)[0]}? They lose this team and
                          its submission.
                        </span>
                        <span className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() => mutate({ participantId: m.id }, "DELETE")}
                            className="rounded-md border border-error/30 bg-error/10 px-2.5 py-1.5 text-[11px] uppercase tracking-wider text-error transition-colors hover:bg-error/20 disabled:opacity-40"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            className="rounded-md border border-[var(--dash-line)] px-2.5 py-1.5 text-[11px] uppercase tracking-wider text-ink-soft transition-colors hover:border-clay/40 hover:text-clay"
                          >
                            Cancel
                          </button>
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => setConfirmingId(m.id)}
                        className="shrink-0 rounded-md border border-error/30 bg-error/10 px-2.5 py-1.5 text-[11px] uppercase tracking-wider text-error transition-colors hover:bg-error/20 disabled:opacity-40"
                      >
                        <UserMinus className="mr-1 inline h-3 w-3" aria-hidden="true" />
                        remove
                      </button>
                    )}
                  </li>
                ))}
            </ul>
            <p className="mt-2 text-xs text-ink-muted">
              You can only remove someone who has not checked in. You cannot
              remove yourself. If you have moved tables, ask your new team to add
              you. That moves you across.
            </p>
          </div>

          {notice && (
            <p role="status" className="text-sm text-clay">
              {notice}
            </p>
          )}
          {warning && (
            <p role="status" className="text-sm text-clay">
              {warning}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
