"use client"

/**
 * ShowcaseComposer — the /showcase/submit form.
 *
 * A type select at the top switches the form: a PROJECT is a write-up with a
 * builder, a stack and links (no media; it waits in the moderation queue),
 * and only a SHOWCASE carries the media uploader and needs chips.
 *
 * Same submission contract as the rest of the site's Karibu forms (CSRF
 * token fetched on mount, field-level errors read from the API's `details`
 * object) plus the showcase-specific pieces: a
 * media uploader, an emoji picker and a GIF picker on the full description,
 * a cover-image pick from the uploaded media, event linking, and the
 * needs/builtWith chips.
 *
 * Renders one of three states depending on `authState`: a sign-in prompt for
 * guests, a verify-email prompt for unverified members, and the form itself
 * for everyone else. The gate itself runs server-side in page.tsx — this
 * component just renders whichever state it's told.
 */

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Send, Plus, X, AlertTriangle, CheckCircle2, LogIn, Mail } from "lucide-react"
import {
  Button,
  EMPTY_TITLE,
  Field,
  H1,
  INPUT,
  INPUT_INVALID,
  LEAD,
  LINK,
  type FieldControlProps,
} from "@/components/karibu/kit"
import { KaribuSelect } from "@/components/karibu/KaribuSelect"
import { MediaUploader } from "@/components/karibu/showcase/MediaUploader"
import { EmojiPicker } from "@/components/karibu/showcase/EmojiPicker"
import { GifPicker } from "@/components/karibu/showcase/GifPicker"
import { NEEDS_OPTIONS, NEED_LABELS, SUBMISSION_TYPES, TYPE_LABELS, type NeedKey, type SubmissionType } from "@/lib/showcase/constants"
import type { MediaDescriptor } from "@/lib/showcase/media"

const WRAP = "mx-auto max-w-[880px] px-5 md:px-10"

/** Title of one card of the form. */
const CARD_TITLE = "font-display text-subtitle font-medium text-ink"
/** The card itself. */
const FORM_CARD = "rounded-card border border-sand bg-paper-card p-5"
/** A small label above a group of controls that is not itself a form field. */
const GROUP_LABEL = "mb-2 font-body text-small font-semibold text-ink-soft"

const CONTROL = `${INPUT} ${INPUT_INVALID}`

export interface ComposerEventOption {
  id: string
  title: string
  date: string
  city: string
}

export type ComposerAuthState =
  | { status: "guest" }
  | { status: "unverified" }
  | { status: "ready"; events: ComposerEventOption[] }

interface ShowcaseComposerProps {
  authState: ComposerAuthState
  /**
   * Rendered inside the member dashboard (/dashboard/submit): no page-level
   * intro or container (the shell supplies both) and, after posting, the
   * member stays in the dashboard with a link to the live post instead of
   * being sent out to the public showcase.
   */
  inShell?: boolean
}

export function ShowcaseComposer({ authState, inShell = false }: ShowcaseComposerProps) {
  if (authState.status === "guest") return <SignInPrompt />
  if (authState.status === "unverified") return <VerifyEmailPrompt />
  return <ComposerForm events={authState.events} inShell={inShell} />
}

function SignInPrompt() {
  return (
    <section className={`${WRAP} py-10`} aria-label="Sign in to post to the showcase">
      <div className={`${FORM_CARD} mx-auto flex max-w-md flex-col items-start gap-3`}>
        <LogIn className="size-6 text-clay" aria-hidden="true" />
        <h1 className={EMPTY_TITLE}>Sign in to post</h1>
        <p className="font-body text-body text-ink-soft">
          The showcase is where members share what they&apos;ve built with Claude. Sign in with your CCK account
          to post.
        </p>
        <Button href="/login?callbackUrl=/showcase/submit" className="w-full">
          Sign in
        </Button>
      </div>
    </section>
  )
}

