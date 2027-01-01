import { after, NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withCsrfProtection } from "@/lib/csrf"
import { APP_URL, sendVoteLinkEmail } from "@/lib/email"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { votePhase } from "@/lib/impact-lab/peer-vote"
import { findBuilder } from "@/lib/impact-lab/short-entry"
import { encodeVoteAccess } from "@/lib/impact-lab/vote-access"
import { enteredTeamIds, loadVoteContext } from "@/lib/impact-lab/vote-store"

const bodySchema = z.object({
  email: z.string().max(254).transform((v) => v.trim().toLowerCase()).pipe(z.email()),
})

function fail(status: number, error: string): NextResponse {
  return NextResponse.json({ success: false, error }, { status })
}

/**
 * Mail a builder their own voting link, to the address on their entry.
 *
 * The answer is the same whether or not the address has an entry, in words and
 * in time (the lookup and the send run after it), so this cannot be used to
 * learn who entered. The key travels after the `#`, which browsers never send,
 * so it stays out of server logs and a mail scanner opening it uses nothing up.
 */
export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const network = await rateLimit(request, { ...RateLimits.PASSWORD_RESET, name: "impact-lab-vote-link" })
  if (!network.success) return fail(429, "Too many requests. Try again later.")

  const context = await loadVoteContext(request.nextUrl.searchParams.get("cohort"))
  if (!context?.vote) return fail(404, "There is no vote for this event.")
  if (votePhase(context.vote, new Date()) === "closed") return fail(403, "Voting is closed.")
  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return fail(400, "Enter an email address like you@example.com.")

  const { email } = body.data
  const { event, runId, teams } = context
  const perEmail = await rateLimit(request, {
    ...RateLimits.PASSWORD_RESET_EMAIL,
    name: "impact-lab-vote-link-email",
    identifier: () => `${event.cohort}:${email}`,
    analytics: false,
  })
  if (!perEmail.success) {
    return fail(429, "We sent that address a few links already. Check your spam folder, or try again in an hour.")
  }

  after(async () => {
    try {
      const participantId = await findBuilder(event.cohort, email)
      const team = participantId ? teams.find((t) => t.memberIds.includes(participantId)) : undefined
      if (!participantId || !team || !(await enteredTeamIds(runId)).includes(team.id)) return
      const key = encodeVoteAccess("vote-link", event.cohort, participantId)
      const sent = await sendVoteLinkEmail({
        to: email,
        eventName: `${event.titleLead} ${event.titleAccent}`.trim(),
        voteUrl: `${APP_URL}/vote/${event.cohort}#key=${key}`,
      })
      if (!sent) console.error(`[vote-link] not sent for participant ${participantId}`)
    } catch (error) {
      console.error("[vote-link] failed", error)
    }
  })
  return NextResponse.json({ success: true })
}
