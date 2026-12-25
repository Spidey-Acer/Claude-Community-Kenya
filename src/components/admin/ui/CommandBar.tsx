"use client"

import { useEffect, useState, type KeyboardEvent } from "react"
import { useRouter } from "next/navigation"
import { matchCommands, type Command } from "./command-search"
import { ICON, type IconName } from "./icons"
import { useDialog } from "./use-dialog"

export type BarCommand = Command & { icon: IconName }

export function CommandBar({ commands, open, onClose }: { commands: BarCommand[]; open: boolean; onClose: () => void }) {
  return open ? <CommandDialog commands={commands} onClose={onClose} /> : null
}

function CommandDialog({ commands, onClose }: { commands: BarCommand[]; onClose: () => void }) {
  const router = useRouter()
  const ref = useDialog<HTMLDivElement>(true, onClose)
  const [query, setQuery] = useState("")
  const [index, setIndex] = useState(0)
  const found = matchCommands(commands, query)

  useEffect(() => {
    document.getElementById(`adm-cmd-${index}`)?.scrollIntoView?.({ block: "nearest" })
  }, [index])

  function go(command: BarCommand | undefined) {
    if (!command) return
    onClose()
    router.push(command.href)
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
    if (step && found.length) {
      e.preventDefault()
      setIndex((index + step + found.length) % found.length)
    } else if (e.key === "Enter") {
      e.preventDefault()
      go(found[index])
    }
  }

  return (
    <div className="adm-overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="adm-command" ref={ref} role="dialog" aria-modal="true" aria-label="Command bar">
        <input
          className="adm-input"
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls="adm-cmd-list"
          aria-activedescendant={found.length ? `adm-cmd-${index}` : undefined}
          aria-label="Go to a page or action"
          placeholder="Go to a page or action"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setIndex(0)
          }}
          onKeyDown={onKeyDown}
        />
        <ul id="adm-cmd-list" role="listbox" aria-label="Results">
          {found.map((command, i) => {
            const Icon = ICON[command.icon]
            return (
              <li key={command.href} id={`adm-cmd-${i}`} role="option" aria-selected={i === index} onMouseMove={() => setIndex(i)} onClick={() => go(command)}>
                <Icon size={16} aria-hidden="true" />
                {command.label}
                <small>{command.group}</small>
              </li>
            )
          })}
        </ul>
        {found.length === 0 && <p className="adm-empty" role="status">No page or action matches.</p>}
      </div>
    </div>
  )
}
