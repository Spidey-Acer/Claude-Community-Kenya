"use client"

import { useId } from "react"
import { useDialog } from "./use-dialog"

interface Props {
  open: boolean
  title: string
  /** What will happen. */
  description: string
  /** For a delete: what goes with it. */
  goesWith?: string[]
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  error?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ open, title, description, goesWith, confirmLabel, danger, busy, error, onConfirm, onCancel }: Props) {
  const id = useId()
  const ref = useDialog<HTMLDivElement>(open, onCancel)
  if (!open) return null
  return (
    <div className="adm-overlay" onPointerDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="adm-modal" ref={ref} role="alertdialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`}>
        <h2 id={`${id}-t`}>{title}</h2>
        <p id={`${id}-d`}>{description}</p>
        {goesWith && goesWith.length > 0 && (
          <ul className="list-disc pl-5">
            {goesWith.map((item) => <li key={item}>{item}</li>)}
          </ul>
        )}
        {error && <p role="alert" data-tone="fail">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="adm-btn" data-variant="ghost" data-autofocus onClick={onCancel}>Cancel</button>
          <button type="button" className="adm-btn" data-variant={danger ? "danger" : "primary"} disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
