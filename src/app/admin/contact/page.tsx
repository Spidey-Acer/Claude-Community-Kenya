"use client"

import { useState, useEffect, useTransition, useCallback } from "react"
import {
  MessageSquare,
  Mail,
  Eye,
  Reply,
  Archive,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Send,
  Inbox,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import { PHOTO_REMOVAL_SUBJECT } from "@/lib/photo-removal"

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
  updatedAt: string
}

interface PaginationData {
  page: number
  limit: number
  total: number
  totalPages: number
}

const STATUS_CONFIG: Record<string, { label: string; classes: string }> = {
  UNREAD: { label: "Unread", classes: "bg-amber/10 text-amber border-amber/30" },
  READ: { label: "Read", classes: "bg-text-dim/10 text-text-dim border-border-hover/30" },
  REPLIED: { label: "Replied", classes: "bg-green-primary/10 text-green-primary border-green-primary/30" },
  ARCHIVED: { label: "Archived", classes: "bg-border-hover/10 text-text-faint border-border-hover/30" },
}

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? { label: status, classes: "bg-border-hover/10 text-text-dim border-border-hover/30" }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-body font-semibold border ${config.classes}`}>
      {config.label}
    </span>
  )
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleDateString("en-KE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

function formatDateTime(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleString("en-KE", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default function ContactAdminPage() {
  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [pagination, setPagination] = useState<PaginationData>({ page: 1, limit: 20, total: 0, totalPages: 0 })
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null)
  const [replyText, setReplyText] = useState("")
  const [statusFilter, setStatusFilter] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const fetchMessages = useCallback(async (page = 1) => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" })
      if (statusFilter) params.set("status", statusFilter)
      const res = await fetch(`/api/admin/contact?${params}`)
      if (!res.ok) throw new Error("Failed to fetch messages")
      const json = await res.json() as { success: boolean; data: ContactMessage[]; pagination: PaginationData }
      setMessages(json.data)
      setPagination(json.pagination)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load messages")
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    void fetchMessages(1)
  }, [fetchMessages])

  async function handleStatusUpdate(id: string, status: string, reply?: string) {
    setError(null)
    setActionSuccess(null)

    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token")
        const { csrfToken } = await csrfRes.json() as { csrfToken: string }

        const body: Record<string, string> = { status }
        if (reply) body.replyText = reply

        const res = await fetch(`/api/admin/contact/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify(body),
        })
        const data = await res.json() as { success: boolean; error?: string; data?: ContactMessage }
        if (!res.ok) throw new Error(data.error || "Failed to update")

        setActionSuccess(`Message marked as ${status.toLowerCase()}`)

        if (data.data && selectedMessage?.id === id) {
          setSelectedMessage(data.data)
        }

        setReplyText("")
        void fetchMessages(pagination.page)

        setTimeout(() => setActionSuccess(null), 3000)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  /** Deletes the message for good. Only super admins hold contact:delete; others see the 403 as an error. */
  async function handleDelete(id: string) {
    setError(null)
    setActionSuccess(null)

    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token")
        const { csrfToken } = await csrfRes.json() as { csrfToken: string }

        const res = await fetch(`/api/admin/contact/${id}`, {
          method: "DELETE",
          headers: { "x-csrf-token": csrfToken },
        })
        const data = await res.json() as { success: boolean; error?: string }
        if (!res.ok) throw new Error(res.status === 403 ? "Only a super admin can delete messages" : data.error || "Failed to delete")

        setActionSuccess("Message deleted")
        setSelectedMessage(null)
        setConfirmingDelete(false)
        void fetchMessages(pagination.page)

        setTimeout(() => setActionSuccess(null), 3000)
      } catch (err) {
        setConfirmingDelete(false)
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  function handleSelectMessage(msg: ContactMessage) {
    setConfirmingDelete(false)
    setSelectedMessage(msg)
    setReplyText("")
    setError(null)
    setActionSuccess(null)

    if (msg.status === "UNREAD") {
      void handleStatusUpdate(msg.id, "READ")
    }
  }

  const counts = {
    total: pagination.total,
    unread: messages.filter((m) => m.status === "UNREAD").length,
    replied: messages.filter((m) => m.status === "REPLIED").length,
  }

  return (
    <div>
      {/* Header */}
      <header className="h-14 border-b border-border-default bg-bg-secondary px-6 flex items-center">
        <h1 className="text-sm font-body font-semibold text-text-primary tracking-wide">Contact Messages</h1>
      </header>

      <div className="p-6 space-y-4">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: "Total", value: counts.total, color: "var(--text-dim)" },
            { label: "Unread", value: counts.unread, color: "var(--amber)" },
            { label: "Replied", value: counts.replied, color: "var(--green-primary)" },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-bg-secondary border border-border-default rounded p-3">
              <div className="text-xl font-body font-bold" style={{ color }}>{value}</div>
              <div className="text-[10px] font-body text-text-faint">{label}</div>
            </div>
          ))}
        </div>

        {/* Status Filter */}
        <div className="flex gap-2">
          {[
            { label: "All", value: null },
            { label: "Unread", value: "UNREAD" },
            { label: "Read", value: "READ" },
            { label: "Replied", value: "REPLIED" },
            { label: "Archived", value: "ARCHIVED" },
          ].map(({ label, value }) => (
            <button
              key={label}
              onClick={() => setStatusFilter(value)}
              className={`px-3 py-1.5 rounded text-[11px] font-body font-semibold border transition-all ${
                statusFilter === value
                  ? "bg-green-primary/10 border-green-primary/30 text-green-primary"
                  : "bg-bg-secondary border-border-default text-text-faint hover:text-text-dim hover:border-border-hover"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Error / Success messages */}
        {error && (
          <div className="p-2.5 bg-red/10 border border-red/30 rounded text-[11px] font-body text-red">
            {error}
          </div>
        )}
        {actionSuccess && (
          <div className="p-2.5 bg-green-primary/10 border border-green-primary/30 rounded text-[11px] font-body text-green-primary">
            {actionSuccess}
          </div>
        )}

        {/* Main Content */}
        <div className="flex flex-col gap-4 lg:flex-row">
          {/* Message List */}
          <div className={`bg-bg-secondary border border-border-default rounded-lg overflow-hidden w-full ${selectedMessage ? "lg:w-1/2" : ""} transition-all`}>
            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Loader2 className="w-6 h-6 text-green-primary animate-spin mb-3" />
                <p className="text-xs font-body text-text-faint">Loading messages...</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Inbox className="w-8 h-8 text-text-faint mb-3" />
                <p className="text-sm font-body text-text-faint">No messages found</p>
              </div>
            ) : (
              <div className="divide-y divide-border-default">
                {messages.map((msg) => (
                  <button
                    key={msg.id}
                    onClick={() => handleSelectMessage(msg)}
                    className={`w-full text-left p-4 hover:bg-bg-card transition-colors ${
                      selectedMessage?.id === msg.id ? "bg-bg-card border-l-2 border-l-green-primary" : ""
                    } ${msg.status === "UNREAD" ? "bg-bg-secondary" : ""}`}
                  >
                    <div className="flex items-start justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-body font-semibold ${msg.status === "UNREAD" ? "text-text-primary" : "text-text-dim"}`}>
                          {msg.name}
                        </span>
                        <StatusBadge status={msg.status} />
                      </div>
                      <span className="text-[10px] font-body text-text-faint shrink-0 ml-2">{formatDate(msg.createdAt)}</span>
                    </div>
                    <div className="text-xs font-body font-semibold text-text-dim mb-1 truncate">{msg.subject}</div>
                    <p className="text-[11px] font-body text-text-faint leading-relaxed truncate">{msg.message}</p>
                  </button>
                ))}
              </div>
            )}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border-default">
                <span className="text-[10px] font-body text-text-faint">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => void fetchMessages(pagination.page - 1)}
                    disabled={pagination.page <= 1}
                    className="p-1.5 rounded border border-border-default text-text-faint hover:text-text-dim hover:border-border-hover disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void fetchMessages(pagination.page + 1)}
                    disabled={pagination.page >= pagination.totalPages}
                    className="p-1.5 rounded border border-border-default text-text-faint hover:text-text-dim hover:border-border-hover disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Detail Panel */}
          {selectedMessage && (
            <div className="w-full lg:w-1/2 bg-bg-secondary border border-border-default rounded-lg overflow-hidden flex flex-col">
              {/* Detail Header */}
              <div className="flex items-center justify-between px-5 py-3 border-b border-border-default">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-green-primary" />
                  <span className="text-xs font-body font-semibold text-text-primary">Message Detail</span>
                </div>
                <button
                  onClick={() => {
                    setSelectedMessage(null)
                    setConfirmingDelete(false)
                    setReplyText("")
                  }}
                  className="p-1 rounded hover:bg-bg-elevated text-text-faint hover:text-text-dim transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Detail Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Sender Info */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-body font-bold text-text-primary">{selectedMessage.name}</h2>
                    <StatusBadge status={selectedMessage.status} />
                  </div>
                  <a
                    href={`mailto:${selectedMessage.email}`}
                    className="flex items-center gap-1.5 text-[11px] font-body text-cyan hover:underline"
                  >
                    <Mail className="w-3 h-3" />
                    {selectedMessage.email}
                  </a>
                  <div className="text-[10px] font-body text-text-faint">
                    Received: {formatDateTime(selectedMessage.createdAt)}
                  </div>
                </div>

                {/* Subject & Message */}
                <div className="space-y-2">
                  <div className="text-xs font-body font-semibold text-text-dim">{selectedMessage.subject}</div>
                  {selectedMessage.subject === PHOTO_REMOVAL_SUBJECT && (
                    <Link
                      href="/admin/photos/hidden"
                      className="inline-block text-[11px] font-body text-green-primary hover:underline"
                    >
                      Hide a site photo →
                    </Link>
                  )}
                  <div className="bg-bg-card border border-border-default rounded p-4">
                    <p className="text-[12px] font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">
                      {selectedMessage.message}
                    </p>
                  </div>
                </div>

                {/* Existing Reply */}
                {selectedMessage.replyText && (
                  <div className="pl-3 border-l-2 border-green-primary/30 space-y-1">
                    <div className="text-[10px] font-body text-green-primary">
                      Reply sent {selectedMessage.repliedAt ? formatDateTime(selectedMessage.repliedAt) : ""}
                    </div>
                    <p className="text-[11px] font-mono text-text-dim leading-relaxed whitespace-pre-wrap">
                      {selectedMessage.replyText}
                    </p>
                  </div>
                )}

                {/* Reply Form */}
                {selectedMessage.status !== "ARCHIVED" && (
                  <div className="space-y-3 pt-2">
                    <div>
                      <label
                        htmlFor="reply-text"
                        className="block text-[11px] font-body text-text-faint mb-1.5"
                      >
                        {selectedMessage.status === "REPLIED" ? "Update Reply" : "Reply"}
                      </label>
                      <textarea
                        id="reply-text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        rows={4}
                        placeholder="Type your reply to this message..."
                        className="w-full bg-bg-card border border-border-default rounded px-3 py-2 text-xs font-body text-text-secondary placeholder:text-text-faint focus:outline-none focus:border-green-primary/50 resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              {selectedMessage.status !== "ARCHIVED" && (
                <div className="px-5 py-3 border-t border-border-default space-y-2">
                  <div className="flex gap-2">
                    {selectedMessage.status === "UNREAD" && (
                      <button
                        onClick={() => void handleStatusUpdate(selectedMessage.id, "READ")}
                        disabled={isPending}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-text-dim/10 hover:bg-text-dim/20 border border-border-hover/30 rounded text-[11px] font-body font-semibold text-text-dim transition-all disabled:opacity-50"
                      >
                        <Eye className="w-3 h-3" />
                        Mark Read
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (replyText.trim()) {
                          void handleStatusUpdate(selectedMessage.id, "REPLIED", replyText.trim())
                        }
                      }}
                      disabled={isPending || !replyText.trim()}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-green-primary/10 hover:bg-green-primary/20 border border-green-primary/30 rounded text-[11px] font-body font-semibold text-green-primary transition-all disabled:opacity-50"
                    >
                      {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                      Send Reply
                    </button>
                    <button
                      onClick={() => void handleStatusUpdate(selectedMessage.id, "ARCHIVED")}
                      disabled={isPending}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 bg-border-hover/10 hover:bg-border-hover/20 border border-border-hover/30 rounded text-[11px] font-body font-semibold text-text-faint transition-all disabled:opacity-50"
                    >
                      <Archive className="w-3 h-3" />
                      Archive
                    </button>
                  </div>
                </div>
              )}

              {/* Delete: two steps, so one stray click cannot erase a message */}
              <div className="px-5 py-3 border-t border-border-default flex items-center justify-end gap-2">
                {confirmingDelete ? (
                  <>
                    <span className="mr-auto text-[11px] font-body text-red">Delete this message for good?</span>
                    <button
                      onClick={() => setConfirmingDelete(false)}
                      disabled={isPending}
                      className="px-3 py-2 border border-border-hover/30 rounded text-[11px] font-body font-semibold text-text-dim hover:bg-bg-elevated transition-all disabled:opacity-50"
                    >
                      Keep
                    </button>
                    <button
                      onClick={() => void handleDelete(selectedMessage.id)}
                      disabled={isPending}
                      className="flex items-center gap-1.5 px-3 py-2 bg-red/10 hover:bg-red/20 border border-red/40 rounded text-[11px] font-body font-semibold text-red transition-all disabled:opacity-50"
                    >
                      {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                      Delete
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setConfirmingDelete(true)}
                    disabled={isPending}
                    className="flex items-center gap-1.5 px-3 py-2 border border-border-hover/30 rounded text-[11px] font-body font-semibold text-text-faint hover:text-red hover:border-red/40 transition-all disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete message
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
