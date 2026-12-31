import { notFound } from "next/navigation"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { BlogForm } from "../../BlogForm"
import { decodeForEdit } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function EditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const row = await prisma.blogPost.findUnique({ where: { id } })
  if (!row) notFound()
  const post = decodeForEdit(row)

  return <BlogForm post={{ ...post, tags: Array.isArray(post.tags) ? (post.tags as string[]) : [] }} />
}
