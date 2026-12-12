import { prisma } from "@/lib/prisma"
import type { TeamMember as PrismaTeamMember } from "@/generated/prisma/client"

export interface TeamMemberView {
  slug?: string
  name: string
  role: string
  tagline?: string
  location?: string
  bio: string
  longBio?: string
  linkedIn?: string
  github?: string
  twitter?: string
  website?: string
  avatar?: string
  active: boolean
  featured: boolean
}

function mapPrismaTeamMember(t: PrismaTeamMember): TeamMemberView {
  return {
    slug: t.slug ?? undefined,
    name: t.name,
    role: t.role,
    tagline: t.tagline ?? undefined,
    location: t.location ?? undefined,
    bio: t.bio,
    longBio: t.longBio ?? undefined,
    linkedIn: t.linkedIn ?? undefined,
    github: t.github ?? undefined,
    twitter: t.twitter ?? undefined,
    website: t.website ?? undefined,
    avatar: t.avatar ?? undefined,
    active: t.active,
    featured: t.featured,
  }
}

export async function getTeamMembers(): Promise<TeamMemberView[]> {
  const rows = await prisma.teamMember.findMany({
    where: { active: true },
    orderBy: [{ featured: "desc" }, { order: "asc" }, { name: "asc" }],
  })
  return rows.map(mapPrismaTeamMember)
}

export async function getTeamMemberBySlug(
  slug: string,
): Promise<TeamMemberView | null> {
  const row = await prisma.teamMember.findFirst({
    where: { slug, active: true },
  })
  return row ? mapPrismaTeamMember(row) : null
}

export async function getTeamMemberSlugs(): Promise<string[]> {
  const rows = await prisma.teamMember.findMany({
    where: { active: true, slug: { not: null } },
    select: { slug: true },
  })
  return rows.map((r) => r.slug!).filter(Boolean)
}
