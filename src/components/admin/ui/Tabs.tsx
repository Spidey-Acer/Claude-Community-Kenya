"use client"

import { useId, useState, type KeyboardEvent, type ReactNode } from "react"

export function Tabs({ label, tabs, initial }: { label: string; tabs: { id: string; label: string; panel: ReactNode; /** Stays mounted once opened, so typed work survives a switch. */ keep?: boolean }[]; initial?: string }) {
  const base = useId()
  const [index, setIndex] = useState(() => Math.max(0, tabs.findIndex((t) => t.id === initial)))

  const [opened, setOpened] = useState<string[]>([])
  const current = tabs[index]?.id
  if (current && !opened.includes(current)) setOpened([...opened, current])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    const next = step ? (index + step + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null
    if (next === null) return
    e.preventDefault()
    setIndex(next)
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div>
      <div className="adm-tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map((tab, i) => (
          <button key={tab.id} type="button" role="tab" id={`${base}-${tab.id}`} aria-selected={i === index} aria-controls={`${base}-panel`} tabIndex={i === index ? 0 : -1} onClick={() => setIndex(i)}>
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${tabs[index]?.id}`}>
        {tabs.map((tab, i) =>
          i === index || (tab.keep && opened.includes(tab.id)) ? (
            <div key={tab.id} hidden={i !== index}>{tab.panel}</div>
          ) : null
        )}
      </div>
    </div>
  )
}
