"use client"

import { useEffect, useRef } from "react"

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'

/** Focus moves in, Tab stays in, Escape closes, focus goes back where it was. */
export function useDialog<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const box = ref.current
    if (!open || !box) return
    const before = document.activeElement as HTMLElement | null
    const items = () => Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE))
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    ;(box.querySelector<HTMLElement>("[data-autofocus]") ?? items()[0])?.focus()

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault()
        close.current()
        return
      }
      if (e.key !== "Tab") return
      const list = items()
      const first = list[0]
      const last = list[list.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = overflow
      before?.focus?.()
    }
  }, [open])

  return ref
}
