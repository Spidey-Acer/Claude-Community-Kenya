"use client"

import { useCallback, useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ChevronLeft, ChevronRight, Mail } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { age, heat } from "@/components/admin/ui/dashboard-format"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { Toast, type ToastMessage } from "@/components/admin/ui/Toast"
import { csrfHeaders, csrfToken } from "@/lib/csrf-client"
import { PHOTO_REMOVAL_SUBJECT } from "@/lib/photo-removal"
import { formatDate } from "@/lib/utils"
import { decodeStored } from "@/lib/input-sanitization"

interface ContactMessage {
  id: string
  name: string
  email: string
  subject: string
  message: string
  status: "UNREAD" | "READ" | "REPLIED" | "ARCHIVED"
  replyText: string | null
  repliedAt: string | null
  createdAt: string
}

const FILTERS = [
  { value: "", label: "All statuses" },
  { value: "UNREAD", label: "Unread" },
  { value: "READ", label: "Read" },
  { value: "REPLIED", label: "Replied" },
  { value: "ARCHIVED", label: "Archived" },
]

const isWaiting = (m: ContactMessage) => m.status === "UNREAD" || m.status === "READ"

export function MessagesInbox({ band }: { band?: ReactNode }) {
  const router = useRouter()
  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [pages, setPages] = useState({ page: 1, total: 0, totalPages: 0 })
  const [status, setStatus] = useState("")
  const [search, setSearch] = useState("")
  const [opened, setOpened] = useState<ContactMessage | null>(null)
  const [reply, setReply] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState("")
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [deleting, setDeleting] = useState(false)
  const dismiss = useCallback(() => setToast(null), [])

  const load = useCallback(
    async (page: number) => {
      setLoadError("")
      try {
        const params = new URLSearchParams({ page: String(page), limit: "20" })
        if (status) params.set("status", status)
        const res = await fetch(`/api/admin/contact?${params}`)
        if (!res.ok) throw new Error("The messages did not load.")
        const json = await res.json()
        setMessages(decodeStored(json.data))
        setPages(json.pagination)
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "The messages did not load.")
      } finally {
        setLoading(false)
      }
    },
    [status]
  )

  useEffect(() => {
    void load(1)
  }, [load])

  async function update(id: string, next: ContactMessage["status"], replyText?: string) {
    setBusy(true)
    try {
      const res = await fetch(`/api/admin/contact/${id}`, {
        method: "PATCH",
        headers: await csrfHeaders(),
        body: JSON.stringify({ status: next, ...(replyText ? { replyText } : {}) }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || "The change was not saved.")
      setOpened((m) => (m?.id === id ? decodeStored(json.data) : m))
      if (replyText) setReply("")
      // Opening a message marks it read; that needs no announcement.
      if (next !== "READ") setToast({ tone: "go", text: next === "REPLIED" ? "Reply saved. It was not emailed." : "Message archived" })
      await load(pages.page)
      // The band is read on the server.
      router.refresh()
    } catch (err) {
      setToast({ tone: "fail", text: err instanceof Error ? err.message : "The change was not saved." })
    } finally {
      setBusy(false)
    }
  }

  /** Deletes the message for good. Only super admins hold contact:delete. */
  async function remove(id: string) {
    setBusy(true)
    try {
      const res = await fetch(`/api/admin/contact/${id}`, { method: "DELETE", headers: { "x-csrf-token": await csrfToken() } })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(res.status === 403 ? "Only a super admin can delete messages" : json.error || "The message was not deleted.")
      setOpened(null)
      setToast({ tone: "go", text: "Message deleted" })
      await load(pages.page)
      router.refresh()
    } catch (err) {
      setToast({ tone: "fail", text: err instanceof Error ? err.message : "The message was not deleted." })
    } finally {
      setDeleting(false)
      setBusy(false)
    }
  }

  function open(message: ContactMessage) {
    setOpened(message)
    setReply("")
    window.scrollTo(0, 0)
    if (message.status === "UNREAD") void update(message.id, "READ")
  }

  const query = search.trim().toLowerCase()
  const found = messages.filter((m) => `${m.name} ${m.email} ${m.subject} ${m.message}`.toLowerCase().includes(query))
  // The next message still waiting after the open one, wrapping to the top.
  const at = messages.findIndex((m) => m.id === opened?.id)
  const nextMessage = [...messages.slice(at + 1), ...messages.slice(0, Math.max(at, 0))].find((m) => isWaiting(m) && m.id !== opened?.id)
  const now = new Date()

  return (
    <div className="adm-content">
      <PageHeader title="Messages" description="Sent through the contact form." />
      {band}
      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search this page"
        chips={status ? [{ id: "status", label: FILTERS.find((f) => f.value === status)!.label, onRemove: () => setStatus("") }] : []}
        onClear={() => {
          setSearch("")
          setStatus("")
        }}
      >
        <select
          className="adm-input max-w-48"
          aria-label="Status"
          value={status}
          onChange={(e) => {
            setOpened(null)
            setLoading(true)
            setStatus(e.target.value)
          }}
        >
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
      </FilterBar>

      <div className={opened ? "grid min-w-0 items-start gap-4 lg:grid-cols-2" : "grid min-w-0 gap-4"}>
        <div className={opened ? "hidden min-w-0 lg:block" : "min-w-0"}>
          <Panel title={loading ? "Messages" : `${query ? `${found.length} of ` : ""}${pages.total} messages`} flush>
            {loading ? (
              <p role="status" className="adm-row-sub p-4">Loading messages</p>
            ) : loadError ? (
              <EmptyState kind="failed" message={loadError} onRetry={() => void load(pages.page)} />
            ) : found.length === 0 ? (
              <EmptyState
                kind={query || status ? "nomatch" : "empty"}
                message={query || status ? "Nothing matches. Clear the filters to see everything." : "No messages yet."}
              />
            ) : (
              <ul className="adm-rows">
                {found.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      className="adm-row w-full cursor-pointer border-0 bg-transparent text-left"
                      data-heat={isWaiting(m) ? heat(new Date(m.createdAt), now) : undefined}
                      aria-current={m.id === opened?.id || undefined}
                      onClick={() => open(m)}
                    >
                      <span className="adm-row-main">
                        <span className="adm-row-title">{m.name}</span>
                        <span className="adm-row-sub">{m.subject}</span>
                      </span>
                      <StatusBadge status={m.status} />
                      <span className="adm-row-end">{isWaiting(m) ? age(new Date(m.createdAt), now) : formatDate(m.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {pages.totalPages > 1 && (
              <div className="flex items-center justify-between gap-2 p-3">
                <button type="button" className="adm-btn" data-icon aria-label="Previous page" disabled={pages.page <= 1} onClick={() => void load(pages.page - 1)}>
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span className="adm-row-sub">Page {pages.page} of {pages.totalPages}</span>
                <button type="button" className="adm-btn" data-icon aria-label="Next page" disabled={pages.page >= pages.totalPages} onClick={() => void load(pages.page + 1)}>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </Panel>
        </div>

        {opened && (
          <div className="grid min-w-0 gap-4">
            <div className="flex flex-wrap justify-between gap-2">
              <button type="button" className="adm-btn" data-variant="ghost" onClick={() => setOpened(null)}>
                <ArrowLeft size={16} aria-hidden="true" />
                All messages
              </button>
              {nextMessage && (
                <button type="button" className="adm-btn" onClick={() => open(nextMessage)}>
                  Next one
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            <Panel title="Message">
              <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="adm-row-title">{opened.name}</h2>
                  <StatusBadge status={opened.status} />
                </div>
                <p className="adm-row-sub">{opened.email} · received {formatDate(opened.createdAt)}</p>
                <p className="adm-row-title">{opened.subject}</p>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{opened.message}</p>
                {opened.subject === PHOTO_REMOVAL_SUBJECT && (
                  <Link href="/admin/photos/hidden" className="adm-btn justify-self-start">Hide a site photo</Link>
                )}
              </div>
            </Panel>
            {opened.replyText && (
              <Panel title="Saved reply">
                <p className="adm-row-sub">{opened.repliedAt ? formatDate(opened.repliedAt) : ""}</p>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{opened.replyText}</p>
              </Panel>
            )}
            {opened.status !== "ARCHIVED" && (
              <Panel title="Reply">
                <div className="grid gap-3">
                  <div className="adm-field">
                    <label htmlFor="reply-text">{opened.status === "REPLIED" ? "Update reply" : "Your reply"}</label>
                    <textarea id="reply-text" className="adm-input" rows={5} maxLength={5000} value={reply} onChange={(e) => setReply(e.target.value)} />
                    <small>The site does not send replies. Open it in your mail app to send, then save it here.</small>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      className="adm-btn"
                      data-variant="primary"
                      href={`mailto:${opened.email}?subject=${encodeURIComponent(`Re: ${opened.subject}`)}&body=${encodeURIComponent(reply)}`}
                    >
                      <Mail size={16} aria-hidden="true" />
                      Open in mail
                    </a>
                    <button type="button" className="adm-btn" disabled={busy || !reply.trim()} onClick={() => void update(opened.id, "REPLIED", reply.trim())}>
                      Save as replied
                    </button>
                  </div>
                </div>
              </Panel>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              {opened.status !== "ARCHIVED" && (
                <button type="button" className="adm-btn" disabled={busy} onClick={() => void update(opened.id, "ARCHIVED")}>Archive</button>
              )}
              <button type="button" className="adm-btn" data-variant="danger" disabled={busy} onClick={() => setDeleting(true)}>Delete message</button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleting}
        title="Delete this message?"
        description="It is deleted for good."
        goesWith={opened?.replyText ? ["The reply saved with it"] : undefined}
        confirmLabel="Delete"
        danger
        busy={busy}
        onConfirm={() => opened && void remove(opened.id)}
        onCancel={() => setDeleting(false)}
      />
      <Toast message={toast} onDismiss={dismiss} />
    </div>
  )
}
