import { notFound } from "next/navigation"
import Link from "next/link"
import { Pencil } from "lucide-react"
import { Facts } from "@/components/admin/content/Facts"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { RecordLayout } from "@/components/admin/ui/RecordLayout"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { requireAdminSession } from "@/lib/auth-helpers"
import { decodeStored } from "@/lib/input-sanitization"
import { prisma } from "@/lib/prisma"
import { formatDate } from "@/lib/utils"
import { DeleteBlogButton } from "./DeleteBlogButton"

export const dynamic = "force-dynamic"

export default async function BlogPostDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const row = await prisma.blogPost.findUnique({ where: { id } })
  if (!row) notFound()
  const post = decodeStored(row)

  const tags = Array.isArray(post.tags) ? (post.tags as string[]) : []
  const day = (d: Date | null) => (d ? formatDate(d.toISOString()) : null)

  return (
    <div className="adm-content">
      <PageHeader
        title={post.title}
        action={
          <Link href={`/admin/blog/${post.id}/edit`} className="adm-btn" data-variant="primary">
            <Pencil size={16} aria-hidden="true" />
            Edit post
          </Link>
        }
      />
      <RecordLayout
        summary={
          <Panel title="Facts">
            <Facts
              items={[
                ["Status", <StatusBadge key="s" status={post.status} />],
                ["Author", post.author],
                ["Published", day(post.publishedAt) ?? "Not published"],
                ["Featured", post.featured ? "Yes" : "No"],
                ["Views", post.views],
                ["Reading time", post.readingTime ? `${post.readingTime} min` : null],
                ["Tags", tags.join(", ")],
                ["Slug", <span key="g" className="font-mono">{post.slug}</span>],
                ["Updated", day(post.updatedAt)],
              ]}
            />
          </Panel>
        }
      >
        <div className="grid gap-4">
          <Panel title="Excerpt">
            <p className="break-words text-sm leading-relaxed">{post.excerpt}</p>
          </Panel>
          <Panel title="Content">
            <p className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed">{post.content}</p>
          </Panel>
          <div className="justify-self-start">
            <DeleteBlogButton id={post.id} title={post.title} />
          </div>
        </div>
      </RecordLayout>
    </div>
  )
}
