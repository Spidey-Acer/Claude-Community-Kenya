"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Loader2, UserCheck, UserX } from "lucide-react"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { findAtDoor, type DoorFilter } from "./checkinSearch"
import { apiGet, apiSend } from "./api"
import { ShowMore, useSteps } from "./ShowMore"
import { TeamLookup } from "./TeamLookup"
import type { ParticipantRow } from "./types"

interface CheckInTabProps {
  cohort: string
}

/**
 * Door check-in list for organisers. Optimized for speed on a phone: search,
 * one tap to toggle, and a running count — not the full participant editor.
 */
export function CheckInTab({ cohort }: CheckInTabProps) {
  const [participants, setParticipants] = useState<ParticipantRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  // A set: at a queue the next tap lands before the last request returns.
  const [toggling, setToggling] = useState<ReadonlySet<string>>(new Set())
  const [filter, setFilter] = useState<DoorFilter>("all")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setParticipants(await apiGet<ParticipantRow[]>(`/api/admin/impact-lab/participants?cohort=${cohort}`))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => { void load() }, [load])

  async function toggle(p: ParticipantRow) {
    setToggling((prev) => new Set(prev).add(p.id))
    setError(null)
    const nextCheckedIn = !p.checkedInAt
    try {
      const updated = await apiSend<ParticipantRow>(
        `/api/admin/impact-lab/participants/${p.id}/check-in`,
        "PATCH",
        { checkedIn: nextCheckedIn }
      )
      setParticipants((prev) => prev.map((row) => (row.id === updated.id ? updated : row)))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update check-in")
    } finally {
      setToggling((prev) => {
        const next = new Set(prev)
        next.delete(p.id)
        return next
      })
    }
  }

  const checkedInCount = useMemo(
    () => participants.filter((p) => p.checkedInAt).length,
    [participants]
  )

  const filtered = useMemo(() => findAtDoor(participants, search, filter), [participants, search, filter])
  const steps = useSteps(filtered, `${filter} ${search}`)

  const chips: { key: DoorFilter; label: string }[] = [
    { key: "all", label: "Everyone" },
    { key: "waiting", label: `Not here ${participants.length - checkedInCount}` },
    { key: "here", label: `Here ${checkedInCount}` },
  ]

  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--adm-text-2)]">
        <span className="lab-count">{checkedInCount}</span> of {participants.length} checked in
      </p>

      <input
        className="adm-input"
        type="search"
        data-page-search
        aria-label="Search by name, email or phone"
        placeholder="Name, email or phone"
        autoComplete="off"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="lab-chips" role="group" aria-label="Show">
        {chips.map((c) => (
          <button key={c.key} type="button" className="adm-btn" aria-pressed={filter === c.key} onClick={() => setFilter(c.key)}>
            {c.label}
          </button>
        ))}
      </div>

      {error && participants.length > 0 && (
        <p role="alert" className="text-sm text-[var(--adm-fail)]">{error}</p>
      )}

      <div className="rounded border border-[var(--adm-line)] bg-[var(--adm-l1)]">
        {loading ? (
          <div className="p-8 text-center" role="status" aria-label="Loading">
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
          </div>
        ) : error && participants.length === 0 ? (
          <EmptyState kind="failed" message={error} onRetry={() => void load()} />
        ) : participants.length === 0 ? (
          <EmptyState message="Nobody is on the list yet. Add or import people under Before." />
        ) : filtered.length === 0 ? (
          <EmptyState kind="nomatch" message="Nobody matches. Try part of a name, or add them under Build, Teams." />
        ) : (
          <ul>
            {steps.visible.map((p) => {
              const checkedIn = Boolean(p.checkedInAt)
              const busy = toggling.has(p.id)
              return (
                <li key={p.id} className="lab-door">
                  <div>
                    <strong>{p.fullName}</strong>
                    <small>{p.email} · {p.primaryRole}</small>
                  </div>
                  <button
                    type="button"
                    className="adm-btn"
                    onClick={() => toggle(p)}
                    disabled={busy}
                    aria-pressed={checkedIn}
                    aria-label={checkedIn ? `Check out ${p.fullName}` : `Check in ${p.fullName}`}
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : checkedIn ? (
                      <UserCheck className="h-4 w-4" />
                    ) : (
                      <UserX className="h-4 w-4" />
                    )}
                    {checkedIn ? "Here" : "Check in"}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <ShowMore {...steps} />

      <TeamLookup cohort={cohort} />
    </div>
  )
}
