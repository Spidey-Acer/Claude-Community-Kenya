import { notFound } from "next/navigation"
import { requireAdminSession } from "@/lib/auth-helpers"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import { prisma } from "@/lib/prisma"
import { CommunityForm } from "./CommunityForm"

export const dynamic = "force-dynamic"

export default async function EditCommunityPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const s = await prisma.communitySubmission.findUnique({ where: { id } })
  if (!s) notFound()
  const text = (value: string | null) => (value ? decodeHtmlEntities(value) : "")

  return (
    <CommunityForm
      id={s.id}
      initial={{
        title: text(s.title),
        shortDescription: text(s.shortDescription),
        fullDescription: text(s.fullDescription),
        url: s.url ?? "",
        repoUrl: s.repoUrl ?? "",
        installInstructions: text(s.installInstructions),
        tags: ((s.tags as string[] | null) ?? []).map((t) => decodeHtmlEntities(t)).join(", "),
        status: s.status,
        reviewNotes: s.reviewNotes ?? "",
      }}
    />
  )
}
