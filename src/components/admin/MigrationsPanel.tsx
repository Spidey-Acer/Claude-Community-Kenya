"use client"

/**
 * Database migrations panel for the settings page: shows which shipped
 * Prisma migration files the database has applied, and applies a pending
 * one after an inline confirm. Talks to /api/admin/db/migrations.
 */
import { useCallback, useEffect, useState } from "react"
import { Database, Loader2, RefreshCw } from "lucide-react"
import { csrfHeaders } from "@/lib/csrf-client"

interface Status {
  tableMissing: boolean
  databaseHost: string
  applied?: string[]
  pending?: string[]
  modified?: string[]
  failed?: string[]
}

const ROW = "flex items-center justify-between gap-3 py-1.5 border-b border-border-default last:border-b-0"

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

  const groups: [string, string[] | undefined, string][] = [
    ["Pending", status?.pending, "text-amber"],
    ["Failed", status?.failed, "text-red"],
    ["Modified", status?.modified, "text-red"],
    ["Applied", status?.applied, "text-text-dim"],
  ]

  return (
    <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-cyan" />
          <h2 className="text-sm font-body font-semibold text-text-primary">Database migrations</h2>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1 text-[11px] font-body text-text-dim hover:text-green-primary"
        >
          <RefreshCw className="w-3 h-3" /> Refresh
        </button>
      </div>
      <p className="text-[11px] font-body text-text-dim mb-3">
        {status ? `Database ${status.databaseHost}` : "Loading status"}
        {status?.tableMissing ? ". No _prisma_migrations table: this database was never migrated by Prisma." : ""}
      </p>
      {error && <p className="text-[11px] font-body text-red mb-3">{error}</p>}
      {status && !status.tableMissing && (
        <div className="space-y-3">
          {groups.map(([label, names, color]) =>
            names && names.length > 0 ? (
              <div key={label}>
                <p className={`text-[10px] font-body uppercase tracking-wider mb-1 ${color}`}>
                  {label} ({names.length})
                </p>
                {names.map((name) => (
                  <div key={name} className={ROW}>
                    <span className="text-[11px] font-body text-text-primary break-all">{name}</span>
                    {label === "Pending" &&
                      (confirming === name ? (
                        <span className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void apply(name)}
                            className="text-[11px] font-body px-2 py-1 rounded border border-amber text-amber hover:bg-amber/10 disabled:opacity-50"
                          >
                            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : "Apply now"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirming(null)}
                            className="text-[11px] font-body text-text-dim hover:text-text-primary"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirming(name)}
                          className="shrink-0 text-[11px] font-body px-2 py-1 rounded border border-border-default text-text-primary hover:border-green-primary/40 hover:text-green-primary"
                        >
                          Apply
                        </button>
                      ))}
                  </div>
                ))}
              </div>
            ) : null,
          )}
          {groups.every(([, names]) => !names || names.length === 0) && (
            <p className="text-[11px] font-body text-text-dim">No migration files found.</p>
          )}
        </div>
      )}
    </div>
  )
}
