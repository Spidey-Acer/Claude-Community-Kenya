"use client"

/**
 * Database migrations panel for the settings page: shows which shipped
 * Prisma migration files the database has applied, and applies a pending
 * one after an inline confirm. Talks to /api/admin/db/migrations.
 */
import { useCallback, useEffect, useState } from "react"
import { RefreshCw } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Panel } from "@/components/admin/ui/Panel"
import { csrfHeaders } from "@/lib/csrf-client"

interface Status {
  tableMissing: boolean
  databaseHost: string
  applied?: string[]
  pending?: string[]
  modified?: string[]
  failed?: string[]
}

export function MigrationsPanel() {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await fetch("/api/admin/db/migrations", { cache: "no-store" })
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.error ?? `HTTP ${res.status}`)
      setStatus(json.data as Status)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load")
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function apply(name: string) {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/db/migrations", {
        method: "POST",
        headers: await csrfHeaders(),
        body: JSON.stringify({ names: [name], confirm: "apply" }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.error ?? `HTTP ${res.status}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Apply failed")
    } finally {
      setConfirming(null)
      setBusy(false)
      await load()
    }
  }

  const groups: [string, string[] | undefined, "wait" | "fail" | "done"][] = [
    ["Pending", status?.pending, "wait"],
    ["Failed", status?.failed, "fail"],
    ["Modified", status?.modified, "fail"],
    ["Applied", status?.applied, "done"],
  ]

  return (
    <Panel title="Database migrations">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="adm-row-sub">
            {status ? `Database ${status.databaseHost}` : "Loading status"}
            {status?.tableMissing ? ". No _prisma_migrations table: this database was never migrated by Prisma." : ""}
          </p>
          <button type="button" className="adm-btn" data-variant="ghost" onClick={() => void load()}>
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
        </div>
        {error && <p role="alert" data-tone="fail">{error}</p>}
        {status && !status.tableMissing && groups.map(([label, names, tone]) =>
          names && names.length > 0 ? (
            <details key={label} open={label !== "Applied"}>
              <summary className="min-h-11 cursor-pointer py-2 font-mono text-sm" data-tone={tone}>{label} ({names.length})</summary>
              <ul className="adm-rows">
                {names.map((name) => (
                  <li key={name} className="adm-row">
                    <span className="adm-row-main break-all font-mono text-sm">{name}</span>
                    {label === "Pending" && (
                      <button type="button" className="adm-btn" onClick={() => setConfirming(name)}>Apply</button>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          ) : null
        )}
        {status && !status.tableMissing && groups.every(([, names]) => !names?.length) && (
          <p className="adm-row-sub">No migration files found.</p>
        )}
      </div>
      <ConfirmDialog
        open={confirming !== null}
        title="Apply this migration?"
        description={`This changes the database ${status?.databaseHost ?? ""}. It cannot be undone from here.`}
        goesWith={confirming ? [confirming] : undefined}
        confirmLabel={busy ? "Applying" : "Apply now"}
        danger
        busy={busy}
        onConfirm={() => confirming && void apply(confirming)}
        onCancel={() => setConfirming(null)}
      />
    </Panel>
  )
}
