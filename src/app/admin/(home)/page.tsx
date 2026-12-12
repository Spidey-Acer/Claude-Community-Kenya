import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { Mic2, Lightbulb, Users, MessageSquare, Calendar, FileText, Activity, HandHeart } from "lucide-react"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

async function getDashboardStats() {
  const [
    speakers,
    ideas,
    applications,
    messages,
    pendingSpeakers,
    pendingIdeas,
    pendingApplications,
    unreadMessages,
    volunteers,
    pendingVolunteers,
    recentSpeakers,
    recentIdeas,
    recentApplications,
    recentVolunteers,
    events,
    blogPosts,
  ] = await Promise.all([
    prisma.speakerApplication.count(),
    prisma.ideaSubmission.count(),
    prisma.joinApplication.count(),
    prisma.contactMessage.count(),
    prisma.speakerApplication.count({ where: { status: "PENDING" } }),
    prisma.ideaSubmission.count({ where: { status: "PENDING" } }),
    prisma.joinApplication.count({ where: { status: "PENDING" } }),
    prisma.contactMessage.count({ where: { status: "UNREAD" } }),
    prisma.volunteerApplication.count(),
    prisma.volunteerApplication.count({ where: { status: "PENDING" } }),
    prisma.speakerApplication.findMany({ orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.ideaSubmission.findMany({ orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.joinApplication.findMany({ orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.volunteerApplication.findMany({ orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.event.count(),
    prisma.blogPost.count(),
  ])
  return {
    speakers, ideas, applications, messages,
    pendingSpeakers, pendingIdeas, pendingApplications, unreadMessages,
    volunteers, pendingVolunteers,
    recentSpeakers, recentIdeas, recentApplications, recentVolunteers,
    events, blogPosts,
  }
}

export default async function AdminDashboard() {
  await requireAdminSession()
  const session = await auth()
  const user = session?.user as { name?: string; role?: string } | undefined
  const stats = await getDashboardStats()

  const statCards = [
    { label: "Speaker Apps", value: stats.speakers, pending: stats.pendingSpeakers, href: "/admin/speakers", icon: Mic2 },
    { label: "Idea Submissions", value: stats.ideas, pending: stats.pendingIdeas, href: "/admin/ideas", icon: Lightbulb },
    { label: "Join Applications", value: stats.applications, pending: stats.pendingApplications, href: "/admin/applications", icon: Users },
    { label: "Volunteers", value: stats.volunteers, pending: stats.pendingVolunteers, href: "/admin/volunteers", icon: HandHeart },
    { label: "Contact Messages", value: stats.messages, pending: stats.unreadMessages, href: "/admin/contact", icon: MessageSquare },
  ]

  return (
    <div>
      <AdminHeader title="Dashboard" />
      <div className="p-6 space-y-6">
        {/* Welcome */}
        <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
          <div className="flex items-center gap-2 mb-1">
            <Activity className="w-4 h-4 text-green-primary" />
            <span className="text-sm font-body text-text-primary font-semibold">
              Welcome back, {user?.name?.split(" ")[0] ?? "Admin"}
            </span>
          </div>
          <p className="text-xs font-body text-text-dim pl-6">
            Here&apos;s what&apos;s waiting for your review.
          </p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {statCards.map(({ label, value, pending, href, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              className="group rounded-[12px] bg-surface p-4 shadow-[var(--shadow-card)]"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="grid size-8 place-items-center rounded-full bg-subtle text-fg-muted">
                  <Icon className="size-4" />
                </div>
                {pending > 0 && (
                  <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[12px] font-medium leading-4 text-warning-text">
                    {pending} new
                  </span>
                )}
              </div>
              <div className="text-[28px] font-semibold leading-none tracking-[-0.02em] text-fg">{value}</div>
              <div className="mt-1.5 text-[13px] text-fg-muted">{label}</div>
            </Link>
          ))}
        </div>

        {/* Content Stats Row */}
        <div className="grid grid-cols-2 gap-4">
          <Link href="/admin/events" className="bg-bg-secondary border border-border-default hover:border-border-hover rounded-lg p-4 flex items-center gap-4 group transition-all">
            <div className="w-10 h-10 rounded bg-cyan/10 border border-cyan/30 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-cyan" />
            </div>
            <div>
              <div className="text-xl font-body font-bold text-text-primary group-hover:text-white transition-colors">{stats.events}</div>
              <div className="text-[11px] font-body text-text-dim">Events</div>
            </div>
          </Link>
          <Link href="/admin/blog" className="bg-bg-secondary border border-border-default hover:border-border-hover rounded-lg p-4 flex items-center gap-4 group transition-all">
            <div className="w-10 h-10 rounded bg-amber/10 border border-amber/30 flex items-center justify-center">
              <FileText className="w-5 h-5 text-amber" />
            </div>
            <div>
              <div className="text-xl font-body font-bold text-text-primary group-hover:text-white transition-colors">{stats.blogPosts}</div>
              <div className="text-[11px] font-body text-text-dim">Blog Posts</div>
            </div>
          </Link>
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Recent Speaker Apps */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[11px] font-body font-semibold text-text-secondary uppercase tracking-wider">Recent Speaker Apps</h3>
              <Link href="/admin/speakers" className="text-[10px] font-body text-green-primary hover:underline">View all</Link>
            </div>
            <div className="space-y-2">
              {stats.recentSpeakers.length === 0 && (
                <p className="text-[11px] font-body text-text-dim">No applications yet</p>
              )}
              {stats.recentSpeakers.map((app) => (
                <Link key={app.id} href={`/admin/speakers/${app.id}`} className="flex items-start justify-between p-2 rounded hover:bg-bg-card transition-colors">
                  <div className="min-w-0 mr-2">
                    <div className="text-xs font-body text-text-secondary truncate">{app.name}</div>
                    <div className="text-[10px] font-body text-text-dim truncate">{app.topic}</div>
                  </div>
                  <div className="text-[9px] font-body text-text-dim whitespace-nowrap">
                    {formatDate(app.createdAt.toISOString())}
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Recent Idea Submissions */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[11px] font-body font-semibold text-text-secondary uppercase tracking-wider">Recent Ideas</h3>
              <Link href="/admin/ideas" className="text-[10px] font-body text-green-primary hover:underline">View all</Link>
            </div>
            <div className="space-y-2">
              {stats.recentIdeas.length === 0 && (
                <p className="text-[11px] font-body text-text-dim">No submissions yet</p>
              )}
              {stats.recentIdeas.map((idea) => (
                <Link key={idea.id} href={`/admin/ideas/${idea.id}`} className="flex items-start justify-between p-2 rounded hover:bg-bg-card transition-colors">
                  <div className="min-w-0 mr-2">
                    <div className="text-xs font-body text-text-secondary truncate">{idea.title}</div>
                    <div className="text-[10px] font-body text-text-dim truncate">{idea.stage}</div>
                  </div>
                  <div className="text-[9px] font-body text-text-dim whitespace-nowrap">
                    {formatDate(idea.createdAt.toISOString())}
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Recent Join Applications */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[11px] font-body font-semibold text-text-secondary uppercase tracking-wider">Recent Join Apps</h3>
              <Link href="/admin/applications" className="text-[10px] font-body text-green-primary hover:underline">View all</Link>
            </div>
            <div className="space-y-2">
              {stats.recentApplications.length === 0 && (
                <p className="text-[11px] font-body text-text-dim">No applications yet</p>
              )}
              {stats.recentApplications.map((app) => (
                <Link key={app.id} href={`/admin/applications/${app.id}`} className="flex items-start justify-between p-2 rounded hover:bg-bg-card transition-colors">
                  <div className="min-w-0 mr-2">
                    <div className="text-xs font-body text-text-secondary truncate">{app.name}</div>
                    <div className="text-[10px] font-body text-text-dim truncate">{app.email}</div>
                  </div>
                  <div className="text-[9px] font-body text-text-dim whitespace-nowrap">
                    {formatDate(app.createdAt.toISOString())}
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Recent Volunteer Applications */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[11px] font-body font-semibold text-text-secondary uppercase tracking-wider">Recent Volunteers</h3>
              <Link href="/admin/volunteers" className="text-[10px] font-body text-green-primary hover:underline">View all</Link>
            </div>
            <div className="space-y-2">
              {stats.recentVolunteers.length === 0 && (
                <p className="text-[11px] font-body text-text-dim">No applications yet</p>
              )}
              {stats.recentVolunteers.map((vol) => (
                <Link key={vol.id} href={`/admin/volunteers/${vol.id}`} className="flex items-start justify-between p-2 rounded hover:bg-bg-card transition-colors">
                  <div className="min-w-0 mr-2">
                    <div className="text-xs font-body text-text-secondary truncate">{vol.name}</div>
                    <div className="text-[10px] font-body text-text-dim truncate">{vol.role.replace(/_/g, " ").toLowerCase()}</div>
                  </div>
                  <div className="text-[9px] font-body text-text-dim whitespace-nowrap">
                    {formatDate(vol.createdAt.toISOString())}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
