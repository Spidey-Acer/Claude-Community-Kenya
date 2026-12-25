"use client"

import type { ReactNode } from "react"
import { X } from "lucide-react"

interface Props {
  search: string
  onSearch: (value: string) => void
  placeholder: string
  /** Extra filter controls. */
  children?: ReactNode
  chips?: { id: string; label: string; onRemove: () => void }[]
  onClear: () => void
}

export function FilterBar({ search, onSearch, placeholder, children, chips = [], onClear }: Props) {
  return (
    <div className="adm-filter" role="search">
      {/* `data-page-search` is where the "/" key puts the cursor. */}
      <input className="adm-input" type="search" data-page-search aria-label={placeholder} placeholder={placeholder} value={search} onChange={(e) => onSearch(e.target.value)} />
      {children}
      {chips.map((chip) => (
        <button key={chip.id} type="button" className="adm-btn" onClick={chip.onRemove} aria-label={`Remove filter ${chip.label}`}>
          {chip.label}
          <X size={13} aria-hidden="true" />
        </button>
      ))}
      {(chips.length > 0 || search) && (
        <button type="button" className="adm-btn" data-variant="ghost" onClick={onClear}>Clear</button>
      )}
    </div>
  )
}
