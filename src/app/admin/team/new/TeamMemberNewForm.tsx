"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, Loader2 } from "lucide-react"
import { csrfHeaders } from "@/lib/csrf-client"

export function TeamMemberNewForm() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const form = new FormData(e.currentTarget)

    const body = {
      slug: (form.get("slug") as string)?.trim() || null,
      name: form.get("name"),
      role: form.get("role"),
      tagline: (form.get("tagline") as string)?.trim() || null,
      location: (form.get("location") as string)?.trim() || null,
      bio: form.get("bio"),
      longBio: (form.get("longBio") as string)?.trim() || null,
      linkedIn: form.get("linkedIn") || null,
      github: form.get("github") || null,
      twitter: form.get("twitter") || null,
      website: form.get("website") || null,
      avatar: form.get("avatar") || null,
      order: Number(form.get("order") ?? 0),
      active: form.get("active") === "on",
      featured: form.get("featured") === "on",
    }

    startTransition(async () => {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: await csrfHeaders(),
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        setError(json.error || "Failed to create team member.")
        return
      }
      router.push("/admin/team")
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 bg-bg-secondary border border-border-default rounded-lg p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name *" name="name" required />
        <Field label="Role / Title *" name="role" required placeholder="e.g. Community Lead" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="URL slug" name="slug" placeholder="e.g. peter-kibet" />
        <Field label="Location" name="location" placeholder="e.g. Nairobi, Kenya" />
      </div>
      <Field label="Tagline (short headline)" name="tagline" placeholder="e.g. Founder, Spidey Labs" />
      <TextareaField label="Short bio *" name="bio" required rows={3} />
      <TextareaField label="Long bio (for /team/[slug] detail page)" name="longBio" rows={6} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="LinkedIn URL" name="linkedIn" type="url" />
        <Field label="GitHub URL" name="github" type="url" />
        <Field label="Twitter / X URL" name="twitter" type="url" />
        <Field label="Website URL" name="website" type="url" />
      </div>
      <Field label="Avatar URL" name="avatar" type="url" placeholder="https://..." />
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[140px]">
          <label className="block text-[11px] font-body text-text-faint mb-1.5">Display Order</label>
          <input name="order" type="number" min={0} defaultValue={0}
            className="w-full bg-bg-card border border-border-default rounded px-3 py-2 text-sm font-body text-text-secondary focus:outline-none focus:border-green-primary/50" />
        </div>
        <div className="flex items-center gap-2 pt-5">
          <input name="active" id="active-new" type="checkbox" defaultChecked
            className="w-4 h-4 accent-green-500 cursor-pointer" />
          <label htmlFor="active-new" className="text-[11px] font-body text-text-faint cursor-pointer">Active (visible on site)</label>
        </div>
        <div className="flex items-center gap-2 pt-5">
          <input name="featured" id="featured-new" type="checkbox"
            className="w-4 h-4 accent-amber-500 cursor-pointer" />
          <label htmlFor="featured-new" className="text-[11px] font-body text-text-faint cursor-pointer">Featured (top of /team list)</label>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-900/20 border border-red-900/40 rounded text-[11px] font-body text-red-400">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </div>
      )}

      <button type="submit" disabled={isPending}
        className="flex items-center gap-2 px-4 py-2 bg-green-primary/10 border border-green-primary/30 rounded text-sm font-body text-green-primary hover:bg-green-primary/20 transition-colors disabled:opacity-50">
        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {isPending ? "Saving..." : "Add Member"}
      </button>
    </form>
  )
}

function Field({ label, name, required, type = "text", placeholder }: {
  label: string; name: string; required?: boolean; type?: string; placeholder?: string
}) {
  return (
    <div>
      <label className="block text-[11px] font-body text-text-faint mb-1.5">{label}</label>
      <input name={name} type={type} required={required} placeholder={placeholder}
        className="w-full bg-bg-card border border-border-default rounded px-3 py-2 text-sm font-body text-text-secondary placeholder:text-text-faint focus:outline-none focus:border-green-primary/50 transition-colors" />
    </div>
  )
}

function TextareaField({ label, name, required, rows }: {
  label: string; name: string; required?: boolean; rows: number
}) {
  return (
    <div>
      <label className="block text-[11px] font-body text-text-faint mb-1.5">{label}</label>
      <textarea name={name} required={required} rows={rows}
        className="w-full bg-bg-card border border-border-default rounded px-3 py-2 text-sm font-body text-text-secondary focus:outline-none focus:border-green-primary/50 transition-colors resize-y" />
    </div>
  )
}
