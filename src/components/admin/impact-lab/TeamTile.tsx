"use client"

/**
 * Presentational tiles for the Teams tab: one per team, plus the "Unassigned"
 * tile. They render state and raise callbacks; TeamsTab owns data and writes.
 */

import { useState } from "react"
import { Plus } from "lucide-react"
import { trackTone } from "@/lib/impact-lab/track-tone"
import { AddPersonForm, type NewPersonDraft } from "./AddPersonForm"
import { REMOVE_OPTION, tableLabel, type PersonView, type TeamView } from "./teamsView"

const SELECT_CLASS =
  "shrink-0 max-w-[9rem] bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded px-1 py-0.5 text-[13px] font-mono text-[var(--adm-text)] disabled:opacity-40"
const TILE_CLASS = "p-3 bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded-lg space-y-2"

/** Callbacks every tile needs; `toTeamId` null removes the person from their team. */
export interface TileActions {
  onMove: (participantId: string, toTeamId: string | null) => Promise<void>
  onCreateAndPlace: (teamId: string, draft: NewPersonDraft) => Promise<void>
}

interface MemberRowProps {
  person: PersonView | undefined
  personId: string
  /** Teams this person could move to (the current team excluded). */
  targets: TeamView[]
  /** Unassigned people get "Place on team" and no remove option. */
  placing: boolean
  readOnly: boolean
  disabled: boolean
  onMove: TileActions["onMove"]
}

/** One person: name, role, check-in dot and the compact move select. */
function MemberRow({ person, personId, targets, placing, readOnly, disabled, onMove }: MemberRowProps) {
  const name = person?.fullName ?? personId
  const checkedIn = Boolean(person?.checkedInAt)
  return (
    <li className="flex items-center justify-between gap-2 text-[13px] font-mono text-[var(--adm-text-2)]">
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <span
          role="img"
          aria-label={checkedIn ? "Checked in" : "Not checked in"}
          className={`h-2 w-2 shrink-0 rounded-full ${checkedIn ? "bg-[var(--adm-go)]" : "bg-[var(--adm-l3)]"}`}
        />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <span className="block font-sans text-sm text-[var(--adm-text)]">{name}</span>
        {person?.primaryRole && <span className="block text-[var(--adm-muted)]">{person.primaryRole}</span>}
        </span>
      </span>
      {!readOnly && (
        <select
          aria-label={placing ? `Place ${name} on a team` : `Move ${name}`}
          value=""
          disabled={disabled}
          onChange={(e) => {
            const value = e.target.value
            // The parent already surfaces a failed move in its error banner.
            onMove(personId, value === REMOVE_OPTION ? null : value).catch(() => undefined)
          }}
          className={SELECT_CLASS}
        >
          <option value="">{placing ? "Place on team…" : "Move…"}</option>
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {placing ? t.name : `Move to ${t.name}`}
            </option>
          ))}
          {!placing && <option value={REMOVE_OPTION}>Remove from team</option>}
        </select>
      )}
    </li>
  )
}

interface TeamTileProps extends TileActions {
  team: TeamView
  /** Member ids to show (after the name filter); the count still uses the full roster. */
  visibleMemberIds: string[]
  people: Map<string, PersonView>
  allTeams: TeamView[]
  unassigned: PersonView[]
  maxTeamSize: number
  readOnly: boolean
  disabled: boolean
}

/** One team: header pills, member rows and the inline add-person form. */
export function TeamTile(props: TeamTileProps) {
  const { team, visibleMemberIds, people, allTeams, unassigned, maxTeamSize, readOnly, disabled } = props
  const [adding, setAdding] = useState(false)
  const table = tableLabel(team.table)
  const targets = allTeams.filter((t) => t.id !== team.id)

  return (
    <section aria-label={team.name} className={TILE_CLASS}>
      <header className="flex flex-wrap items-center gap-1.5">
        <h3 className="text-[13px] font-mono text-[var(--adm-text)]">{team.name}</h3>
        {table && (
          <span className="rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] px-1.5 py-0.5 text-[13px] font-mono text-[var(--adm-wait)]">
            {table}
          </span>
        )}
        {team.trackKey && (
          <span className={`rounded border px-1.5 py-0.5 text-[13px] font-mono ${trackTone(team.trackKey).pill}`}>
            {team.trackKey}
          </span>
        )}
        <span className="ml-auto text-[13px] font-mono text-[var(--adm-muted)]">
          {team.memberIds.length}/{maxTeamSize}
        </span>
      </header>

      <ul className="space-y-1">
        {visibleMemberIds.map((id) => (
          <MemberRow
            key={id}
            personId={id}
            person={people.get(id)}
            targets={targets}
            placing={false}
            readOnly={readOnly}
            disabled={disabled}
            onMove={props.onMove}
          />
        ))}
        {team.memberIds.length === 0 && <li className="text-[13px] font-mono text-[var(--adm-muted)]">No members yet</li>}
      </ul>

      {!readOnly && !adding && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          disabled={disabled}
          className="adm-btn"
        >
          <Plus className="h-3 w-3" aria-hidden /> Add person
        </button>
      )}
      {!readOnly && adding && (
        <AddPersonForm
          teamName={team.name}
          unassigned={unassigned}
          disabled={disabled}
          onPlaceExisting={(id) => props.onMove(id, team.id)}
          onCreateAndPlace={(draft) => props.onCreateAndPlace(team.id, draft)}
          onClose={() => setAdding(false)}
        />
      )}
    </section>
  )
}

interface UnassignedTileProps {
  visibleIds: string[]
  people: Map<string, PersonView>
  allTeams: TeamView[]
  readOnly: boolean
  disabled: boolean
  onMove: TileActions["onMove"]
}

/** The people on no team, each with a "place on team" select. */
export function UnassignedTile({ visibleIds, people, allTeams, readOnly, disabled, onMove }: UnassignedTileProps) {
  return (
    <section aria-label="Unassigned" className={`${TILE_CLASS} border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)]`}>
      <h3 className="text-[13px] font-mono text-[var(--adm-wait)]">Unassigned</h3>
      <ul className="space-y-1">
        {visibleIds.map((id) => (
          <MemberRow
            key={id}
            personId={id}
            person={people.get(id)}
            targets={allTeams}
            placing
            readOnly={readOnly}
            disabled={disabled}
            onMove={onMove}
          />
        ))}
        {visibleIds.length === 0 && <li className="text-[13px] font-mono text-[var(--adm-muted)]">Nobody is unassigned</li>}
      </ul>
    </section>
  )
}
