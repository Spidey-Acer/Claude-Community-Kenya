"use client"

import { useState, useTransition } from "react"
import { Field } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar, type SaveState } from "@/components/admin/ui/SaveBar"
import { useUnsavedWarning } from "@/components/admin/use-unsaved-warning"
import { csrfHeaders } from "@/lib/csrf-client"
import { SOCIAL_PLATFORM_META, type SocialPlatformKey } from "@/lib/social-links-schema"

type LinksState = Record<SocialPlatformKey, string>
type ErrorsState = Partial<Record<SocialPlatformKey, string>>

interface SocialLinksEditorProps {
  /** Raw DB values (empty string where the column is null / not configured). */
  initialLinks: LinksState
}

export function SocialLinksEditor({ initialLinks }: SocialLinksEditorProps) {
  const [links, setLinks] = useState<LinksState>(initialLinks)
  const [errors, setErrors] = useState<ErrorsState>({})
  const [isPending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [stored, setStored] = useState<LinksState>(initialLinks)
  const dirty = JSON.stringify(links) !== JSON.stringify(stored)
  useUnsavedWarning(dirty)

  function handleChange(key: SocialPlatformKey, value: string) {
    setLinks((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  function handleSave() {
    setSaveError(null)
    setSaved(false)
    setErrors({})

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/settings/socials", {
          method: "PATCH",
          headers: await csrfHeaders(),
          body: JSON.stringify(links),
        })
        const json = await res.json()

        if (!json.success) {
          if (Array.isArray(json.details)) {
            const fieldErrors: ErrorsState = {}
            for (const issue of json.details) {
              const key = issue.path?.[0] as SocialPlatformKey | undefined
              if (key) fieldErrors[key] = issue.message
            }
            setErrors(fieldErrors)
          }
          setSaveError(json.error || "Failed to save")
          return
        }

        setStored(links)
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      } catch {
        setSaveError("Network error — please try again")
      }
    })
  }

  const state: SaveState = isPending ? "saving" : saveError ? "failed" : dirty ? "unsaved" : saved ? "saved" : "clean"

  return (
    <div className="grid min-w-0 gap-4">
      <Panel title="Social links">
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_PLATFORM_META.map((meta) => (
            <Field
              key={meta.key}
              label={meta.label}
              type="url"
              placeholder={meta.placeholder}
              error={errors[meta.key]}
              value={links[meta.key]}
              onChange={(e) => handleChange(meta.key, e.target.value)}
            />
          ))}
        </div>
        <p className="adm-row-sub mt-3">An empty link falls back to the site default.</p>
      </Panel>
      <SaveBar
        state={state}
        detail={saveError ?? undefined}
        onSave={handleSave}
        onDiscard={() => {
          setLinks(stored)
          setErrors({})
          setSaveError(null)
        }}
      />
    </div>
  )
}
