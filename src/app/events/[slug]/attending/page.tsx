/** The card moved behind the login. Links already sent out land here. */
import { redirect } from "next/navigation"

export default function AttendingPage() {
  redirect("/dashboard/card")
}
