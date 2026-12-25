"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { DataTable, type Column } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { Toast, type ToastMessage } from "@/components/admin/ui/Toast"
import { csrfHeaders } from "@/lib/csrf-client"

export interface ReportItem {
  id: string
  kind: string
  label: string
  href: string | null
  reason: string
  detail: string
  reporter: string
  date: string
  age: string
  heat: "calm" | "wait" | "fail"
}

const COLUMNS: Column[] = [
  { header: "Reported" },
  { header: "Reason", nowrap: true },
  { header: "Waiting", nowrap: true },
  { header: "Detail" },
  { header: "Reporter" },
  { header: "Resolve" },
]

export function ReportsTable({ reports }: { reports: ReportItem[] }) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const dismiss = useCallback(() => setToast(null), [])
  const query = search.trim().toLowerCase()
  const found = reports.filter((r) => `${r.kind} ${r.label} ${r.reason} ${r.detail} ${r.reporter}`.toLowerCase().includes(query))

  async function resolve(id: string, status: "ACTIONED" | "DISMISSED") {
    setBusy(id)
    try {
      const res = await fetch(`/api/admin/reports/${id}`, { method: "PATCH", headers: await csrfHeaders(), body: JSON.stringify({ status }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "The report was not resolved.")
      setToast({ tone: "go", text: status === "ACTIONED" ? "Report marked actioned" : "Report dismissed" })
      router.refresh()
    } catch (err) {
      setToast({ tone: "fail", text: err instanceof Error ? err.message : "The report was not resolved." })
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search reports" onClear={() => setSearch("")} />
      <Panel title={`${found.length} of ${reports.length} open reports`} flush>
        <DataTable
          label="Open reports"
          columns={COLUMNS}
          filtered={query !== ""}
          emptyMessage="No open reports."
          rows={found.map((r) => ({
            id: r.id,
            cells: [
              <span key="target">
                <span className="adm-row-sub block">{r.kind}</span>
                {r.href ? <Link href={r.href} className="break-words">{r.label}</Link> : r.label}
              </span>,
              <span key="reason" data-tone="fail">{r.reason}</span>,
              <span key="age" className="font-mono" data-tone={r.heat === "calm" ? "done" : r.heat} title={r.date}>{r.age}</span>,
              <span key="detail" className="break-words">{r.detail}</span>,
              r.reporter,
              <span key="resolve" className="flex flex-wrap gap-2">
                <button type="button" className="adm-btn" disabled={busy === r.id} onClick={() => resolve(r.id, "ACTIONED")}>Actioned</button>
                <button type="button" className="adm-btn" data-variant="ghost" disabled={busy === r.id} onClick={() => resolve(r.id, "DISMISSED")}>Dismissed</button>
              </span>,
            ],
          }))}
        />
      </Panel>
      <Toast message={toast} onDismiss={dismiss} />
    </>
  )
}
