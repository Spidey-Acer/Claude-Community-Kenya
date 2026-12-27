import { auth } from "@/auth"
import { canFor, inboxBand } from "@/components/admin/ui/people-bands"
import { InboxBandView } from "@/components/admin/ui/PeopleBands"
import { requireAdminSession } from "@/lib/auth-helpers"
import { MessagesInbox } from "./MessagesInbox"

export const dynamic = "force-dynamic"

export default async function ContactAdminPage() {
  await requireAdminSession()
  const now = new Date()
  const band = await inboxBand("contact", canFor(await auth()), now)
  return <MessagesInbox band={<InboxBandView data={band} now={now} />} />
}
