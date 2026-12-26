import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { perMember, rateLimit, RateLimits } from "@/lib/rate-limit"
import { getSessionUserId } from "@/lib/auth-helpers"
import {
  zodSanitizeString,
  zodSanitizeMultilineText,
  zodSanitizeUrl,
  containsPromptInjection,
} from "@/lib/input-sanitization"
import { toSlug } from "@/lib/utils"
import {
  isNeedKey,
  isGiphyUrl,
  SUBMISSION_TYPES,
  MAX_MEDIA_PER_POST,
  GIPHY_KEY_PREFIX,
} from "@/lib/showcase/constants"
import { objectExists, publicUrl } from "@/lib/gallery/r2"
import { isFinalMediaKey } from "@/lib/showcase/media"

/**
 * POST /api/showcase — publish a showcase post.
 *
 * Only a SHOWCASE (the old "demo") from a verified member publishes straight
 * to APPROVED: an email round-trip is the bar, and reports are the backstop.
 * Every other type (PROJECT, TOOL, PROMPT, WORKFLOW, MCP) lands PENDING, as it
 * did on main through the community submit route, so a moderator reviews it
 * before it is public. Status, slug, userId and featured are never read from
 * the body; the schema strips unknown keys.
 */

const mediaSchema = z.object({
  key: z.string().min(1).max(300),
  url: z.string().url(),
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
  kind: z.enum(["image", "gif", "mp4"]),
  alt: z.string().max(500).optional(),
})

