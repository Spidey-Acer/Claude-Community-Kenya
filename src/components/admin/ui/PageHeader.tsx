"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { Ellipsis } from "lucide-react"

interface Props {
  title: string
  description?: ReactNode
  /** The page's one main action. */
  action?: ReactNode
  /** Everything else, behind the overflow button. */
  more?: ReactNode
}

export function PageHeader({ title, description, action, more }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return
        // Before the menu unmounts, so focus is not left on the page body.
        trigger.current?.focus()
      } else if (box.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    document.addEventListener("keydown", close)
    document.addEventListener("pointerdown", close)
    return () => {
      document.removeEventListener("keydown", close)
      document.removeEventListener("pointerdown", close)
    }
  }, [open])

  return (
    <div className="adm-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {(action || more) && (
        <div className="adm-actions" ref={box}>
          {action}
          {more && (
            <>
              <button ref={trigger} type="button" className="adm-btn" data-icon aria-label="More actions" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                <Ellipsis size={16} aria-hidden="true" />
              </button>
              {open && <div className="adm-menu">{more}</div>}
            </>
          )}
        </div>
      )}
    </div>
  )
}
