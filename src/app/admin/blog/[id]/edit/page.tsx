import { notFound } from "next/navigation"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { BlogForm } from "../../BlogForm"

export const dynamic = "force-dynamic"

export default async function EditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const post = await prisma.blogPost.findUnique({ where: { id } })
  if (!post) notFound()

  return <BlogForm post={{ ...post, tags: Array.isArray(post.tags) ? (post.tags as string[]) : [] }} />
}
