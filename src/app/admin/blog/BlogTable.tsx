"use client"

import { useState } from "react"
import Link from "next/link"
import { DataTable } from "@/components/admin/ui/DataTable"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { BLOG_STATUS_OPTIONS } from "./blog-fields"

interface Post {
  id: string
  title: string
  author: string
  status: string
  featured: boolean
  views: number
  publishedAt: string
  tags: string[]
}

export function BlogTable({ posts }: { posts: Post[] }) {
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  const term = search.trim().toLowerCase()
  const found = posts.filter(
    (p) => (!status || p.status === status) && (!term || [p.title, p.author, ...p.tags].join(" ").toLowerCase().includes(term)),
  )
  const chosen = BLOG_STATUS_OPTIONS.find((o) => o.value === status)

  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder="Search title, author or tag" chips={chosen ? [{ id: "status", label: chosen.label, onRemove: () => setStatus("") }] : []} onClear={() => (setSearch(""), setStatus(""))}>
        <select className="adm-input w-auto!" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {BLOG_STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </FilterBar>
      <p className="text-[13px]" role="status">{found.length} of {posts.length} posts</p>
      <Panel title="Posts" flush>
        <DataTable
          label="Blog posts"
          filtered={posts.length > 0}
          emptyMessage="No posts yet. Write the first one."
          columns={[{ header: "Title" }, { header: "Status" }, { header: "Author" }, { header: "Published", nowrap: true }, { header: "Views", numeric: true, hideOnPhone: true }]}
          rows={found.map((p) => ({
            id: p.id,
            href: `/admin/blog/${p.id}`,
            cells: [
              <Link key="t" href={`/admin/blog/${p.id}`} className="min-h-0!">
                {p.title}
                {p.featured && <span className="ml-2 text-[13px]" data-tone="info">Featured</span>}
              </Link>,
              <StatusBadge key="s" status={p.status} />,
              p.author,
              p.publishedAt,
              p.views,
            ],
          }))}
        />
      </Panel>
    </>
  )
}
