"use client"

import { useState } from "react"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { HiddenPhotoToggle } from "./HiddenPhotoToggle"

export interface SitePhoto {
  src: string
  name: string
  hidden: boolean
  note: string | null
  retired: string | null
  canToggle: boolean
}

export function HiddenGrid({ photos }: { photos: SitePhoto[] }) {
  const [search, setSearch] = useState("")
  const [onlyHidden, setOnlyHidden] = useState(false)
  const found = photos.filter((p) => (!onlyHidden || p.hidden) && p.src.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search site photos" chips={onlyHidden ? [{ id: "hidden", label: "Hidden only", onRemove: () => setOnlyHidden(false) }] : []} onClear={() => (setSearch(""), setOnlyHidden(false))}>
        <button type="button" className="adm-btn" aria-pressed={onlyHidden} onClick={() => setOnlyHidden((v) => !v)}>Hidden only</button>
      </FilterBar>
      {found.length === 0 && <EmptyState kind="nomatch" message="Nothing matches. Clear the filters to see everything." />}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        {found.map((p) => (
          <li key={p.src} className="adm-panel mt-0! grid content-start">
            {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
            <img src={p.src} alt="" loading="lazy" className={`aspect-square w-full object-cover ${p.hidden ? "opacity-40 grayscale" : ""}`} />
            <div className="grid gap-2 p-2">
              <span className="break-words font-mono text-[13px]">{p.name}</span>
              {p.hidden && <span className="adm-badge justify-self-start" data-tone="fail">Hidden</span>}
              {p.note && <p className="break-words text-[13px]">{p.note}</p>}
              {p.retired && <p className="break-words text-[13px]">{p.retired}</p>}
              {p.canToggle && <HiddenPhotoToggle src={p.src} hidden={p.hidden} />}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
