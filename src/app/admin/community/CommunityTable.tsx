"use client"

import { useState } from "react"
import Link from "next/link"
import { DataTable } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { COMMUNITY_STATUS_OPTIONS, COMMUNITY_TYPE_LABELS } from "./labels"

interface Submission {
  id: string
  title: string
  summary: string
  type: string
  status: string
  submitter: string
  event: string
  needs: string[]
  upvotes: number
  comments: number
  date: string
}

export function CommunityTable({ rows, initialType }: { rows: Submission[]; initialType: string }) {
  const [search, setSearch] = useState("")
  const [type, setType] = useState(initialType in COMMUNITY_TYPE_LABELS ? initialType : "")
  const [status, setStatus] = useState("")
  const term = search.trim().toLowerCase()
  const found = rows.filter(
    (r) => (!type || r.type === type) && (!status || r.status === status) && (!term || [r.title, r.summary, r.submitter, r.event].join(" ").toLowerCase().includes(term)),
  )
  const chips = [
    ...(type ? [{ id: "type", label: COMMUNITY_TYPE_LABELS[type], onRemove: () => setType("") }] : []),
    ...(status ? [{ id: "status", label: COMMUNITY_STATUS_OPTIONS.find((o) => o.value === status)!.label, onRemove: () => setStatus("") }] : []),
  ]

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search title or submitter" chips={chips} onClear={() => (setSearch(""), setType(""), setStatus(""))}>
        <select className="adm-input w-auto!" aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {Object.entries(COMMUNITY_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select className="adm-input w-auto!" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {COMMUNITY_STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </FilterBar>
      <p className="text-[13px]" role="status">{found.length} of {rows.length} submissions</p>
      <Panel title="Submissions" flush>
        <DataTable
          label="Community submissions"
          filtered={rows.length > 0}
          emptyMessage="No submissions yet. They appear here when members send them."
          columns={[{ header: "Title" }, { header: "Status" }, { header: "Type" }, { header: "From" }, { header: "Votes", numeric: true, hideOnPhone: true }, { header: "Comments", numeric: true, hideOnPhone: true }, { header: "Sent", nowrap: true }]}
          rows={found.map((r) => ({
            id: r.id,
            href: `/admin/community/${r.id}`,
            cells: [
              <div key="t" className="min-w-0">
                <Link href={`/admin/community/${r.id}`} className="min-h-0!">{r.title}</Link>
                <p className="line-clamp-1 text-[13px]" data-tone="done">{r.summary}</p>
                {r.event && <p className="text-[13px]" data-tone="info">{r.event}</p>}
                {r.needs.length > 0 && <p className="text-[13px]" data-tone="wait">Needs: {r.needs.join(", ")}</p>}
              </div>,
              <StatusBadge key="s" status={r.status} />,
              COMMUNITY_TYPE_LABELS[r.type] ?? r.type,
              r.submitter,
              r.upvotes,
              r.comments,
              r.date,
            ],
          }))}
        />
      </Panel>
    </>
  )
}
