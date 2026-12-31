import { notFound } from "next/navigation"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { EventForm } from "../../EventForm"
import { decodeForEdit } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const row = await prisma.event.findUnique({ where: { id } })
  if (!row) notFound()
  const event = decodeForEdit(row)

  return (
    <EventForm
      event={{
        ...event,
        date: event.date.toISOString(),
        highlights: (event.highlights as string[] | null) ?? [],
        agenda: (event.agenda as string[] | null) ?? [],
      }}
    />
  )
}
