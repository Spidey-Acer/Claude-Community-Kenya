"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Field, Toggle } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar, type SaveState } from "@/components/admin/ui/SaveBar"
import { useUnsavedWarning } from "@/components/admin/use-unsaved-warning"
import { csrfHeaders, csrfToken } from "@/lib/csrf-client"

export interface TeamMemberValues {
  id?: string
  slug: string | null
  name: string
  role: string
  tagline: string | null
  location: string | null
  bio: string
  longBio: string | null
  linkedIn: string | null
  github: string | null
  twitter: string | null
  website: string | null
  avatar: string | null
  order: number
  active: boolean
  featured: boolean
}

const TEXT = ["slug", "name", "role", "tagline", "location", "bio", "longBio", "linkedIn", "github", "twitter", "website", "avatar"] as const
type TextKey = (typeof TEXT)[number]
type Form = Record<TextKey, string> & { order: string; active: boolean; featured: boolean }

const REQUIRED: [TextKey, string][] = [
  ["name", "Enter a name."],
  ["role", "Enter a role."],
  ["bio", "Write a short bio."],
]
const URLS: TextKey[] = ["linkedIn", "github", "twitter", "website", "avatar"]

function toForm(member?: TeamMemberValues): Form {
  const text = Object.fromEntries(TEXT.map((k) => [k, member?.[k] ?? ""])) as Record<TextKey, string>
  return { ...text, order: String(member?.order ?? 0), active: member?.active ?? true, featured: member?.featured ?? false }
}

export function TeamMemberForm({ member }: { member?: TeamMemberValues }) {
  const router = useRouter()
  const [initial] = useState(() => toForm(member))
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<TextKey, string>>>({})
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [failure, setFailure] = useState("")
  const [asking, setAsking] = useState(false)
  const [deleteError, setDeleteError] = useState("")
  const [deleting, setDeleting] = useState(false)
  const dirty = !done && JSON.stringify(form) !== JSON.stringify(initial)

  useUnsavedWarning(dirty)

  async function save(e?: FormEvent) {
    e?.preventDefault()
    setFailure("")
    const found: Partial<Record<TextKey, string>> = {}
    for (const [key, message] of REQUIRED) if (!form[key].trim()) found[key] = message
    for (const key of URLS) if (form[key].trim() && !/^https?:\/\/\S+$/i.test(form[key].trim())) found[key] = "Start the address with https://"
    setErrors(found)
    if (Object.keys(found).length) return setFailure("Check the marked fields.")

    const optional = (k: TextKey) => form[k].trim() || null
    const body = {
      ...Object.fromEntries(TEXT.map((k) => [k, optional(k)])),
      name: form.name,
      role: form.role,
      bio: form.bio,
      order: Number(form.order || 0),
      active: form.active,
      featured: form.featured,
    }
    setSaving(true)
    try {
      const res = await fetch(member ? `/api/admin/team/${member.id}` : "/api/admin/team", {
        method: member ? "PATCH" : "POST",
        headers: await csrfHeaders(),
        body: JSON.stringify(body),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) throw new Error(json.error || "The member was not saved.")
      setDone(true)
      router.push("/admin/team")
      router.refresh()
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "The member was not saved.")
      setSaving(false)
    }
  }

  async function remove() {
    setDeleting(true)
    setDeleteError("")
    try {
      const res = await fetch(`/api/admin/team/${member?.id}`, { method: "DELETE", headers: { "x-csrf-token": await csrfToken() } })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || "The member was not deleted.")
      setDone(true)
      router.push("/admin/team")
      router.refresh()
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "The member was not deleted.")
      setDeleting(false)
    }
  }

  const field = (key: TextKey, label: string, help?: string) => (
    <Field
      label={label}
      help={help}
      error={errors[key]}
      name={key}
      inputMode={URLS.includes(key) ? "url" : undefined}
      value={form[key]}
      onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
    />
  )
  const area = (key: "bio" | "longBio", label: string, rows: number) => (
    <div className="adm-field">
      <label htmlFor={`team-${key}`}>{label}</label>
      <textarea
        id={`team-${key}`}
        className="adm-input"
        rows={rows}
        aria-invalid={errors[key] ? true : undefined}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
      />
      {errors[key] && <small role="alert">{errors[key]}</small>}
    </div>
  )

  const state: SaveState = saving ? "saving" : failure ? "failed" : done ? "saved" : dirty ? "unsaved" : "clean"

  return (
    <form onSubmit={save} noValidate className="grid min-w-0 gap-4">
      <Panel title="Who they are">
        <div className="grid gap-4 sm:grid-cols-2">
          {field("name", "Name")}
          {field("role", "Role or title")}
          {field("tagline", "Tagline", "A short headline.")}
          {field("location", "Location")}
          {field("slug", "Page address", "The last part of /team/…")}
        </div>
      </Panel>
      <Panel title="Biography">
        <div className="grid gap-4">
          {area("bio", "Short bio", 3)}
          {area("longBio", "Long bio, for their own page", 6)}
        </div>
      </Panel>
      <Panel title="Links and picture">
        <div className="grid gap-4 sm:grid-cols-2">
          {field("linkedIn", "LinkedIn")}
          {field("github", "GitHub")}
          {field("twitter", "Twitter / X")}
          {field("website", "Website")}
          {field("avatar", "Picture address")}
        </div>
      </Panel>
      <Panel title="On the site">
        <div className="grid justify-items-start gap-3">
          <Field label="Display order" type="number" min={0} help="Lower numbers come first." value={form.order} onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))} />
          <Toggle label="Visible on the site" checked={form.active} onChange={(active) => setForm((f) => ({ ...f, active }))} />
          <Toggle label="Featured at the top of the team list" checked={form.featured} onChange={(featured) => setForm((f) => ({ ...f, featured }))} />
        </div>
      </Panel>
      {member && (
        <button type="button" className="adm-btn justify-self-start" data-variant="danger" onClick={() => setAsking(true)}>
          <Trash2 size={16} aria-hidden="true" />
          Delete member
        </button>
      )}
      <SaveBar
        state={state}
        detail={failure || undefined}
        onSave={() => void save()}
        onDiscard={() => {
          setForm(initial)
          setErrors({})
          setFailure("")
        }}
      />
      <ConfirmDialog
        open={asking}
        title={`Delete ${member?.name}?`}
        description="This cannot be undone."
        goesWith={["Their card on the team page", "Their own page"]}
        confirmLabel="Delete"
        danger
        busy={deleting}
        error={deleteError || undefined}
        onConfirm={() => void remove()}
        onCancel={() => setAsking(false)}
      />
    </form>
  )
}
