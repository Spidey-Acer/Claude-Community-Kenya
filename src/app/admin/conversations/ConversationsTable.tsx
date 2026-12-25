"use client"

import { useState } from "react"
import Link from "next/link"
import { AttachPageButton } from "@/components/admin/conversations/AttachPageButton"
import { DataTable, type Column } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"

export interface ConversationItem {
  id: string
  title: string
  date: string
  type: string
  page: "Attached" | "Decided" | null
  sessions: number
}

const COLUMNS: Column[] = [
  { header: "Event" },
  { header: "Page", nowrap: true },
  { header: "Question sessions", numeric: true },
  { header: "Date", nowrap: true },
  { header: "Type", hideOnPhone: true },
  { header: "Action" },
]

export function ConversationsTable({ events }: { events: ConversationItem[] }) {
  const [search, setSearch] = useState("")
  const query = search.trim().toLowerCase()
  const found = events.filter((e) => `${e.title} ${e.type}`.toLowerCase().includes(query))

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search events" onClear={() => setSearch("")} />
      <Panel title={`${found.length} of ${events.length} events`} flush>
        <DataTable
          label="Conversations by event"
          columns={COLUMNS}
          filtered={query !== ""}
          emptyMessage="No events yet."
          rows={found.map((event) => ({
            id: event.id,
            href: `/admin/conversations/${event.id}`,
            cells: [
              <Link key="event" href={`/admin/conversations/${event.id}`} className="break-words">{event.title}</Link>,
              <span key="page" data-tone={event.page ? "go" : "done"}>{event.page ?? "Not attached"}</span>,
              event.sessions,
              event.date,
              event.type,
              event.page ? "\u2014" : <AttachPageButton key="attach" eventId={event.id} />,
            ],
          }))}
        />
      </Panel>
    </>
  )
}
