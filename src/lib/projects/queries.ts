import { prisma } from "@/lib/prisma"
import type { Project as PrismaProject } from "@/generated/prisma/client"

export interface ProjectView {
  id: string
  name: string
  builder: string
  description: string
  stack: string[]
  status: string
  demoUrl?: string
  repoUrl?: string
  featured: boolean
  potwAt?: string
}

function mapPrismaProject(p: PrismaProject): ProjectView {
  return {
    id: p.id,
    name: p.name,
    builder: p.builder,
    description: p.description,
    stack: (p.stack as string[]) ?? [],
    status: p.status ?? "in-development",
    demoUrl: p.demoUrl ?? undefined,
    repoUrl: p.repoUrl ?? undefined,
    featured: p.featured,
    potwAt: p.potwAt?.toISOString() ?? undefined,
  }
}

export async function getProjects(): Promise<ProjectView[]> {
  const rows = await prisma.project.findMany({
    where: { featured: true },
    orderBy: { createdAt: "desc" },
  })
  return rows.map(mapPrismaProject)
}
