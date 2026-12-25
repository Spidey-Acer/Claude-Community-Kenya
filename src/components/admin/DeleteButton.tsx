"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { adminSend } from "./content/api"

interface Props {
  /** The record's DELETE route. */
  url: string
  /** Where to go once it is gone; left out, the page refreshes. */
  then?: string
  label: ReactNode
  title: string
  description: string
  goesWith?: string[]
  /** In a list: an outline button, red only in the confirmation. */
  quiet?: boolean
}

/** A delete that asks first, says what goes with it, and shows a refusal. */
export function DeleteButton({ url, then, label, title, description, goesWith, quiet }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function remove() {
    setBusy(true)
    setError(undefined)
    try {
      await adminSend(url, "DELETE")
      setOpen(false)
      if (then) router.push(then)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="adm-btn" data-variant={quiet ? undefined : "danger"} onClick={() => (setError(undefined), setOpen(true))}>
        <Trash2 size={16} aria-hidden="true" />
        {label}
      </button>
      <ConfirmDialog
        open={open}
        title={title}
        description={description}
        goesWith={goesWith}
        confirmLabel="Delete"
        danger
        busy={busy}
        error={error}
        onCancel={() => setOpen(false)}
        onConfirm={remove}
      />
    </>
  )
}
