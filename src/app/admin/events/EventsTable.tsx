"use client"

import { useState } from "react"
import Link from "next/link"
import { DataTable, type Column } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"

export interface EventListItem {
  id: string
  title: string
  slug: string
  type: string
  city: string
  status: string
  /** Already formatted on the server. */
  date: string
  featured: boolean
}

const COLUMNS: Column[] = [
  { header: "Event" },
  { header: "Status", nowrap: true },
  { header: "Date", nowrap: true },
  { header: "City", nowrap: true },
  { header: "Type", hideOnPhone: true },
  { header: "Featured", hideOnPhone: true },
]

export function EventsTable({ events }: { events: EventListItem[] }) {
  const [search, setSearch] = useState("")
  const query = search.trim().toLowerCase()
  const found = events.filter((e) => `${e.title} ${e.slug} ${e.city} ${e.type}`.toLowerCase().includes(query))

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search events" onClear={() => setSearch("")} />
      <Panel title={`${found.length} of ${events.length} events`} flush>
        <DataTable
          label="Events"
          columns={COLUMNS}
          filtered={query !== ""}
          emptyMessage="No events yet."
          rows={found.map((event) => ({
            id: event.id,
            href: `/admin/events/${event.id}`,
            cells: [
              <span key="event">
                <Link href={`/admin/events/${event.id}`}>
                  <span className="block">{event.title}</span>
                  <span className="adm-row-sub block font-mono font-normal">/events/{event.slug}</span>
                </Link>
              </span>,
              <StatusBadge key="status" status={event.status} />,
              event.date,
              event.city,
              event.type,
              event.featured ? "Yes" : "\u2014",
            ],
          }))}
        />
      </Panel>
    </>
  )
}
