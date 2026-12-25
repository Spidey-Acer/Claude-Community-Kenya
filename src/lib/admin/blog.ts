/** The rules for creating, editing, publishing and deleting blog posts. See ./common. */
import { z } from "zod"
import { blogCoverSchema } from "@/lib/blog-cover"
import { zodSanitizeString, zodSanitizeMultilineText } from "@/lib/input-sanitization"
import { toSlug } from "@/lib/utils"
import { BlogStatus, Audience, Intent, type BlogPost } from "@/generated/prisma/client"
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

const blogSchema = z.object({
  title: z.string().min(3).max(200).transform(zodSanitizeString).pipe(stillAtLeast(3)),
  excerpt: z.string().min(10).max(500).transform(zodSanitizeString).pipe(stillAtLeast(10)),
  content: z.string().min(50).transform(zodSanitizeMultilineText()).pipe(stillAtLeast(50)),
  coverImage: blogCoverSchema,
  author: z.string().max(100).transform(zodSanitizeString),
  tags: z.array(z.string().max(50).transform(zodSanitizeString)).max(10),
  status: z.nativeEnum(BlogStatus).default("DRAFT"),
  featured: z.boolean().optional().default(false),
  readingTime: z.number().int().min(1).optional(),
  audiences: z.array(z.nativeEnum(Audience)).optional(),
  intents: z.array(z.nativeEnum(Intent)).optional(),
})

const updateSchema = z.object({
  title: z.string().min(3).max(200).transform(zodSanitizeString).pipe(stillAtLeast(3)).optional(),
  excerpt: z.string().min(10).max(500).transform(zodSanitizeString).pipe(stillAtLeast(10)).optional(),
  content: z.string().min(50).transform(zodSanitizeMultilineText()).pipe(stillAtLeast(50)).optional(),
  coverImage: blogCoverSchema,
  author: z.string().max(100).transform(zodSanitizeString).optional(),
  tags: z.array(z.string().max(50).transform(zodSanitizeString)).max(10).optional(),
  status: z.nativeEnum(BlogStatus).optional(),
  featured: z.boolean().optional(),
  readingTime: z.number().int().min(1).nullable().optional(),
  audiences: z.array(z.nativeEnum(Audience)).optional(),
  intents: z.array(z.nativeEnum(Intent)).optional(),
})

export type BlogCreateValues = z.output<typeof blogSchema>
export type BlogUpdateValues = z.output<typeof updateSchema>

/** `data` holds the values createBlogPost saves; it adds the slug, author id and publish date. */
export const cleanBlogCreate = (body: unknown) => blogSchema.transform(wellFormed).safeParse(body)
/** `data` holds the values updateBlogPost saves; it adds the publish date. */
export const cleanBlogUpdate = (body: unknown) => updateSchema.transform(wellFormed).safeParse(body)

export async function createBlogPost(
  values: BlogCreateValues,
  actor: Actor,
  db: Db,
  options: AdminOptions = {},
): Promise<Saved<BlogPost>> {
  const slug = toSlug(values.title) + "-" + Date.now().toString(36)

  const post = await db.blogPost.create({
    data: {
      ...values,
      slug,
      authorId: actor.id,
      publishedAt: values.status === "PUBLISHED" ? new Date() : null,
    },
  })

  await recordAudit(
    actor,
    { action: "CREATE", entity: "BlogPost", entityId: post.id, changes: { title: values.title } },
    db,
    options,
  )
  return { ok: true, record: post }
}

/** Publishing is an update with status PUBLISHED. */
export async function updateBlogPost(
  id: string,
  values: BlogUpdateValues,
  actor: Actor,
  db: Db,
  options: AdminOptions = {},
): Promise<Saved<BlogPost> | NotFound> {
  const existing = await db.blogPost.findUnique({ where: { id } })
  if (!existing) return { ok: false, reason: "not_found" }

  const wasPublished = existing.status !== "PUBLISHED" && values.status === "PUBLISHED"

  const data = {
    ...values,
    ...(wasPublished ? { publishedAt: new Date() } : {}),
  }
  const updated = await db.blogPost.update({ where: { id }, data })

  const action = values.status === "PUBLISHED" ? "PUBLISH" : "UPDATE"
  await recordAudit(
    actor,
    { action, entity: "BlogPost", entityId: id, changes: changedFields(existing, data) },
    db,
    options,
  )
  return { ok: true, record: updated }
}

export async function deleteBlogPost(
  id: string,
  actor: Actor,
  db: Db,
  options: AdminOptions = {},
): Promise<Saved<BlogPost> | NotFound> {
  const existing = await db.blogPost.findUnique({ where: { id } })
  if (!existing) return { ok: false, reason: "not_found" }

  await db.blogPost.delete({ where: { id } })

  await recordAudit(
    actor,
    { action: "DELETE", entity: "BlogPost", entityId: id, changes: { title: existing.title } },
    db,
    options,
  )
  return { ok: true, record: existing }
}
