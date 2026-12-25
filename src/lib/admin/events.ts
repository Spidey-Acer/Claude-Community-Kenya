/** The rules for creating, editing and deleting events. See ./common. */
import { z } from "zod"
import { zodSanitizeString, zodSanitizeUrl, zodSanitizeMultilineText } from "@/lib/input-sanitization"
import { toSlug } from "@/lib/utils"
import { EventType, EventStatus, Audience, Intent, type Event } from "@/generated/prisma/client"
import {
  changedFields,
  recordAudit,
  stillAtLeast,
  wellFormed,
  type Actor,
  type AdminOptions,
  type Db,
  type NotFound,
  type Saved,
} from "./common"

const eventSchema = z.object({
  title: z.string().min(3).max(200).transform(zodSanitizeString).pipe(stillAtLeast(3)),
  description: z.string().min(10).max(500).transform(zodSanitizeString).pipe(stillAtLeast(10)),
  fullDescription: z.string().max(5000).optional().transform(v => v ? zodSanitizeMultilineText(5000)(v) : undefined),
  date: z.string().datetime(),
  time: z.string().max(50).transform(zodSanitizeString),
  venue: z.string().max(200).transform(zodSanitizeString),
  city: z.string().max(100).transform(zodSanitizeString),
  type: z.nativeEnum(EventType),
  status: z.nativeEnum(EventStatus),
  registrationUrl: z.string().url().optional().transform(v => v ? zodSanitizeUrl(v) : undefined),
  lumaUrl: z.string().url().optional().transform(v => v ? zodSanitizeUrl(v) : undefined),
  host: z.string().max(200).optional().transform(v => v ? zodSanitizeString(v) : undefined),
  partnerOrg: z.string().max(200).optional().transform(v => v ? zodSanitizeString(v) : undefined),
  highlights: z.array(z.string().max(200).transform(zodSanitizeString)).optional(),
  agenda: z.array(z.string().max(200).transform(zodSanitizeString)).optional(),
  attendeeCount: z.number().int().min(0).optional(),
  capacity: z.number().int().min(0).optional(),
  posterUrl: z.string().url().optional().transform(v => v ? zodSanitizeUrl(v) : undefined),
  photosUrl: z.string().url().optional().transform(v => v ? zodSanitizeUrl(v) : undefined),
  featured: z.boolean().optional().default(false),
  audiences: z.array(z.nativeEnum(Audience)).optional(),
  intents: z.array(z.nativeEnum(Intent)).optional(),
})

const updateSchema = z.object({
  title: z.string().min(3).max(200).transform(zodSanitizeString).pipe(stillAtLeast(3)).optional(),
  description: z.string().min(10).max(500).transform(zodSanitizeString).pipe(stillAtLeast(10)).optional(),
  fullDescription: z.string().max(5000).optional().transform(v => v ? zodSanitizeMultilineText(5000)(v) : undefined),
  date: z.string().datetime().optional(),
  time: z.string().max(50).transform(zodSanitizeString).optional(),
  venue: z.string().max(200).transform(zodSanitizeString).optional(),
  city: z.string().max(100).transform(zodSanitizeString).optional(),
  type: z.nativeEnum(EventType).optional(),
  status: z.nativeEnum(EventStatus).optional(),
  registrationUrl: z.string().url().optional().transform(v => v ? zodSanitizeUrl(v) : undefined),
  lumaUrl: z.string().url().optional().transform(v => v ? zodSanitizeUrl(v) : undefined),
  host: z.string().max(200).optional().transform(v => v ? zodSanitizeString(v) : undefined),
  partnerOrg: z.string().max(200).optional().transform(v => v ? zodSanitizeString(v) : undefined),
  highlights: z.array(z.string().max(200)).optional(),
  agenda: z.array(z.string().max(200)).optional(),
  attendeeCount: z.number().int().min(0).optional(),
  capacity: z.number().int().min(0).optional(),
  posterUrl: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : v),
  featured: z.boolean().optional(),
  audiences: z.array(z.nativeEnum(Audience)).optional(),
  intents: z.array(z.nativeEnum(Intent)).optional(),
})

