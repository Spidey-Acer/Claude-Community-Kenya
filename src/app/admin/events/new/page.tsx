import { requireAdminSession } from "@/lib/auth-helpers"
import { EventForm } from "../EventForm"

export default async function NewEventPage() {
  await requireAdminSession()
  return <EventForm />
}
