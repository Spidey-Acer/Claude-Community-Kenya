"use client"

import { useState } from "react"
import Link from "next/link"
import { DataTable, type Column } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"

export interface PartnerItem {
  id: string
  name: string
  sector: string
  status: string
  date: string
  /** Set while the application is still new. */
  waiting: { age: string; heat: "calm" | "wait" | "fail" } | null
}

const COLUMNS: Column[] = [
  { header: "Organisation" },
  { header: "Status", nowrap: true },
  { header: "Waiting", nowrap: true },
  { header: "Sector" },
  { header: "Received", nowrap: true, hideOnPhone: true },
]

export function PartnersTable({ partners, emptyMessage }: { partners: PartnerItem[]; emptyMessage: string }) {
  const [search, setSearch] = useState("")
  const query = search.trim().toLowerCase()
  const found = partners.filter((p) => `${p.name} ${p.sector}`.toLowerCase().includes(query))

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search partners" onClear={() => setSearch("")} />
      <Panel title={`${found.length} of ${partners.length} applications`} flush>
        <DataTable
          label="Partner applications"
          columns={COLUMNS}
          filtered={query !== ""}
          emptyMessage={emptyMessage}
          rows={found.map((p) => ({
            id: p.id,
            href: `/admin/partners/${p.id}`,
            cells: [
              <Link key="name" href={`/admin/partners/${p.id}`} className="break-words">{p.name}</Link>,
              <StatusBadge key="status" status={p.status} />,
              p.waiting ? (
                <span key="age" className="font-mono" data-tone={p.waiting.heat === "calm" ? "done" : p.waiting.heat}>{p.waiting.age}</span>
              ) : (
                "\u2014"
              ),
              p.sector,
              p.date,
            ],
          }))}
        />
      </Panel>
    </>
  )
}
