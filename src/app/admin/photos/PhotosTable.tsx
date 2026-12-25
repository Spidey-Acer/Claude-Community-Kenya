"use client"

import { useState } from "react"
import Link from "next/link"
import { ImageOff } from "lucide-react"
import { DataTable } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"

interface Photo {
  id: string
  src: string
  alt: string
  eventId: string
  event: string
  caption: string
  photographer: string
  featured: boolean
  order: number
}

const PAGE = 60

export function PhotosTable({ photos, events, initialEvent }: { photos: Photo[]; events: { id: string; title: string }[]; initialEvent: string }) {
  const [search, setSearch] = useState("")
  const [event, setEvent] = useState(initialEvent)
  const [featured, setFeatured] = useState(false)
  const [limit, setLimit] = useState(PAGE)

  const term = search.trim().toLowerCase()
  const found = photos.filter(
    (p) =>
      (!event || p.eventId === event) &&
      (!featured || p.featured) &&
      (!term || [p.caption, p.photographer, p.event, p.alt].join(" ").toLowerCase().includes(term)),
  )
  const chips = [
    ...(event ? [{ id: "event", label: events.find((e) => e.id === event)?.title.slice(0, 28) ?? "Event", onRemove: () => setEvent("") }] : []),
    ...(featured ? [{ id: "featured", label: "Featured only", onRemove: () => setFeatured(false) }] : []),
  ]

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search caption or photographer" chips={chips} onClear={() => (setSearch(""), setEvent(""), setFeatured(false))}>
        <select className="adm-input w-auto!" aria-label="Event" value={event} onChange={(e) => setEvent(e.target.value)}>
          <option value="">All events</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>{e.title}</option>
          ))}
        </select>
        <button type="button" className="adm-btn" aria-pressed={featured} onClick={() => setFeatured((f) => !f)}>Featured</button>
      </FilterBar>
      <p className="text-[13px]" role="status">{found.length} of {photos.length} photos</p>
      <Panel title="Photos" flush>
        <DataTable
          label="Photos"
          filtered={photos.length > 0}
          emptyMessage="No photos yet. Upload some from a meetup."
          columns={[{ header: "Photo" }, { header: "Event" }, { header: "Photographer" }, { header: "Featured", hideOnPhone: true }, { header: "Order", numeric: true, hideOnPhone: true }]}
          rows={found.slice(0, limit).map((p) => ({
            id: p.id,
            href: `/admin/photos/${p.id}`,
            cells: [
              <Link key="p" href={`/admin/photos/${p.id}`} className="flex! items-center gap-3">
                {p.src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
                  <img src={p.src} alt="" loading="lazy" className="size-14 flex-none rounded object-cover" />
                ) : (
                  <span className="grid size-14 flex-none place-items-center"><ImageOff size={18} aria-hidden="true" /></span>
                )}
                <span className="min-w-0 line-clamp-2">{p.caption || p.alt || "No caption"}</span>
              </Link>,
              p.event,
              p.photographer || "Unknown",
              p.featured ? "Featured" : "",
              p.order,
            ],
          }))}
        />
      </Panel>
      {found.length > limit && (
        <button type="button" className="adm-btn justify-self-center" onClick={() => setLimit((l) => l + PAGE)}>Show more</button>
      )}
    </>
  )
}
