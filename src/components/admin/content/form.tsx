"use client"

import { useEffect, useId, useState, type ReactNode, type TextareaHTMLAttributes } from "react"
import { useRouter } from "next/navigation"
import { Plus, X } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Toggle } from "@/components/admin/ui/Field"
import type { SaveState } from "@/components/admin/ui/SaveBar"
import { AdminError } from "./api"

export function TextArea({ label, help, error, ...input }: { label: string; help?: string; error?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  const note = error ?? help
  return (
    <div className="adm-field">
      <label htmlFor={id}>{label}</label>
      <textarea {...input} id={id} className="adm-input resize-y leading-relaxed" aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-note` : undefined} />
      {note && <small id={`${id}-note`} role={error ? "alert" : undefined}>{note}</small>}
    </div>
  )
}

export function CheckGroup<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T[]; onChange: (next: T[]) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 font-mono text-[13px]">{label}</legend>
      <div className="grid sm:grid-cols-2">
        {options.map((o) => (
          <Toggle key={o.value} label={o.label} checked={value.includes(o.value)} onChange={(on) => onChange(on ? [...value, o.value] : value.filter((v) => v !== o.value))} />
        ))}
      </div>
    </fieldset>
  )
}

/** An ordered list of short lines, such as an agenda. */
export function ListEditor({ label, items, onChange, placeholder, error }: { label: string; items: string[]; onChange: (next: string[]) => void; placeholder?: string; error?: string }) {
  return (
    <div className="grid gap-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <input className="adm-input" aria-label={`${label} ${i + 1}`} value={item} maxLength={200} placeholder={placeholder} onChange={(e) => onChange(items.map((v, n) => (n === i ? e.target.value : v)))} />
          <button type="button" className="adm-btn" data-variant="ghost" data-icon aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(items.filter((_, n) => n !== i))}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      <div>
        <button type="button" className="adm-btn" onClick={() => onChange([...items, ""])}>
          <Plus size={16} aria-hidden="true" />
          Add line
        </button>
      </div>
      {error && <p role="alert" data-tone="fail">{error}</p>}
    </div>
  )
}

/**
 * Asks before unsaved work is left: on reload or close, and on any link in the
 * page. Returns the dialog to render.
 */
export function useLeaveGuard(dirty: boolean): ReactNode {
  const router = useRouter()
  const [target, setTarget] = useState<string | null>(null)

  useEffect(() => {
    if (!dirty) return
    const unload = (e: BeforeUnloadEvent) => e.preventDefault()
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      const link = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null
      if (!link || link.target === "_blank" || link.origin !== window.location.origin || link.pathname === window.location.pathname) return
      e.preventDefault()
      e.stopPropagation()
      setTarget(link.pathname + link.search)
    }
    window.addEventListener("beforeunload", unload)
    document.addEventListener("click", click, true)
    return () => {
      window.removeEventListener("beforeunload", unload)
      document.removeEventListener("click", click, true)
    }
  }, [dirty])

  return (
    <ConfirmDialog
      open={target !== null}
      title="Leave without saving?"
      description="The changes on this page will be lost."
      confirmLabel="Leave page"
      danger
      onCancel={() => setTarget(null)}
      onConfirm={() => {
        const to = target!
        setTarget(null)
        router.push(to)
      }}
    />
  )
}

/** The state behind a SaveBar. `dirty` is whether anything differs from what is stored. */
export function useSave(dirty: boolean) {
  const [phase, setPhase] = useState<"idle" | "saving" | "saved" | "failed">("idle")
  const [detail, setDetail] = useState<string>()
  const [fields, setFields] = useState<Record<string, string>>({})

  const state: SaveState = phase === "saving" || phase === "saved" ? phase : phase === "failed" ? "failed" : dirty ? "unsaved" : "clean"

  function fail(message: string, errors: Record<string, string> = {}) {
    setFields(errors)
    setDetail(message)
    setPhase("failed")
  }

  return {
    state,
    detail: phase === "failed" ? detail : undefined,
    fields,
    fail,
    /** Call on any edit, so an old complaint does not stay under a changed field. */
    touched() {
      if (phase !== "saving") setPhase("idle")
      setFields({})
    },
    async run(task: () => Promise<void>) {
      if (phase === "saving") return
      setFields({})
      setPhase("saving")
      try {
        await task()
        setPhase("saved")
      } catch (err) {
        if (err instanceof AdminError) fail(err.message, err.fields)
        else fail("Something went wrong. Try again.")
      }
    },
  }
}