function VerifyEmailPrompt() {
  const [csrfToken, setCsrfToken] = useState("")
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle")
  const [message, setMessage] = useState("")
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => setCsrfToken(d.csrfToken))
      .catch(() => {
        setStatus("error")
        setMessage("Couldn't initialize this page. Refresh and try again.")
      })
  }, [])

  function handleResend() {
    if (!csrfToken) return
    startTransition(async () => {
      try {
        const res = await fetch("/api/resend-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
        })
        const json = await res.json()
        if (!res.ok || !json.success) {
          setStatus("error")
          setMessage(json.error || "Could not send the email. Please try again.")
          return
        }
        setStatus("sent")
        setMessage(json.message || "Verification email sent. Check your inbox.")
      } catch {
        setStatus("error")
        setMessage("Network error. Please check your connection and try again.")
      }
    })
  }

  return (
    <section className={`${WRAP} py-10`} aria-label="Verify your email to post to the showcase">
      <div className={`${FORM_CARD} mx-auto flex max-w-md flex-col items-start gap-3`}>
        <Mail className="size-6 text-clay" aria-hidden="true" />
        <h1 className={EMPTY_TITLE}>Verify your email</h1>
        <p className="font-body text-body text-ink-soft">
          Posting to the showcase needs a verified email address. Check your inbox for the link, or resend it
          below.
        </p>
        <Button
          onClick={handleResend}
          loading={isPending}
          disabled={!csrfToken || status === "sent"}
          className="w-full"
        >
          {status === "sent" ? "Sent" : "Resend verification email"}
        </Button>
        {status === "sent" && (
          <p role="status" className="flex items-start gap-1.5 font-body text-small text-success">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {message}
          </p>
        )}
        {status === "error" && (
          <p role="alert" className="flex items-start gap-1.5 font-body text-small text-error">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {message}
          </p>
        )}
      </div>
    </section>
  )
}

/** Generic add/remove pair for the tag-style inputs (project tags, models, skills, mcps). */
function useTagList(max: number) {
  const [items, setItems] = useState<string[]>([])
  const [input, setInput] = useState("")

  function add() {
    const value = input.trim()
    if (value && items.length < max && !items.includes(value)) {
      setItems((prev) => [...prev, value])
      setInput("")
    }
  }

  function remove(value: string) {
    setItems((prev) => prev.filter((v) => v !== value))
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault()
      add()
    }
  }

  return { items, setItems, input, setInput, add, remove, onKeyDown }
}

