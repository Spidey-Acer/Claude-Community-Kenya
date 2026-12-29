/**
 * The old "I'm attending" card link, already sent to guests. The card is on the
 * dashboard now, so only the signed-in owner of an address learns whether it is
 * on the guest list. Signed out, the proxy asks for sign-in first and brings the
 * visitor back.
 */
import { redirect } from "next/navigation"

export default function AttendingPage() {
  redirect("/dashboard/card")
}
