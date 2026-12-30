/**
 * The "I'm attending" card, behind the login. Only an account that
 * loadGuestStatus calls a guest gets the card. The page answers about the
 * signed-in address alone, is excluded from analytics and search, and
 * next.config.ts sets its Content-Security-Policy.
 */
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { splitEventTitle } from "@/components/karibu/kit/event-title"
import { BTN_OUTLINE, LEAD, WRAP } from "@/components/karibu/kit/tokens"
import { AttendingFlow } from "@/components/karibu/attending/AttendingFlow"
import { ClothFlowLazy } from "@/components/karibu/attending/ClothFlowLazy"
import { FullLoadGate } from "@/components/karibu/attending/FullLoadGate"
import { buildInfoLine, formatCardDate } from "@/lib/attending/card-layout"
import { SITE_CONFIG } from "@/lib/constants"
import { SEASON_FINALE_COHORT } from "@/lib/impact-lab/event-format"
import { loadGuestStatus } from "@/lib/guest/guest-status"
import { loadAccount } from "@/lib/member/account"
import { findCardEvent } from "@/lib/member/guest-night"
import { CONFIRM_PATH, NOT_LISTED } from "@/lib/member/guest-view"
import { VerifyEmailBanner } from "../VerifyEmailBanner"

export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "Make your card", robots: { index: false, follow: false } }

const NOTICE = "Your photo stays on your phone and is never uploaded."

export default async function CardPage() {
  const session = await auth()
  if (!session?.user?.email) redirect("/login?callbackUrl=/dashboard/card")
  const account = await loadAccount(session.user.email)
  if (!account) redirect("/login?callbackUrl=/dashboard/card")

  const event = await findCardEvent()
  const status = event ? await loadGuestStatus(account.id, event.id) : null
  const dateLabel = event ? formatCardDate(event.date) : ""

  return (
    <div className="pb-14 pt-6 sm:pt-10">
      <div className={`${WRAP} space-y-6`}>
        <header className="space-y-2">
          <h1 className="break-words font-display text-title text-ink sm:text-title-sm">
            {event ? <>I&rsquo;m attending {splitEventTitle(event.title, event.city)}</> : "Your card"}
          </h1>
          {status === "guest" && <p className="font-inter text-small text-ink-soft">{NOTICE}</p>}
        </header>

        {!event && <p className={LEAD}>There is no card to make right now.</p>}
        {status === "confirm-email" && (
          <div className="[&>div]:mb-0">
            <VerifyEmailBanner title="Confirm your email first" body="Open the email we sent you and tap the link, then come back here to make your card." />
            <a href={CONFIRM_PATH} className={`mt-3 w-full sm:w-auto ${BTN_OUTLINE}`}>Confirm your email</a>
          </div>
        )}
        {status === "not-listed" && <p className={`max-w-[56ch] ${LEAD}`}>{NOT_LISTED}</p>}
        {event && status === "guest" && (
          <FullLoadGate>
            {event.cohort === SEASON_FINALE_COHORT ? (
              <ClothFlowLazy
                defaultName={`${account.firstName} ${account.lastName}`.trim()}
                eventSlug={event.slug}
                eventTitle={event.title}
                city={event.city}
                dateLabel={dateLabel}
                eventUrl={`${SITE_CONFIG.url}/events/${event.slug}`}
              />
            ) : (
              <AttendingFlow
                eventTitle={event.title}
                city={event.city}
                dateLabel={dateLabel}
                infoLine={buildInfoLine(dateLabel, event.city, event.venue)}
                eventUrl={`${SITE_CONFIG.url}/events/${event.slug}`}
              />
            )}
          </FullLoadGate>
        )}

        {/* A full load, so the card page's strict policy does not follow to the dashboard. */}
        <a href="/dashboard" className={`w-full min-h-11! text-small! sm:w-auto ${BTN_OUTLINE}`}>Back to your dashboard</a>
      </div>
    </div>
  )
}
