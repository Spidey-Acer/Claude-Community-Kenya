"use client"

import { useState, useTransition } from "react"
import { Field, Select } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar, type SaveState } from "@/components/admin/ui/SaveBar"
import { useUnsavedWarning } from "@/components/admin/use-unsaved-warning"
import { csrfHeaders } from "@/lib/csrf-client"

interface SiteStats {
  discordMembers: number
  whatsappMembers: number
  linkedinMembers: number
  eventsHeld: number
  citiesActive: string[]
  resourceCount: number
  websiteStatus: string
}

export function SiteStatsEditor({ initialStats }: { initialStats: SiteStats }) {
  const [stats, setStats] = useState<SiteStats>(initialStats)
  const [citiesInput, setCitiesInput] = useState(initialStats.citiesActive.join(", "))
  const [isPending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [stored, setStored] = useState({ stats: initialStats, cities: initialStats.citiesActive.join(", ") })
  const dirty = JSON.stringify({ stats, cities: citiesInput }) !== JSON.stringify(stored)
  useUnsavedWarning(dirty)

  function handleSave() {
    setError(null)
    setSaved(false)

    const citiesActive = citiesInput
      .split(",")
      .map(c => c.trim())
      .filter(Boolean)

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/settings/stats", {
          method: "PATCH",
          headers: await csrfHeaders(),
          body: JSON.stringify({ ...stats, citiesActive }),
        })
        const data = await res.json()
        if (!data.success) {
          setError(data.error || "Failed to save")
          return
        }
        setStored({ stats, cities: citiesInput })
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      } catch {
        setError("Network error — please try again")
      }
    })
  }

  const totalMembers = stats.discordMembers + stats.whatsappMembers + stats.linkedinMembers
  const state: SaveState = isPending ? "saving" : error ? "failed" : dirty ? "unsaved" : saved ? "saved" : "clean"
  const count = (key: "discordMembers" | "whatsappMembers" | "linkedinMembers" | "eventsHeld" | "resourceCount", label: string) => (
    <Field
      label={label}
      type="number"
      min={0}
      value={String(stats[key])}
      onChange={(e) => setStats((s) => ({ ...s, [key]: parseInt(e.target.value) || 0 }))}
    />
  )

  return (
    <div className="grid min-w-0 gap-4">
      <Panel title="Community figures">
        <div className="grid gap-4 sm:grid-cols-3">
          {count("discordMembers", "Discord members")}
          {count("whatsappMembers", "WhatsApp members")}
          {count("linkedinMembers", "LinkedIn members")}
          {count("eventsHeld", "Events held")}
          {count("resourceCount", "Resources")}
          <Field label="Cities" help="Separate with commas." value={citiesInput} onChange={(e) => setCitiesInput(e.target.value)} />
          <Select
            label="Website status"
            value={stats.websiteStatus}
            onChange={(e) => setStats((s) => ({ ...s, websiteStatus: e.target.value }))}
            options={[
              { value: "live", label: "Live" },
              { value: "maintenance", label: "Maintenance" },
              { value: "beta", label: "Beta" },
            ]}
          />
        </div>
        <p className="adm-row-sub mt-3">{totalMembers} members across the three platforms.</p>
      </Panel>
      <SaveBar
        state={state}
        detail={error ?? undefined}
        onSave={handleSave}
        onDiscard={() => {
          setStats(stored.stats)
          setCitiesInput(stored.cities)
          setError(null)
        }}
      />
    </div>
  )
}
