"use client"

import { useState } from "react"
import Link from "next/link"
import { DataTable, type Column } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"

export interface TeamItem {
  id: string
  name: string
  role: string
  order: number
  active: boolean
}

const COLUMNS: Column[] = [
  { header: "Name" },
  { header: "Role" },
  { header: "On the site", nowrap: true },
  { header: "Order", numeric: true, hideOnPhone: true },
]

export function TeamTable({ members }: { members: TeamItem[] }) {
  const [search, setSearch] = useState("")
  const query = search.trim().toLowerCase()
  const found = members.filter((m) => `${m.name} ${m.role}`.toLowerCase().includes(query))

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search the team" onClear={() => setSearch("")} />
      <Panel title={`${found.length} of ${members.length} members`} flush>
        <DataTable
          label="Team members"
          columns={COLUMNS}
          filtered={query !== ""}
          emptyMessage="No team members yet."
          rows={found.map((m) => ({
            id: m.id,
            href: `/admin/team/${m.id}`,
            cells: [
              <Link key="name" href={`/admin/team/${m.id}`} className="break-words">{m.name}</Link>,
              m.role,
              <span key="active" data-tone={m.active ? "go" : "done"}>{m.active ? "Visible" : "Hidden"}</span>,
              m.order,
            ],
          }))}
        />
      </Panel>
    </>
  )
}
