"use client"

import { useEffect, useRef, useState } from "react"
import { Smile } from "lucide-react"

/**
 * EmojiPicker — small popover for the composer's full-description field.
 *
 * A static character list rather than a library: showcase posts need a
 * handful of common emoji, not a full Unicode picker, and this avoids
 * shipping a picker dependency for that.
 */

const EMOJI_GROUPS: { label: string; emoji: string[] }[] = [
  { label: "Reactions", emoji: ["😀", "😂", "😍", "🤔", "😅", "🙌", "👏", "🎉"] },
  { label: "Gestures", emoji: ["👍", "👎", "🙏", "✌️", "🤝", "💪", "👀", "🔥"] },
  { label: "Build", emoji: ["🚀", "🛠️", "🐛", "✅", "⚡", "🧠", "💡", "📦"] },
  { label: "Symbols", emoji: ["❤️", "⭐", "🎯", "📈", "🔗", "🗓️", "📣", "🏆"] },
]

/**
 * Cells per row. Every group holds a multiple of this, so rows never straddle
 * two groups and arrow up/down moves one visual row. The grid class must be a
 * literal for Tailwind, so it lives beside the number it must match.
 */
const EMOJI_COLUMNS = 4
const EMOJI_GRID_CLASS = "grid grid-cols-4 gap-1"

const ALL_EMOJI = EMOJI_GROUPS.flatMap((g) => g.emoji)

interface EmojiPickerProps {
  onSelect: (emoji: string) => void
}

/**
 * Trigger button + popover. Keyboard nav (arrow keys, Escape) is handled
 * against a flat index over every group so it feels like one grid.
 */
export function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])

  // Closing unmounts the focused emoji cell — hand focus back to the trigger
  // so keyboard users aren't dropped to <body>.
  function close() {
    setOpen(false)
    triggerRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [open])

  useEffect(() => {
    if (open) buttonRefs.current[activeIndex]?.focus()
  }, [open, activeIndex])

  function handleGridKeyDown(e: React.KeyboardEvent) {
    const columns = EMOJI_COLUMNS
    switch (e.key) {
      case "ArrowRight":
        e.preventDefault()
        setActiveIndex((i) => Math.min(i + 1, ALL_EMOJI.length - 1))
        break
      case "ArrowLeft":
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, 0))
        break
      case "ArrowDown":
        e.preventDefault()
        setActiveIndex((i) => Math.min(i + columns, ALL_EMOJI.length - 1))
        break
      case "ArrowUp":
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - columns, 0))
        break
      case "Escape":
        e.preventDefault()
        close()
        break
      default:
        break
    }
  }

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setActiveIndex(0)
          setOpen((v) => !v)
        }}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label="Insert emoji"
        className="inline-flex size-11 items-center justify-center rounded-lg border border-sand-2 text-ink-soft transition-colors hover:border-clay hover:text-clay"
      >
        <Smile className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Emoji picker"
          className="fixed inset-x-4 bottom-24 z-20 max-h-[60vh] overflow-y-auto rounded-lg border border-sand-2 bg-paper-card p-3 shadow-lg sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:mt-1 sm:w-56"
        >
          {EMOJI_GROUPS.map((group) => (
            <div key={group.label} className="mb-2 last:mb-0">
              <p className="mb-1 font-inter text-caption font-semibold text-ink-muted">
                {group.label}
              </p>
              <div className={EMOJI_GRID_CLASS} onKeyDown={handleGridKeyDown}>
                {group.emoji.map((char) => {
                  const index = ALL_EMOJI.indexOf(char)
                  return (
                    <button
                      key={char}
                      ref={(el) => {
                        buttonRefs.current[index] = el
                      }}
                      type="button"
                      tabIndex={index === activeIndex ? 0 : -1}
                      onClick={() => {
                        onSelect(char)
                        close()
                      }}
                      className="flex size-11 items-center justify-center rounded text-base transition-colors hover:bg-clay/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
                    >
                      {char}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
