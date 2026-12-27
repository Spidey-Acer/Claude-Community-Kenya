import { Plus } from "lucide-react"
import Link from "next/link"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { formatDate } from "@/lib/utils"
import { BlogTable } from "./BlogTable"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function BlogAdminPage() {
  await requireAdminSession()
  const posts = await prisma.blogPost.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, author: true, status: true, featured: true, views: true, publishedAt: true, tags: true },
  })

  return (
    <div className="adm-content">
      <PageHeader
        title="Blog"
        action={
          <Link href="/admin/blog/new" className="adm-btn" data-variant="primary">
            <Plus size={16} aria-hidden="true" />
            New post
          </Link>
        }
      />
      <BlogTable
        posts={decodeStored(posts).map((p) => ({
          ...p,
          tags: Array.isArray(p.tags) ? (p.tags as string[]) : [],
          publishedAt: p.publishedAt ? formatDate(p.publishedAt.toISOString()) : "Not published",
        }))}
      />
    </div>
  )
}
