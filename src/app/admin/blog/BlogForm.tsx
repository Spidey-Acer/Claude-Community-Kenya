"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { adminSend } from "@/components/admin/content/api"
import { CheckGroup, TextArea, useLeaveGuard, useSave } from "@/components/admin/content/form"
import { Field, Select, Toggle } from "@/components/admin/ui/Field"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar } from "@/components/admin/ui/SaveBar"
import { AUDIENCES, AUDIENCE_LABELS, INTENTS, INTENT_LABELS } from "@/lib/karibu/types"
import { BLOG_STATUS_OPTIONS, toBody, toForm, validateBlog, type BlogRecord, type BlogValues } from "./blog-fields"
import { CoverImageField } from "./CoverImageField"

export function BlogForm({ post }: { post?: BlogRecord }) {
  const router = useRouter()
  const [initial] = useState(() => toForm(post))
  const [values, setValues] = useState(initial)
  const [done, setDone] = useState(false)
  const [uploading, setUploading] = useState(false)
  const dirty = !done && JSON.stringify(values) !== JSON.stringify(initial)
  const save = useSave(dirty)
  const leave = useLeaveGuard(dirty)
  const back = post ? `/admin/blog/${post.id}` : "/admin/blog"
  const errors = save.fields

  function set<K extends keyof BlogValues>(key: K, value: BlogValues[K]) {
    setValues((v) => ({ ...v, [key]: value }))
    save.touched()
  }

  function submit() {
    if (uploading) return
    const found = validateBlog(values)
    if (Object.keys(found).length) return save.fail("Check the marked fields.", found)
    save.run(async () => {
      await adminSend(post ? `/api/admin/blog/${post.id}` : "/api/admin/blog", post ? "PATCH" : "POST", toBody(values, !!post))
      setDone(true)
      router.push(back)
      router.refresh()
    })
  }

  return (
    <form className="adm-content max-w-4xl!" noValidate onSubmit={(e) => (e.preventDefault(), submit())}>
      <PageHeader title={post ? "Edit post" : "New post"} description={post?.title} action={<Link href={back} className="adm-btn" data-variant="ghost">Cancel</Link>} />
      <Panel title="Post">
        <div className="grid gap-4">
          <Field label="Title" maxLength={200} value={values.title} error={errors.title} onChange={(e) => set("title", e.target.value)} />
          <TextArea label="Excerpt" help={`Shown on cards. ${values.excerpt.length} of 500.`} rows={3} maxLength={500} value={values.excerpt} error={errors.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
          <TextArea label="Content" help="Markdown. At least 50 characters. Raw HTML tags are removed on save; in a code sample, write a tag as &amp;lt;div&amp;gt;." rows={18} value={values.content} error={errors.content} onChange={(e) => set("content", e.target.value)} />
        </div>
      </Panel>
      <Panel title="Cover">
        <CoverImageField title={values.title} value={values.coverImage} onChange={(v) => set("coverImage", v)} uploading={uploading} onUploadingChange={setUploading} error={errors.coverImage} />
      </Panel>
      <Panel title="Publishing">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Status" options={BLOG_STATUS_OPTIONS} value={values.status} help="Only published posts show on the site." onChange={(e) => set("status", e.target.value)} />
          <Field label="Author" maxLength={100} value={values.author} error={errors.author} onChange={(e) => set("author", e.target.value)} />
          <Field label="Tags" help="Separate with commas. Up to 10." value={values.tags} error={errors.tags} onChange={(e) => set("tags", e.target.value)} />
          <Field label="Reading time (minutes)" type="number" min={1} inputMode="numeric" value={values.readingTime} error={errors.readingTime} onChange={(e) => set("readingTime", e.target.value)} />
          <Toggle label="Featured post" checked={values.featured} onChange={(on) => set("featured", on)} />
        </div>
      </Panel>
      <Panel title="Who sees it first">
        <div className="grid gap-4">
          <CheckGroup label="Audiences" value={values.audiences} onChange={(next) => set("audiences", next)} options={AUDIENCES.map((a) => ({ value: a, label: AUDIENCE_LABELS[a] }))} />
          <CheckGroup label="Intents" value={values.intents} onChange={(next) => set("intents", next)} options={INTENTS.map((i) => ({ value: i, label: INTENT_LABELS[i] }))} />
        </div>
      </Panel>
      <SaveBar
        state={save.state}
        detail={save.detail}
        onSave={submit}
        onDiscard={dirty ? () => (setValues(initial), save.touched()) : undefined}
      />
      {leave}
    </form>
  )
}