function ComposerForm({ events, inShell = false }: { events: ComposerEventOption[]; inShell?: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [csrfToken, setCsrfToken] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  // Set once a non-SHOWCASE post is accepted: it is PENDING, so its page would 404.
  const [awaitingReview, setAwaitingReview] = useState(false)
  // Slug of the post just published; only set in the dashboard, where the
  // member stays put instead of being routed to the public page.
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null)

  const [type, setType] = useState<SubmissionType>("SHOWCASE")
  const [builder, setBuilder] = useState("")
  const [title, setTitle] = useState("")
  const [shortDescription, setShortDescription] = useState("")
  const [fullDescription, setFullDescription] = useState("")
  const [projectUrl, setProjectUrl] = useState("")
  const [repoUrl, setRepoUrl] = useState("")
  const [eventId, setEventId] = useState("")
  const [needs, setNeeds] = useState<NeedKey[]>([])
  const [media, setMedia] = useState<MediaDescriptor[]>([])
  const [coverImageUrl, setCoverImageUrl] = useState<string | undefined>(undefined)
  const [tokensPerRun, setTokensPerRun] = useState("")

  const stack = useTagList(12)
  const tags = useTagList(10)
  const models = useTagList(10)
  const skills = useTagList(20)
  const mcps = useTagList(20)

  const descriptionRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => setCsrfToken(d.csrfToken))
      .catch(() =>
        // Without a token the submit button stays disabled — say why instead
        // of leaving the form silently bricked.
        setError("Couldn't initialize the form. Refresh the page and try again.")
      )
  }, [])

  // A cover pick whose upload has since been removed from the gallery cannot
  // stay selected — the server rejects a coverImageUrl that is not one of the
  // submitted media URLs. Derived rather than corrected in an effect: the
  // selection is only ever valid *relative to* the current media, so reading
  // it that way at render leaves no window where the two disagree. When
  // nothing is picked, the first image is the cover — a post with visual
  // media must never publish without a card thumbnail.
  const explicitCoverImageUrl =
    coverImageUrl && media.some((m) => m.url === coverImageUrl) ? coverImageUrl : undefined
  const effectiveCoverImageUrl =
    explicitCoverImageUrl ?? media.find((m) => m.kind !== "mp4")?.url

  function insertEmoji(char: string) {
    const el = descriptionRef.current
    if (!el) {
      setFullDescription((prev) => prev + char)
      return
    }
    const start = el.selectionStart ?? fullDescription.length
    const end = el.selectionEnd ?? fullDescription.length
    const next = fullDescription.slice(0, start) + char + fullDescription.slice(end)
    setFullDescription(next)
    requestAnimationFrame(() => {
      el.focus()
      el.selectionStart = el.selectionEnd = start + char.length
    })
  }

  function toggleNeed(key: NeedKey) {
    setNeeds((prev) => (prev.includes(key) ? prev.filter((n) => n !== key) : [...prev, key]))
  }

  const isProject = type === "PROJECT"
  const isShowcase = type === "SHOWCASE"
  const typeOptions = SUBMISSION_TYPES.map((value) => ({ value, label: TYPE_LABELS[value] }))
  const imageMedia = media.filter((m) => m.kind === "image")
  const eventOptions = [
    { value: "", label: "No linked event" },
    ...events.map((e) => ({ value: e.id, label: `${e.title} — ${e.date} (${e.city})` })),
  ]

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setFieldErrors({})

    const hasBuiltWith = models.items.length > 0 || skills.items.length > 0 || mcps.items.length > 0 || tokensPerRun.trim() !== ""

    startTransition(async () => {
      try {
        const res = await fetch("/api/showcase", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({
            type,
            ...(isProject ? { builder: builder.trim() || undefined, stack: stack.items } : {}),
            title: title.trim(),
            shortDescription: shortDescription.trim(),
            fullDescription: fullDescription.trim(),
            url: projectUrl.trim() || undefined,
            repoUrl: repoUrl.trim() || undefined,
            tags: tags.items,
            coverImageUrl: isShowcase ? effectiveCoverImageUrl : undefined,
            media: isShowcase ? media : [],
            eventId: isProject ? undefined : eventId || undefined,
            needs: type === "SHOWCASE" ? needs : [],
            builtWith: hasBuiltWith && !isProject
              ? {
                  models: models.items,
                  skills: skills.items,
                  mcps: mcps.items,
                  ...(tokensPerRun.trim() ? { tokensPerRun: Number(tokensPerRun) } : {}),
                }
              : undefined,
          }),
        })
        const json = await res.json()
        if (!res.ok || !json.success) {
          if (json.details) setFieldErrors(json.details as Record<string, string>)
          setError(json.error || "Could not publish. Please try again.")
          return
        }
        if (type !== "SHOWCASE") {
          setAwaitingReview(true)
          return
        }
        if (inShell) {
          setPublishedSlug(String(json.data.slug))
          return
        }
        router.push(`/showcase/${json.data.slug}`)
      } catch {
        setError("Network error. Please check your connection and try again.")
      }
    })
  }

  if (publishedSlug) {
    return (
      <section className={`${FORM_CARD} flex flex-col items-start gap-3`} aria-label="Post published">
        <CheckCircle2 className="size-6 text-clay" aria-hidden="true" />
        <h2 className={CARD_TITLE}>It is live.</h2>
        <p role="status" className="font-body text-body text-ink-soft">
          Your post is on the showcase now. It also appears under My submissions on your dashboard.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button href={`/showcase/${publishedSlug}`}>See it on the showcase</Button>
          <Link href="/dashboard#submissions" className={LINK}>
            Back to the dashboard
          </Link>
        </div>
      </section>
    )
  }

  if (awaitingReview) {
    return (
      <section
        className={inShell ? `${FORM_CARD} flex flex-col items-start gap-3` : `${WRAP} flex flex-col items-start gap-3 pb-12 pt-6`}
        aria-label="Submission received"
      >
        {inShell ? <h2 className={CARD_TITLE}>Thanks, it is in.</h2> : <h1 className={H1}>Thanks, it is in.</h1>}
        <p role="status" className={inShell ? "font-body text-body text-ink-soft" : `${LEAD} max-w-[600px]`}>
          Your submission will appear on the showcase once a moderator has reviewed it.
        </p>
        <Link href={inShell ? "/dashboard#submissions" : "/showcase"} className={LINK}>
          {inShell ? "Back to the dashboard" : "Back to the showcase"}
        </Link>
      </section>
    )
  }

  return (
    <>
      {!inShell && (
        <div className={`${WRAP} flex flex-col items-start gap-3 pb-4 pt-6`}>
          <h1 className={H1}>Built something with Claude?</h1>
          <p className={`${LEAD} max-w-[620px]`}>
            Share it with the community: a screenshot, a demo clip, what you need help with next.
          </p>
        </div>
      )}

      <section className={inShell ? "pb-4" : `${WRAP} pb-12 pt-2`} aria-label="Showcase post form">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className={FORM_CARD}>
              <h2 className={`${CARD_TITLE} mb-4`}>The basics</h2>
              <div className="space-y-4">
                <KaribuSelect
                  id="showcase-type"
                  label="What are you sharing?"
                  value={type}
                  onChange={(value) => setType(value as SubmissionType)}
                  options={typeOptions}
                  error={fieldErrors.type}
                />
                {isProject && (
                  <Field label="Builder" error={fieldErrors.builder}>
                    {(control) => (
                    <input
                      {...control}
                      type="text"
                      value={builder}
                      onChange={(e) => setBuilder(e.target.value)}
                      maxLength={80}
                      placeholder="Who built it? Defaults to your name"
                      className={CONTROL}
                    />
                    )}
                  </Field>
                )}
                <Field label="Title *" hint="At least 5 characters." error={fieldErrors.title}>
                  {(control) => (
                  <input
                    {...control}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    minLength={5}
                    maxLength={150}
                    placeholder="e.g. A Claude-powered farm dashboard"
                    className={CONTROL}
                  />
                  )}
                </Field>
                <Field label="Short description *" hint="20 to 300 characters." error={fieldErrors.shortDescription}>
                  {(control) => (
                  <textarea
                    {...control}
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    rows={2}
                    required
                    minLength={20}
                    maxLength={300}
                    placeholder="One or two sentences for the card view."
                    className={`${CONTROL} resize-none`}
                  />
                  )}
                </Field>

                <div>
                  <Field label="Full description *" hint="50 to 5000 characters." error={fieldErrors.fullDescription}>
                    {(control) => (
                      <>
                        <textarea
                          {...control}
                          ref={descriptionRef}
                          value={fullDescription}
                          onChange={(e) => setFullDescription(e.target.value)}
                          rows={6}
                          required
                          minLength={50}
                          maxLength={5000}
                          placeholder="What does it do, how did you build it, what would you use it for?"
                          className={`${CONTROL} resize-none`}
                        />
                        <div className="mt-2 flex items-center gap-1.5">
                          <EmojiPicker onSelect={insertEmoji} />
                        </div>
                      </>
                    )}
                  </Field>
                  {isShowcase && (
                    <div className="mt-2">
                      <p className={GROUP_LABEL}>
                        Add a GIF
                      </p>
                      <GifPicker
                        onSelect={(descriptor) => {
                          setMedia((prev) => (prev.length >= 5 ? prev : [...prev, descriptor]))
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {isShowcase && (
              <div className={FORM_CARD}>
                <h2 className={`${CARD_TITLE} mb-4`}>Media</h2>
                <MediaUploader value={media} onChange={setMedia} csrfToken={csrfToken} disabled={isPending} />
                {fieldErrors.media && <FieldError msg={fieldErrors.media} />}

                {imageMedia.length > 0 && (
                  <div className="mt-4">
                    <p className={GROUP_LABEL}>
                      Cover image
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {imageMedia.map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setCoverImageUrl(m.url)}
                          aria-pressed={effectiveCoverImageUrl === m.url}
                          aria-label={`Use as cover image${m.alt ? `: ${m.alt}` : ""}${
                            effectiveCoverImageUrl === m.url ? " (selected)" : ""
                          }`}
                          className={`size-16 overflow-hidden rounded-ctl border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay ${
                            effectiveCoverImageUrl === m.url ? "border-clay" : "border-transparent"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- R2-hosted upload thumbnail, not a Next-optimizable local asset */}
                          <img src={m.url} alt={m.alt || ""} className="size-full object-cover" />
                        </button>
                      ))}
                    </div>
                    {fieldErrors.coverImageUrl && <FieldError msg={fieldErrors.coverImageUrl} />}
                  </div>
                )}
              </div>
            )}

            <div className={FORM_CARD}>
              <h2 className={`${CARD_TITLE} mb-4`}>Links &amp; event</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={isProject ? "Demo URL" : "Project URL"} error={fieldErrors.url}>
                  {(control) => (
                  <input
                    {...control}
                    type="url"
                    value={projectUrl}
                    onChange={(e) => setProjectUrl(e.target.value)}
                    placeholder="https://..."
                    className={CONTROL}
                  />
                  )}
                </Field>
                <Field label="Repository URL" error={fieldErrors.repoUrl}>
                  {(control) => (
                  <input
                    {...control}
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className={CONTROL}
                  />
                  )}
                </Field>
              </div>
              {events.length > 0 && !isProject && (
                <div className="mt-4">
                  <KaribuSelect
                    id="showcase-event"
                    label="Linked event"
                    value={eventId}
                    onChange={setEventId}
                    options={eventOptions}
                    placeholder="No linked event"
                    error={fieldErrors.eventId}
                  />
                </div>
              )}
            </div>

            <div className={FORM_CARD}>
              <h2 className={`${CARD_TITLE} mb-4`}>Tags</h2>
              <Field label="Add tags" hint="Press Enter or comma to add each one. Up to 10." error={fieldErrors.tags}>
                {(control) => (
                  <TagInputField list={tags} placeholder="e.g. nextjs, mcp, agriculture" maxLength={30} control={control} />
                )}
              </Field>
            </div>

            {isProject && (
              <div className={FORM_CARD}>
                <h2 className={`${CARD_TITLE} mb-4`}>Stack</h2>
                <Field label="Add stack items" hint="Press Enter or comma to add each one. Up to 12." error={fieldErrors.stack}>
                  {(control) => (
                    <TagInputField list={stack} placeholder="e.g. Next.js, Claude, Postgres" maxLength={40} control={control} />
                  )}
                </Field>
              </div>
            )}

            {type === "SHOWCASE" && (
              <div className={FORM_CARD}>
                <h2 className={`${CARD_TITLE} mb-1`}>What do you need?</h2>
                <p className="mb-4 font-body text-small text-ink-muted">Optional. Pick what would help you move this forward.</p>
                <div className="flex flex-wrap gap-2">
                  {NEEDS_OPTIONS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleNeed(key)}
                      aria-pressed={needs.includes(key)}
                      className={`min-h-11 rounded-full border px-4 font-body text-small transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2 ${
                        needs.includes(key)
                          ? "border-clay bg-paper-card font-semibold text-clay"
                          : "border-sand-2 text-ink-soft hover:border-clay/50"
                      }`}
                    >
                      {NEED_LABELS[key]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isProject && (
              <div className={FORM_CARD}>
                <h2 className={`${CARD_TITLE} mb-1`}>Built with</h2>
                <p className="mb-4 font-body text-small text-ink-muted">Optional. The models, skills and MCPs behind it.</p>
                <div className="space-y-4">
                  <Field label="Models" hint="Press Enter or comma to add each one.">
                    {(control) => (
                      <TagInputField list={models} placeholder="e.g. Opus 5, Sonnet 5" maxLength={60} control={control} />
                    )}
                  </Field>
                  <Field label="Skills" hint="Press Enter or comma to add each one.">
                    {(control) => (
                      <TagInputField list={skills} placeholder="e.g. message-drafter" maxLength={60} control={control} />
                    )}
                  </Field>
                  <Field label="MCPs" hint="Press Enter or comma to add each one.">
                    {(control) => (
                      <TagInputField list={mcps} placeholder="e.g. Notion, Gmail" maxLength={60} control={control} />
                    )}
                  </Field>
                  <Field label="Tokens per run (optional)">
                    {(control) => (
                    <input
                      {...control}
                      type="number"
                      min={1}
                      value={tokensPerRun}
                      onChange={(e) => setTokensPerRun(e.target.value)}
                      placeholder="e.g. 250000"
                      className={CONTROL}
                    />
                    )}
                  </Field>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-card border border-error/30 bg-error/10 p-4 font-body text-small text-error"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </div>
            )}

            <Button
              type="submit"
              loading={isPending}
              disabled={!csrfToken}
              reason="Getting the form ready. Refresh the page if this stays."
              className="w-full"
            >
              {isPending ? (
                "Publishing..."
              ) : (
                <>
                  <Send className="size-4" aria-hidden="true" /> {isProject ? "Submit for review" : "Publish to the showcase"}
                </>
              )}
            </Button>
          </form>
      </section>
    </>
  )
}

interface TagListState {
  items: string[]
  input: string
  setInput: (v: string) => void
  add: () => void
  remove: (v: string) => void
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void
}

/**
 * The text box and chips for a tag-style list. The surrounding kit `Field`
 * supplies the label, hint and error; `control` carries the id and aria wiring.
 */
function TagInputField({
  list,
  placeholder,
  maxLength,
  control,
}: {
  list: TagListState
  placeholder: string
  maxLength: number
  control: FieldControlProps
}) {
  return (
    <div className="space-y-2">
      {list.items.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Added so far">
          {list.items.map((item) => (
            <li
              key={item}
              className="inline-flex items-center gap-1.5 rounded-full border border-sand-2 bg-paper py-1 pl-3 pr-1 font-body text-small text-ink-soft"
            >
              {item}
              <button
                type="button"
                onClick={() => list.remove(item)}
                className="inline-flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors hover:text-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
                aria-label={`Remove ${item}`}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          {...control}
          type="text"
          value={list.input}
          onChange={(e) => list.setInput(e.target.value)}
          onKeyDown={list.onKeyDown}
          maxLength={maxLength}
          placeholder={placeholder}
          className={`${CONTROL} min-w-0`}
        />
        <Button variant="outline" onClick={list.add} className="shrink-0">
          <Plus className="size-4" aria-hidden="true" /> Add
        </Button>
      </div>
    </div>
  )
}

function FieldError({ msg, id }: { msg: string; id?: string }) {
  return (
    <p id={id} role="alert" className="mt-1 font-body text-small text-error">
      {msg}
    </p>
  )
}
