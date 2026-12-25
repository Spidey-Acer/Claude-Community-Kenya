"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { DeleteButton } from "@/components/admin/DeleteButton"
import { adminSend } from "@/components/admin/content/api"
import { TextArea, useLeaveGuard, useSave } from "@/components/admin/content/form"
import { Field, Select, Toggle } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { RecordLayout } from "@/components/admin/ui/RecordLayout"
import { SaveBar } from "@/components/admin/ui/SaveBar"
import { takenAtForSave, toNairobiInput } from "../photo-fields"

interface Photo {
  id: string
  url: string
  thumbnailUrl: string | null
  alt: string | null
  caption: string | null
  photographer: string | null
  eventId: string | null
  featured: boolean
  order: number
  takenAt: string | null
}

const toForm = (p: Photo) => ({
  eventId: p.eventId ?? "",
  caption: p.caption ?? "",
  alt: p.alt ?? "",
  photographer: p.photographer ?? "",
  order: String(p.order),
  takenAt: toNairobiInput(p.takenAt),
  featured: p.featured,
})

export function PhotoEditForm({ photo, events }: { photo: Photo; events: { id: string; title: string }[] }) {
  const router = useRouter()
  const [initial, setInitial] = useState(() => toForm(photo))
  const [values, setValues] = useState(initial)
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  const save = useSave(dirty)
  const leave = useLeaveGuard(dirty)

  function set<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((v) => ({ ...v, [key]: value }))
    save.touched()
  }

  function submit() {
    if (!/^\d+$/.test(values.order)) return save.fail("Check the marked fields.", { order: "Use a whole number, 0 or more." })
    save.run(async () => {
      await adminSend(`/api/admin/photos/${photo.id}`, "PATCH", {
        eventId: values.eventId || undefined,
        caption: values.caption.trim() || null,
        alt: values.alt.trim() || null,
        photographer: values.photographer.trim() || null,
        order: Number(values.order),
        featured: values.featured,
        takenAt: takenAtForSave(values.takenAt, initial.takenAt),
      })
      setInitial(values)
      router.refresh()
    })
  }

  return (
    <RecordLayout
      summary={
        <div className="grid justify-items-start gap-3">
          <Panel title="Picture">
            {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
            <img src={photo.thumbnailUrl ?? photo.url} alt={photo.alt ?? ""} className="max-h-72 w-full rounded object-contain" />
          </Panel>
          <DeleteButton url={`/api/admin/photos/${photo.id}`} then="/admin/photos" label="Delete photo" title="Delete this photo?" description="It is removed from the gallery and from storage, and the album's download file is rebuilt. This cannot be undone." />
        </div>
      }
    >
      <form className="flex flex-col flex-nowrap! gap-4" noValidate onSubmit={(e) => (e.preventDefault(), submit())}>
        <Panel title="Details">
          <div className="grid gap-4">
            <Select label="Event" value={values.eventId} error={save.fields.eventId} help="A photo with no event has no page to appear on." onChange={(e) => set("eventId", e.target.value)} options={[...(initial.eventId ? [] : [{ value: "", label: "Choose an event" }]), ...events.map((ev) => ({ value: ev.id, label: ev.title }))]} />
            <TextArea label="Caption" rows={2} maxLength={1000} value={values.caption} error={save.fields.caption} onChange={(e) => set("caption", e.target.value)} />
            <TextArea label="Alt text" rows={2} maxLength={500} help="For screen readers. Leave empty for crowd shots." value={values.alt} error={save.fields.alt} onChange={(e) => set("alt", e.target.value)} />
            <Field label="Photographer" maxLength={100} value={values.photographer} error={save.fields.photographer} onChange={(e) => set("photographer", e.target.value)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date taken (EAT)" type="datetime-local" value={values.takenAt} error={save.fields.takenAt} onChange={(e) => set("takenAt", e.target.value)} />
              <Field label="Display order" type="number" min={0} inputMode="numeric" help="Lower shows first." value={values.order} error={save.fields.order} onChange={(e) => set("order", e.target.value)} />
            </div>
            <Toggle label="Featured: shown first in the gallery" checked={values.featured} onChange={(on) => set("featured", on)} />
          </div>
        </Panel>
        <SaveBar state={save.state} detail={save.detail} onSave={submit} onDiscard={() => (setValues(initial), save.touched())} />
        {leave}
      </form>
    </RecordLayout>
  )
}
