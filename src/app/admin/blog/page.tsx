import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { formatDate } from "@/lib/utils"
import { FileText, Plus } from "lucide-react"
import Link from "next/link"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function BlogAdminPage() {
  await requireAdminSession()
  const posts = await prisma.blogPost.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      author: true,
      status: true,
      featured: true,
      views: true,
      publishedAt: true,
      tags: true,
      createdAt: true,
    },
  })

  return (
    <div>
      <AdminHeader title="Blog Posts" />
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-body text-text-faint">{posts.length} posts total</p>
          <Link
            href="/admin/blog/new"
            className="flex items-center gap-2 px-3 py-2 bg-green-primary/10 border border-green-primary/30 rounded text-[11px] font-body text-green-primary hover:bg-green-primary/20 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Post
          </Link>
        </div>

        <div className="bg-bg-secondary border border-border-default rounded-lg overflow-x-auto">
          {posts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FileText className="w-8 h-8 text-text-faint mb-3" />
              <p className="text-sm font-body text-text-faint">No blog posts found</p>
              <p className="text-xs font-body text-text-faint mt-1">Run the seed script to populate blog posts</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-border-default">
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Title</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Author</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Views</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Published</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Featured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {posts.map((post) => {
                  const tags = Array.isArray(post.tags) ? (post.tags as string[]) : []
                  return (
                    <tr key={post.id} className="hover:bg-bg-card transition-colors group">
                      <td className="px-4 py-3">
                        <Link href={`/admin/blog/${post.id}`} className="block text-sm font-body text-text-primary group-hover:text-green-primary transition-colors">{post.title}</Link>
                        <div className="flex gap-1 mt-1">
                          {tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="text-[9px] font-body px-1.5 py-0.5 rounded bg-bg-elevated border border-border-default text-text-faint">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[11px] font-body text-text-dim">{post.author}</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={post.status} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[11px] font-body text-text-dim">{post.views}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[11px] font-body text-text-faint">
                          {post.publishedAt ? formatDate(post.publishedAt.toISOString()) : "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-[11px] font-body ${post.featured ? "text-green-primary" : "text-text-faint"}`}>
                          {post.featured ? "Yes" : "—"}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