const bodySchema = z.object({
  type: z.enum(SUBMISSION_TYPES).default("SHOWCASE"),
  builder: z.string().max(80).optional().transform(v => (v ? zodSanitizeString(v) : undefined)),
  stack: z.array(z.string().max(40).transform(zodSanitizeString)).max(12).default([]),
  title: z.string().min(5).max(150).transform(zodSanitizeString),
  shortDescription: z.string().min(20).max(300).transform(zodSanitizeString),
  fullDescription: z.string().min(50).max(5000).transform(zodSanitizeMultilineText(5000)),
  url: z.string().url().optional().transform(v => (v ? zodSanitizeUrl(v) : undefined)),
  repoUrl: z.string().url().optional().transform(v => (v ? zodSanitizeUrl(v) : undefined)),
  tags: z.array(z.string().max(30).transform(zodSanitizeString)).max(10).default([]),
  coverImageUrl: z.string().url().optional(),
  media: z.array(mediaSchema).max(MAX_MEDIA_PER_POST).default([]),
  eventId: z.string().optional(),
  needs: z.array(z.string()).max(10).default([]).refine(
    values => values.every(isNeedKey),
    { message: "Unknown need" },
  ),
  builtWith: z
    .object({
      models: z.array(z.string().max(60).transform(zodSanitizeString)).max(10).default([]),
      skills: z.array(z.string().max(60).transform(zodSanitizeString)).max(20).default([]),
      mcps: z.array(z.string().max(60).transform(zodSanitizeString)).max(20).default([]),
      tokensPerRun: z.number().int().positive().max(100_000_000).optional(),
    })
    .optional(),
})

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const userId = await getSessionUserId()
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Sign in to post to the showcase." },
      { status: 401 },
    )
  }

  // Storage is asked about the files before the daily limit, so a storage fault
  // does not use up one of the day's posts. The upload limit covers the asking.
  const body: unknown = await request.json().catch(() => undefined)
  const validation = bodySchema.safeParse(body)
  const isPickedGif = (key: string) => key.startsWith(GIPHY_KEY_PREFIX)
  const ownKeys = validation.success
    ? validation.data.media.map((item) => item.key).filter((key) => !isPickedGif(key) && isFinalMediaKey(key, userId))
    : []
  // Only finalize writes under that prefix, so a stored object there was checked.
  let stored: boolean[] = []
  if (ownKeys.length > 0) {
    const checks = await rateLimit(request, perMember(RateLimits.SHOWCASE_UPLOAD, userId))
    if (!checks.success) {
      return NextResponse.json(
        { success: false, error: "Too many attempts. Please try again shortly." },
        { status: 429, headers: checks.headers },
      )
    }
    try {
      stored = await Promise.all(ownKeys.map((key) => objectExists(key)))
    } catch (error) {
      console.error("[SHOWCASE] Could not check the stored media:", error instanceof Error ? error.name : "error")
      return NextResponse.json(
        { success: false, error: "Your files could not be checked just now. Please try again." },
        { status: 503 },
      )
    }
  }

  // Per member, after sign-in: per IP, one venue's Wi-Fi shared 3 posts a day
  // across the whole room (incident 2026-11-29).
  const rateLimitResult = await rateLimit(request, perMember(RateLimits.SHOWCASE_POST, userId))
  if (!rateLimitResult.success) {
    return NextResponse.json(
      {
        success: false,
        error: `You've reached the limit of ${RateLimits.SHOWCASE_POST.maxRequests} posts in 24 hours. Please try again later.`,
      },
      { status: 429, headers: rateLimitResult.headers },
    )
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerified: true, active: true, firstName: true, lastName: true },
  })
  if (!user?.active || !user.emailVerified) {
    return NextResponse.json(
      { success: false, error: "Verify your email address to post to the showcase." },
      { status: 403 },
    )
  }

  if (body === undefined) {
    return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 })
  }

  if (!validation.success) {
    const details: Record<string, string> = {}
    for (const issue of validation.error.issues) {
      const key = issue.path[0]
      if (key && !details[String(key)]) details[String(key)] = issue.message
    }
    return NextResponse.json(
      { success: false, error: "Validation failed", details },
      { status: 400 },
    )
  }

  const data = validation.data

  // Media descriptors arrive from the browser, so nothing in them is evidence.
  // Two things have to be re-established server-side:
  //
  //   1. The key must sit under this member's own pending prefix — the prefix
  //      finalize writes and the only place they are allowed to claim from.
  //      Without this a member could publish another member's not-yet-posted
  //      upload by guessing or replaying its key.
  //   2. The URL is re-derived from that key rather than taken as given.
  //      `z.string().url()` accepts any URL on the internet, so a fabricated
  //      descriptor could otherwise hang an arbitrary external image inside an
  //      APPROVED post — and there is no queue in front of it to catch that.
  //
  // Width, height and kind stay as supplied. They are layout hints for an
  // object we have now confirmed is ours, and re-sniffing would mean a second
  // round trip to R2 for something finalize already checked.
  // A picked GIF is the one exception: it is never uploaded, so it has no R2
  // object and no key to check. It keeps its own URL, which means the host has
  // to be pinned instead — otherwise `key: "giphy:anything"` becomes a way to
  // put any URL on the internet into an APPROVED post, which is the exact hole
  // the prefix check above exists to close.
  const badMedia = data.media.find(item =>
    isPickedGif(item.key)
      ? item.kind !== "gif" || !isGiphyUrl(item.url)
      : !isFinalMediaKey(item.key, userId),
  )
  if (badMedia || stored.includes(false)) {
    return NextResponse.json(
      { success: false, error: "Validation failed", details: { media: "Unknown upload" } },
      { status: 400 },
    )
  }

  const media = data.media.map(item => ({
    ...item,
    url: isPickedGif(item.key) ? item.url : publicUrl(item.key),
  }))

  // The cover has to be one of the images just verified, not a free-text URL.
  if (data.coverImageUrl && !media.some(item => item.url === data.coverImageUrl)) {
    return NextResponse.json(
      {
        success: false,
        error: "Validation failed",
        details: { coverImageUrl: "Cover image must be one of the uploaded files" },
      },
      { status: 400 },
    )
  }

  const slug = toSlug(data.title) + "-" + Date.now().toString(36)

  if (containsPromptInjection([data.title, data.shortDescription, data.fullDescription].join(" "))) {
    console.warn("[SHOWCASE] Potential prompt injection detected in post:", slug)
  }

  // An unknown eventId is a client bug, and silently dropping it would lose
  // the provenance the post was written to claim.
  if (data.eventId) {
    const event = await prisma.event.findUnique({
      where: { id: data.eventId },
      select: { id: true },
    })
    if (!event) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: { eventId: "Unknown event" } },
        { status: 400 },
      )
    }
  }

  const isProject = data.type === "PROJECT"

  try {
    await prisma.communitySubmission.create({
      data: {
        userId,
        type: data.type,
        title: data.title,
        slug,
        shortDescription: data.shortDescription,
        fullDescription: data.fullDescription,
        url: data.url,
        repoUrl: data.repoUrl,
        tags: data.tags,
        coverImageUrl: data.coverImageUrl,
        media,
        eventId: data.eventId,
        needs: data.needs,
        builtWith: isProject
          ? { models: [], skills: data.stack, mcps: [] }
          : (data.builtWith ?? undefined),
        submitterName: isProject && data.builder
          ? data.builder
          : `${user.firstName} ${user.lastName}`.trim(),
        status: data.type === "SHOWCASE" ? "APPROVED" : "PENDING",
        lastActivityAt: new Date(),
      },
    })

    return NextResponse.json({ success: true, data: { slug } }, { status: 201 })
  } catch (error) {
    console.error("[SHOWCASE] Failed to create post:", error)
    return NextResponse.json(
      { success: false, error: "Failed to publish. Please try again." },
      { status: 500 },
    )
  }
}
