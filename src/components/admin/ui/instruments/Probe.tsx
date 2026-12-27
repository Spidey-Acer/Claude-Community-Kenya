"use client"

import Link from "next/link"
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react"

interface Props {
  /** Said when nothing is pointed at. */
  idle: ReactNode
  /** The instrument. Its marks carry `data-r` (what to say) and, if they lead somewhere, `data-href`. */
  children: ReactNode
  openLabel?: string
  className?: string
}

/** How near a tap must land to a mark it missed. */
const REACH = 26

/**
 * The one client piece of the instruments: the line under a picture that names
 * the mark being pointed at, tabbed to or tapped. The picture stays server SVG.
 */
export function Probe({ idle, children, openLabel = "Open", className }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const touch = useRef(false)
  const [lit, setLit] = useState<{ text: string; href: string | null } | null>(null)

  const marks = () => Array.from(box.current?.querySelectorAll<SVGElement | HTMLElement>("[data-r]") ?? [])
  const markAt = (target: EventTarget) => (target as Element).closest?.("[data-r]") ?? null

  const select = (mark: Element | null) => {
    for (const other of marks()) other.removeAttribute("data-lit")
    mark?.setAttribute("data-lit", "")
    box.current?.toggleAttribute("data-dim", mark !== null)
    setLit(mark ? { text: mark.getAttribute("data-r") ?? "", href: mark.getAttribute("data-href") } : null)
  }

  const nearest = (x: number, y: number) => {
    let best: Element | null = null
    let distance = REACH
    for (const mark of marks()) {
      const r = mark.getBoundingClientRect()
      const d = Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y)
      if (d < distance) [best, distance] = [mark, d]
    }
    return best
  }

  const onPointerDown = (event: PointerEvent) => {
    touch.current = event.pointerType === "touch"
  }
  const onPointerOver = (event: PointerEvent) => {
    const mark = markAt(event.target)
    if (mark) select(mark)
  }
  // A finger first reads the mark; the line under the picture then opens it.
  const onClickCapture = (event: MouseEvent) => {
    if (!touch.current || (event.target as Element).closest(".adm-probe-out")) return
    const mark = markAt(event.target) ?? nearest(event.clientX, event.clientY)
    if (mark) event.preventDefault()
    select(mark)
  }
  // Arrows walk the marks of a picture that takes one Tab stop.
  const onKeyDown = (event: KeyboardEvent) => {
    // A key press is not a finger: Enter opens, even right after a tap.
    touch.current = false
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    const from = markAt(event.target)
    if (!step || !from) return
    const all = marks()
    const to = all[all.indexOf(from as SVGElement) + step]
    if (!to) return
    event.preventDefault()
    if (from.getAttribute("tabindex") === "0" && to.getAttribute("tabindex") === "-1") {
      from.setAttribute("tabindex", "-1")
      to.setAttribute("tabindex", "0")
    }
    to.focus()
  }

  return (
    <div
      ref={box}
      className={className ? `adm-probe ${className}` : "adm-probe"}
      onPointerDown={onPointerDown}
      onPointerOver={onPointerOver}
      onPointerLeave={(event) => event.pointerType !== "touch" && select(null)}
      onFocus={(event) => {
        const mark = markAt(event.target)
        if (mark) select(mark)
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) select(null)
      }}
      onClickCapture={onClickCapture}
      onKeyDown={onKeyDown}
    >
      {children}
      <p className="adm-probe-out" aria-live="polite" data-on={lit ? "" : undefined}>
        <span>{lit ? lit.text : idle}</span>
        {lit?.href && (
          <Link href={lit.href} className="adm-link">
            {openLabel}
          </Link>
        )}
      </p>
    </div>
  )
}
