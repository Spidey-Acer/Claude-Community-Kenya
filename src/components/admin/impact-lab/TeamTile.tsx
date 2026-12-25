"use client"

/**
 * Presentational tiles for the Teams tab: one per team, plus the "Unassigned"
 * tile. They render state and raise callbacks; TeamsTab owns data and writes.
 */

import { useState } from "react"
import { Plus } from "lucide-react"
import { Panel } from "@/components/admin/ui/Panel"
import { AddPersonForm, type NewPersonDraft } from "./AddPersonForm"
import { ShowMore, useSteps } from "./ShowMore"
import { REMOVE_OPTION, tableLabel, type PersonView, type TeamView } from "./teamsView"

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

/** One person: name, role, whether they are here, and the move select. */
function MemberRow({ person, personId, targets, placing, readOnly, disabled, onMove }: MemberRowProps) {
  const name = person?.fullName ?? personId
  const checkedIn = Boolean(person?.checkedInAt)
  return (
    <li className="lab-person">
      <div>
        <strong>{name}</strong>
        <small>
          {person?.primaryRole ? `${person.primaryRole} · ` : ""}
          <span data-tone={checkedIn ? "go" : "done"}>{checkedIn ? "Here" : "Not here"}</span>
        </small>
      </div>
      {!readOnly && (
        <select
          aria-label={placing ? `Place ${name} on a team` : `Move ${name}`}
          value=""
          disabled={disabled}
          onChange={(e) => {
            const value = e.target.value
            // The parent already surfaces a failed move in its error message.
            onMove(personId, value === REMOVE_OPTION ? null : value).catch(() => undefined)
          }}
          className="adm-input"
        >
          <option value="">{placing ? "Place on team" : "Move"}</option>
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
    <Panel title={team.name}>
      <p className="lab-meta">
        {table && <span data-tone="wait">{table}</span>}
        {team.trackKey && <span data-tone="info">{team.trackKey}</span>}
        <span>
          {team.memberIds.length} of {maxTeamSize} seats
        </span>
      </p>

      <ul>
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
        {team.memberIds.length === 0 && <li className="py-2 text-sm text-[var(--adm-muted)]">No members yet</li>}
      </ul>

      {!readOnly && !adding && (
        <button type="button" onClick={() => setAdding(true)} disabled={disabled} className="adm-btn mt-2">
          <Plus className="h-4 w-4" aria-hidden /> Add person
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
    </Panel>
  )
}

interface UnassignedTileProps {
  visibleIds: string[]
  /** The search: a new one starts the list again at its first 25. */
  resetKey: string
  people: Map<string, PersonView>
  allTeams: TeamView[]
  readOnly: boolean
  disabled: boolean
  onMove: TileActions["onMove"]
}

/** The people on no team, each with a "place on team" select. */
export function UnassignedTile({ visibleIds, resetKey, people, allTeams, readOnly, disabled, onMove }: UnassignedTileProps) {
  const steps = useSteps(visibleIds, resetKey)
  return (
    <Panel title="Unassigned">
      <ul>
        {steps.visible.map((id) => (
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
        {visibleIds.length === 0 && <li className="py-2 text-sm text-[var(--adm-muted)]">Nobody is unassigned</li>}
      </ul>
      <ShowMore {...steps} />
    </Panel>
  )
}
