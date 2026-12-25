"use client"

import { useState } from "react"
import Link from "next/link"
import { Clock } from "lucide-react"
import { DataTable, type Column } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { isWaiting, type ReviewItem } from "./queue"

const FILTERS = [
  { value: "ALL", label: "All statuses" },
  { value: "WAITING", label: "Waiting" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
]

interface Props {
  /** "join applications": used in the search box, count and empty sentence. */
  noun: string
  base: string
  who: string
  extra: string
  items: ReviewItem[]
}

export function ReviewList({ noun, base, who, extra, items }: Props) {
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("ALL")
  const query = search.trim().toLowerCase()
  const found = items.filter(
    (i) =>
      (status === "ALL" || (status === "WAITING" ? isWaiting(i.status) : i.status === status)) &&
      `${i.title} ${i.sub} ${i.extra}`.toLowerCase().includes(query)
  )
  const waiting = items.filter((i) => isWaiting(i.status)).length
  const columns: Column[] = [
    { header: who },
    { header: "Status", nowrap: true },
    { header: "Waiting", nowrap: true },
    { header: extra },
    { header: "Received", nowrap: true, hideOnPhone: true },
  ]
  const clear = () => {
    setSearch("")
    setStatus("ALL")
  }

  return (
    <>
      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder={`Search ${noun}`}
        onClear={clear}
        chips={status === "ALL" ? [] : [{ id: "status", label: FILTERS.find((f) => f.value === status)!.label, onRemove: () => setStatus("ALL") }]}
      >
        <select className="adm-input max-w-48" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
      </FilterBar>
      <Panel title={`${found.length} of ${items.length}, ${waiting} waiting`} flush>
        <DataTable
          label={noun}
          columns={columns}
          filtered={query !== "" || status !== "ALL"}
          emptyMessage={`No ${noun} yet.`}
          rows={found.map((item) => ({
            id: item.id,
            href: `${base}/${item.id}`,
            cells: [
              <Link key="who" href={`${base}/${item.id}`}>
                <span className="block">{item.title}</span>
                <span className="adm-row-sub block font-normal">{item.sub}</span>
              </Link>,
              <StatusBadge key="status" status={item.status} />,
              isWaiting(item.status) ? (
                <span key="age" className="inline-flex items-center gap-1 font-mono" data-tone={item.heat === "calm" ? "done" : item.heat}>
                  <Clock size={13} aria-hidden="true" />
                  {item.age}
                </span>
              ) : (
                <span key="age" aria-label="Not waiting">—</span>
              ),
              item.extra,
              item.date,
            ],
          }))}
        />
      </Panel>
    </>
  )
}