export type EventCreateValues = z.output<typeof eventSchema>
export type EventUpdateValues = z.output<typeof updateSchema>

/** `data` holds exactly what createEvent saves, apart from the slug and the date's type. */
export const cleanEventCreate = (body: unknown) => eventSchema.transform(wellFormed).safeParse(body)
/** `data` holds exactly what updateEvent saves, apart from the date's type. */
export const cleanEventUpdate = (body: unknown) => updateSchema.transform(wellFormed).safeParse(body)

export async function createEvent(
  values: EventCreateValues,
  actor: Actor,
  db: Db,
  options: AdminOptions = {},
): Promise<Saved<Event>> {
  const slug = toSlug(values.title) + "-" + Date.now().toString(36)

  const event = await db.event.create({
    data: {
      ...values,
      slug,
      date: new Date(values.date),
    },
  })

  await recordAudit(
    actor,
    { action: "CREATE", entity: "Event", entityId: event.id, changes: { title: values.title } },
    db,
    options,
  )
  return { ok: true, record: event }
}

export async function updateEvent(
  id: string,
  values: EventUpdateValues,
  actor: Actor,
  db: Db,
  options: AdminOptions = {},
): Promise<Saved<Event> | NotFound> {
  const existing = await db.event.findUnique({ where: { id } })
  if (!existing) return { ok: false, reason: "not_found" }

  const data = {
    ...values,
    ...(values.date ? { date: new Date(values.date) } : {}),
  }
  const updated = await db.event.update({ where: { id }, data })

  const changes = changedFields(existing, data)
  await recordAudit(actor, { action: "UPDATE", entity: "Event", entityId: id, changes }, db, options)
  return { ok: true, record: updated }
}

/** The database removes or unlinks the linked rows: see eventDeleteImpact. */
export async function deleteEvent(
  id: string,
  actor: Actor,
  db: Db,
  options: AdminOptions = {},
): Promise<Saved<Event> | NotFound> {
  const existing = await db.event.findUnique({ where: { id } })
  if (!existing) return { ok: false, reason: "not_found" }

  await db.event.delete({ where: { id } })

  await recordAudit(
    actor,
    { action: "DELETE", entity: "Event", entityId: id, changes: { title: existing.title } },
    db,
    options,
  )
  return { ok: true, record: existing }
}

export interface EventDeleteImpact {
  /** Removed with the event. */
  deleted: {
    guests: number
    questionSessions: number
    questions: number
    contributions: number
    conversationsPages: number
  }
  /** Kept, but no longer tied to an event. */
  unlinked: {
    /** No album shows them. */
    photos: number
    communitySubmissions: number
    /** Impact Lab events that report back to this Conversations event. */
    conversationsLinks: number
    /** Impact Lab cohorts that ran at this event. */
    cohortLinks: number
    /** No foreign key: they keep the id of the event that is gone. */
    demoRequests: number
  }
}

/** The linked rows deleteEvent takes with it, and those it leaves behind. */
export async function eventDeleteImpact(id: string, db: Db): Promise<Saved<EventDeleteImpact> | NotFound> {
  const existing = await db.event.findUnique({ where: { id }, select: { id: true } })
  if (!existing) return { ok: false, reason: "not_found" }

  // One at a time: inside a transaction there is only one connection.
  const where = { eventId: id }
  const deleted = {
    guests: await db.eventGuest.count({ where }),
    questionSessions: await db.eventQuestionSession.count({ where }),
    questions: await db.eventQuestion.count({ where: { session: where } }),
    contributions: await db.eventContribution.count({ where }),
    conversationsPages: await db.conversationsPage.count({ where }),
  }
  const unlinked = {
    photos: await db.meetupPhoto.count({ where }),
    communitySubmissions: await db.communitySubmission.count({ where }),
    conversationsLinks: await db.impactLabEvent.count({ where: { conversationsEventId: id } }),
    cohortLinks: await db.impactLabEvent.count({ where: { publicEventId: id } }),
    demoRequests: await db.demoRequest.count({ where }),
  }

  return { ok: true, record: { deleted, unlinked } }
}
