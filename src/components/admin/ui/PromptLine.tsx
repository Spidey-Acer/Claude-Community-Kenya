"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

/** `cck ~/events/season-finale`, each part a link; Nairobi time at the right. */
export function promptParts(pathname: string): { label: string; href: string }[] {
  const segments = pathname.split("/").filter(Boolean).slice(1)
  return segments.map((label, i) => ({ label, href: `/admin/${segments.slice(0, i + 1).join("/")}` }))
}

const NAIROBI = new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", hour: "2-digit", minute: "2-digit", hour12: false })

export function PromptLine() {
  const pathname = usePathname()
  const parts = promptParts(pathname)
  // Set after mount so server and client HTML agree.
  const [time, setTime] = useState("")

  useEffect(() => {
    const tick = () => setTime(NAIROBI.format(new Date()))
    tick()
    const timer = setInterval(tick, 15_000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="adm-prompt">
      <nav aria-label="Breadcrumb" className="contents">
        <ol>
          <li>
            cck&nbsp;
            <Link href="/admin" aria-current={parts.length === 0 ? "page" : undefined}>~</Link>
          </li>
          {parts.map((part, i) => (
            <li key={part.href}>
              /
              <Link href={part.href} aria-current={i === parts.length - 1 ? "page" : undefined}>{part.label}</Link>
            </li>
          ))}
        </ol>
      </nav>
      <span className="adm-clock">
        <span className="adm-dot" aria-hidden="true" />
        {time && <time>{time} EAT</time>}
      </span>
    </div>
  )
}
