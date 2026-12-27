import { Plus } from "lucide-react"
import Link from "next/link"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { adminCan } from "@/components/admin/ui/admin-can"
import { settle } from "@/components/admin/ui/settle"
import { BlogBand } from "@/components/admin/ui/programme-bands"
import { postsByMonth, postsByStatus } from "@/components/admin/ui/programme-data"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { formatDate } from "@/lib/utils"
import { BlogTable } from "./BlogTable"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function BlogAdminPage() {
  await requireAdminSession()
  const can = await adminCan()
  const [posts, months, statuses] = await Promise.all([
    prisma.blogPost.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, author: true, status: true, featured: true, views: true, publishedAt: true, tags: true },
    }),
    settle(postsByMonth(can, new Date())),
    settle(postsByStatus(can)),
  ])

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
      <BlogBand months={months} statuses={statuses} />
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
