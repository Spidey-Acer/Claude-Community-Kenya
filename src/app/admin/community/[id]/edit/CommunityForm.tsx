"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { adminSend } from "@/components/admin/content/api"
import { TextArea, useLeaveGuard, useSave } from "@/components/admin/content/form"
import { Field, Select } from "@/components/admin/ui/Field"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar } from "@/components/admin/ui/SaveBar"
import { COMMUNITY_STATUS_OPTIONS } from "../../labels"
import { communityBody, type CommunityValues } from "./community-body"

export function CommunityForm({ id, initial }: { id: string; initial: CommunityValues }) {
  const router = useRouter()
  const [values, setValues] = useState(initial)
  const [done, setDone] = useState(false)
  const dirty = !done && JSON.stringify(values) !== JSON.stringify(initial)
  const save = useSave(dirty)
  const leave = useLeaveGuard(dirty)
  const back = `/admin/community/${id}`
  const errors = save.fields

  const bind = (key: keyof CommunityValues) => ({
    value: values[key],
    error: errors[key],
    onChange: (e: { target: { value: string } }) => {
      setValues((v) => ({ ...v, [key]: e.target.value }))
      save.touched()
    },
  })

  function submit() {
    const found: Record<string, string> = {}
    if (values.title !== initial.title && values.title.trim().length < 5) found.title = "Use 5 characters or more."
    if (values.shortDescription !== initial.shortDescription && values.shortDescription.trim().length < 20) found.shortDescription = "Write at least 20 characters."
    for (const key of ["url", "repoUrl"] as const) {
      if (values[key] !== initial[key] && values[key].trim() && !/^https?:\/\/\S+\.\S+$/i.test(values[key].trim())) found[key] = "Use a full address that starts with https://"
    }
    if (values.tags.split(",").some((t) => t.trim().length > 30)) found.tags = "Each tag is up to 30 characters."
    if (Object.keys(found).length) return save.fail("Check the marked fields.", found)
    save.run(async () => {
      await adminSend(`/api/admin/community/${id}`, "PATCH", communityBody(values, initial))
      setDone(true)
      router.push(back)
      router.refresh()
    })
  }

  return (
    <form className="adm-content flex! flex-col flex-nowrap! max-w-4xl!" noValidate onSubmit={(e) => (e.preventDefault(), submit())}>
      <PageHeader title="Edit submission" description={initial.title} action={<Link href={back} className="adm-btn" data-variant="ghost">Cancel</Link>} />
      <Panel title="Basics">
        <div className="grid gap-4">
          <Field label="Title" maxLength={150} {...bind("title")} />
          <TextArea label="Short description" rows={3} maxLength={300} {...bind("shortDescription")} />
          <TextArea label="Full description" rows={6} maxLength={5000} {...bind("fullDescription")} />
          <TextArea label="Install instructions" rows={4} maxLength={3000} {...bind("installInstructions")} />
        </div>
      </Panel>
      <Panel title="Links and tags">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project link" type="url" inputMode="url" placeholder="https://" {...bind("url")} />
          <Field label="Repository link" type="url" inputMode="url" placeholder="https://" {...bind("repoUrl")} />
          <Field label="Tags" help="Separate with commas." {...bind("tags")} />
        </div>
      </Panel>
      <Panel title="Review">
        <div className="grid gap-4">
          <Select label="Status" options={COMMUNITY_STATUS_OPTIONS} {...bind("status")} />
          <TextArea label="Review notes" help="Seen by admins only." rows={3} maxLength={1000} {...bind("reviewNotes")} />
        </div>
      </Panel>
      <SaveBar state={save.state} detail={save.detail} onSave={submit} onDiscard={() => (setValues(initial), save.touched())} />
      {leave}
    </form>
  )
}
