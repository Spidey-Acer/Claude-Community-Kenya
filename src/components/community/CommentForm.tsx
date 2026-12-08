"use client"

import { useId, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Send } from "lucide-react"
import { Button, Field, INPUT } from "@/components/karibu/kit"

interface CommentFormProps {
  slug: string
}

export function CommentForm({ slug }: CommentFormProps) {
  const [authorName, setAuthorName] = useState("")
  const [content, setContent] = useState("")
  const [isPending, startTransition] = useTransition()
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const errorId = useId()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token")
        const { csrfToken } = await csrfRes.json()

        const res = await fetch(`/api/community/${slug}/comment`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-csrf-token": csrfToken,
          },
          body: JSON.stringify({
            authorName: authorName.trim() || undefined,
            content: content.trim(),
          }),
        })

        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to submit comment")

        // The API says whether the comment was auto-approved (verified
        // members) or held for moderation — show the right message, and
        // refresh so an approved comment appears in the list immediately.
        setSuccessMessage(
          data.message ??
            (data.published ? "Comment posted." : "Your comment is pending approval.")
        )
        setContent("")
        setAuthorName("")
        if (data.published) router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  if (successMessage) {
    return (
      <div role="status" className="rounded-card border border-success/30 bg-success/10 p-4">
        <p className="font-inter text-body font-medium text-success">{successMessage} Thank you!</p>
        <Button variant="quiet" onClick={() => setSuccessMessage(null)} className="mt-2">
          Write another comment
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          id={errorId}
          role="alert"
          className="rounded-card border border-error/30 bg-error/10 p-3 font-inter text-small text-error"
        >
          {error}
        </div>
      )}

      <Field label="Your name" hint="Optional. Leave blank to post as Anonymous.">
        {(control) => (
          <input
            {...control}
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            maxLength={100}
            className={INPUT}
          />
        )}
      </Field>

      <Field label="Comment">
        {(control) => (
          <textarea
            {...control}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a comment..."
            rows={3}
            required
            minLength={5}
            maxLength={1000}
            aria-describedby={[control["aria-describedby"], error ? errorId : undefined].filter(Boolean).join(" ") || undefined}
            className={`${INPUT} resize-none`}
          />
        )}
      </Field>

      <Button
        type="submit"
        loading={isPending}
        disabled={content.trim().length < 5}
        reason="Write at least 5 characters to post."
        className="w-full sm:w-auto"
      >
        {isPending ? null : <Send className="size-4" aria-hidden="true" />}
        Post comment
      </Button>
    </form>
  )
}
