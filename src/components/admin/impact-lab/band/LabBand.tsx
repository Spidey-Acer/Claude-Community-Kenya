"use client"

/**
 * The band over the Impact Lab tabs. It waits for its figures on its own: it
 * takes a promise and never suspends, so no tab or address change waits for it.
 */
import { useEffect, useState, useSyncExternalStore, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ChartColumn } from "lucide-react"
import { Band, BandItem } from "@/components/admin/ui/Band"
import { AreaTrend } from "@/components/admin/ui/instruments/AreaTrend"
import { RingGauge } from "@/components/admin/ui/instruments/RingGauge"
import { StageFlow } from "@/components/admin/ui/instruments/StageFlow"
import type { LabBandData } from "./band-data"
import { flow, hourSentence } from "./band-math"

const KEY = "cck-impact-lab-band"
const TIME = new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const isOpen = () => {
  const kept = window.localStorage.getItem(KEY)
  return kept ? kept === "open" : window.matchMedia("(min-width: 768px)").matches
}

/** Folded on the first paint; then as last left, else open on anything wider than a phone. */
export function useBandFold() {
  const open = useSyncExternalStore(subscribe, isOpen, () => false)
  const toggle = () => {
    window.localStorage.setItem(KEY, open ? "folded" : "open")
    listeners.forEach((listener) => listener())
  }
  return { open, toggle }
}

/** Sits in the header row, so a folded band takes no height of its own. */
export function BandToggle({ open, toggle }: { open: boolean; toggle: () => void }) {
  return (
    <button type="button" className="adm-btn shrink-0" data-icon aria-expanded={open} aria-label={open ? "Hide figures" : "Show figures"} onClick={toggle}>
      <ChartColumn size={16} aria-hidden="true" />
    </button>
  )
}

export function LabBand({ data, cohort, open }: { data: Promise<LabBandData | null>; cohort: string; open: boolean }) {
  const router = useRouter()
  const [reading, startReading] = useTransition()
  const [held, setHeld] = useState<LabBandData | null>()

  useEffect(() => {
    let live = true
    data.then(
      (value) => live && setHeld(value),
      () => live && setHeld(null),
    )
    return () => {
      live = false
    }
  }, [data])

  if (!open || held === null) return null
  // Another event's figures are never shown under this one's name.
  if (!held || held.cohort !== cohort) return <p className="adm-none" role="status">Reading the figures</p>

  const { people, entries, scored, hours, solo } = held
  const registered = people.ok ? people.value.registered : 0
  const checkedIn = people.ok ? people.value.checkedIn : 0
  const few = !people.ok || registered > 1 ? null : registered ? `1 registered, ${checkedIn ? "checked in" : "not checked in"}.` : "No one is registered yet."
  const night = people.ok && entries.ok && scored.ok

  return (
    <div className="grid min-w-0 gap-1">
      <Band label="The night at a glance">
        <BandItem title="The night so far" wide failed={night ? undefined : "The night's counts"} sparse={few}>
          {night && <StageFlow label="From registered to scored" stages={flow(solo, registered, checkedIn, entries.value, scored.value)} />}
        </BandItem>
        <BandItem title="Check-in" failed={people.ok ? undefined : "The check-in count"} sparse={few}>
          {people.ok && <RingGauge label="Checked in" value={checkedIn} max={registered} />}
        </BandItem>
        {hours && (
          <BandItem title="Entries by hour" failed={hours.ok ? undefined : "The entries"} sparse={hours.ok ? hourSentence(hours.value) : null}>
            {hours.ok && <AreaTrend label="Entries by hour" unit="entries" points={hours.value} />}
          </BandItem>
        )}
      </Band>
      <p className="adm-row-sub flex items-center justify-end gap-2">
        As of {TIME.format(new Date(held.readAt))}
        <button type="button" className="adm-link cursor-pointer border-0 bg-transparent" disabled={reading} onClick={() => startReading(() => router.refresh())}>
          Refresh
        </button>
      </p>
    </div>
  )
}
