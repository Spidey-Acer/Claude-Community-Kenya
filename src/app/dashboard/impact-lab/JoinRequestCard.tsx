"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HandHelping, Loader2 } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf-client";
import type { JoinableTeamView, JoinRequestMineView, JoinRequestView } from "@/lib/impact-lab/teams/member";
import { usBody, usCard, usInput, usLabel, usTitle } from "@/components/uistacks/field-classes";
import type { MatchProfileTrack } from "./MatchProfileForm";
import { useVisiblePoll } from "./useVisiblePoll";

/** Either half of GET /api/impact-lab/team/join-request. */
type JoinRequestGetResponse =
  | ({ success: true } & JoinRequestMineView)
  | { success: true; onTeam: true }
  | { success?: false; error?: string };

const POLL_INTERVAL_MS = 30_000;
const NOTE_MAX = 200;

/**
 * Ask to join one named team. The person searches the published teams, filters
 * to their track, and sends the request to that team only.
 */
export function JoinRequestCard({
  cohort,
  tracks = [],
  onPlaced,
}: {
  /** The event these fetches read — appended as `?cohort=` on every call. */
  cohort?: string;
  /** The event's declared tracks, so a card can name the team's track. */
  tracks?: MatchProfileTrack[];
  /** Called once a team has accepted — the parent refetches and swaps this out. */
  onPlaced: () => void;
}) {
  const cohortQuery = cohort ? `?cohort=${encodeURIComponent(cohort)}` : "";
  const [loading, setLoading] = useState(true);
  const [myRequest, setMyRequest] = useState<JoinRequestView | null>(null);
  const [myTrackKey, setMyTrackKey] = useState<string | null>(null);
  const [teams, setTeams] = useState<JoinableTeamView[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"mine" | "all">("mine");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onPlacedRef = useRef(onPlaced);
  useEffect(() => {
    onPlacedRef.current = onPlaced;
  }, [onPlaced]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/impact-lab/team/join-request${cohortQuery}`);
      if (!res.ok) return;
      const json: JoinRequestGetResponse = await res.json();
      if (!json.success) return;
      if (json.onTeam) {
        onPlacedRef.current();
        return;
      }
      setMyRequest(json.myRequest);
      setMyTrackKey(json.myTrackKey);
      setTeams(json.teams ?? []);
    } catch {
      // A failed background refresh must never blank a screen someone is mid-read of.
    } finally {
      setLoading(false);
    }
  }, [cohortQuery]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useVisiblePoll(() => void refresh(), POLL_INTERVAL_MS);

  const trackLabel = (key: string | null) =>
    (key && tracks.find((t) => t.key === key)?.label) || key;

  const mineLabel = trackLabel(myTrackKey);
  const needsTrack = tracks.length > 0 && !myTrackKey;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((team) => {
      if (filter === "mine" && myTrackKey && team.trackKey && team.trackKey !== myTrackKey) return false;
      if (q && !team.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [teams, query, filter, myTrackKey]);

  useEffect(() => {
    if (!selectedId) return;
    document.querySelector(`[data-team-id="${CSS.escape(selectedId)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  async function send(teamId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/impact-lab/team/join-request${cohortQuery}`, {
        method: "POST",
        headers: await csrfHeaders(),
        body: JSON.stringify({ teamId, note: note.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "That did not send. Try again.");
        return;
      }
      setMyRequest(json.request as JoinRequestView);
    } catch {
      setError("That did not send. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/impact-lab/team/join-request${cohortQuery}`, {
        method: "DELETE",
        headers: await csrfHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "That did not work. Try again.");
        return;
      }
      setMyRequest(null);
    } catch {
      setError("That did not work. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const askedName = myRequest?.targetTeamId
    ? teams.find((t) => t.id === myRequest.targetTeamId)?.name
    : null;

  return (
    <section className={usCard} aria-label="Ask to join a team">
      <div className="flex items-start gap-3">
        <HandHelping className="mt-0.5 size-5 shrink-0 text-fg-muted" strokeWidth={1.5} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className={usTitle}>Ask to join a team</h2>

          {loading ? (
            <p className={`mt-2 ${usBody}`} role="status">Checking teams…</p>
          ) : myRequest ? (
            <div className="mt-2 space-y-3">
              <p className={usBody}>
                {askedName ? (
                  <>
                    Your request is with <span className="font-medium text-fg">{askedName}</span>.
                    You will see your team here when they accept.
                  </>
                ) : (
                  <>Your request is open. You will see your team here when someone accepts.</>
                )}
              </p>
              {myRequest.note && (
                <p className="break-words rounded-[12px] bg-subtle px-3 py-2 text-[13px] leading-5 text-fg-muted">
                  {myRequest.note}
                </p>
              )}
              <button
                type="button"
                onClick={() => void withdraw()}
                disabled={busy}
                className="text-sm leading-5 text-fg-muted underline underline-offset-4 transition-colors hover:text-danger-text disabled:opacity-50"
              >
                {busy ? "Working…" : "Withdraw my request"}
              </button>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <p className={usBody}>
                Search for the team name someone gave you, or pick a team in your track.
              </p>

              {needsTrack && (
                <p className="rounded-[12px] bg-select-soft px-3 py-2 text-[13px] leading-5 text-select-text" role="status">
                  Pick your track above first so you only see teams you can join.
                </p>
              )}

              <div>
                <label htmlFor="join-team-search" className={usLabel}>Search teams</label>
                <input
                  id="join-team-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search for a team by name"
                  className={usInput}
                />
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter teams">
                <button
                  type="button"
                  onClick={() => setFilter("mine")}
                  className={filter === "mine" ? "us-btn us-btn-primary" : "us-btn us-btn-secondary"}
                  aria-pressed={filter === "mine"}
                >
                  {mineLabel ? mineLabel : "Your track"}
                </button>
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className={filter === "all" ? "us-btn us-btn-primary" : "us-btn us-btn-secondary"}
                  aria-pressed={filter === "all"}
                >
                  All teams
                </button>
              </div>

              {visible.length === 0 ? (
                <p className="rounded-[12px] bg-subtle px-3 py-2 text-[13px] leading-5 text-fg-muted" role="status">
                  {teams.length === 0
                    ? "No team is open to join yet. Check back once teams are published."
                    : "No team matches that search."}
                </p>
              ) : (
                <ul className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto p-1 pe-3">
                  {visible.map((team) => {
                    const chosen = selectedId === team.id;
                    const label = trackLabel(team.trackKey);
                    return (
                      <li key={team.id} className="shrink-0" data-team-id={team.id}>
                        <div
                          className={
                            chosen
                              ? "rounded-[12px] bg-surface p-4 outline outline-1 outline-offset-0 outline-[var(--select)]"
                              : "rounded-[12px] bg-subtle p-4"
                          }
                        >
                          <div className="flex items-center justify-between gap-4">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium leading-5 text-fg">{team.name}</p>
                              <p className="mt-1 text-[13px] leading-5 text-fg-muted">
                                {label ? `${label} · ` : ""}
                                {team.memberCount} {team.memberCount === 1 ? "member" : "members"}
                                {team.open
                                  ? ` · ${team.spotsLeft} ${team.spotsLeft === 1 ? "spot" : "spots"} left`
                                  : " · Full"}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={!team.open || needsTrack || busy}
                              onClick={() => setSelectedId(chosen ? null : team.id)}
                              className={chosen ? "us-btn us-btn-primary shrink-0" : "us-btn us-btn-secondary shrink-0"}
                            >
                              {team.open ? (chosen ? "Selected" : "Select") : "Full"}
                            </button>
                          </div>
                          {chosen && team.open && !needsTrack && (
                            <div className="mt-4 space-y-3">
                              <div>
                                <label htmlFor="join-request-note" className={usLabel}>
                                  Note for {team.name} (optional)
                                </label>
                                <input
                                  id="join-request-note"
                                  type="text"
                                  value={note}
                                  maxLength={NOTE_MAX}
                                  onChange={(e) => setNote(e.target.value)}
                                  placeholder="One line about what you can build"
                                  className={usInput}
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => void send(team.id)}
                                disabled={busy}
                                className="us-btn us-btn-primary disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                                {busy ? "Sending…" : `Ask to join ${team.name}`}
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 break-words text-[13px] leading-5 text-danger-text">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
