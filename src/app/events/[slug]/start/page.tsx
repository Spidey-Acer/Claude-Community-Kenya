/**
 * "You've been accepted": how a guest gets ready, on a phone, in two minutes.
 * Public, and it says nothing about who is on any list. There only for an event
 * that has a card, the same test the old card page used.
 */
import { existsSync } from "node:fs"
import path from "node:path"
import type { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { BTN_OUTLINE, H1, H2, LEAD, WRAP } from "@/components/karibu/kit/tokens"
import { clockLabel, weekdayLabel } from "@/components/member/dates"
import { Redio } from "@/components/member/guide/Redio"
import { BRING } from "@/components/member/solo-event-copy"
import { getEventBySlug } from "@/lib/data"
import { linkedCohortForPublicEvent } from "@/lib/impact-lab/event-store"
import { loadEntryRun } from "@/lib/impact-lab/short-entry"
import { opensAtFor } from "@/lib/member/opens-at"

export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "How to get started", robots: { index: false, follow: false } }

/** Phone screenshots, 360 by 720. A step without its file has no picture. */
const PICTURES = {
  account: "The sign-up page: first name, last name, email, password and Create account.",
  confirm: "The page that says Email confirmed, with a Continue button.",
  "sign-in": "The sign-in page: email, password and the Sign in button.",
  dashboard: "The dashboard: your next step at the top, then the event.",
  card: "The card page: your name, your photo and the finished card.",
  entry: "The entry form, where you describe what you built.",
} as const

const DOORS = "Doors open at 4 PM."

/** "The form opens at 5 PM on Thursday and closes at 8:30 PM." */
async function entryTimes(event: { id?: string; slug: string; title: string }): Promise<string> {
  const unknown = "Your dashboard shows when it opens and closes."
  try {
    const cohort = event.id ? await linkedCohortForPublicEvent(event.id, event.slug, event.title) : null
    const run = cohort ? await loadEntryRun(cohort) : null
    if (!run?.closeAt) return unknown
    const opensAt = await opensAtFor(run.id)
    const close = run.closeAt
    if (!opensAt) return `The form closes at ${clockLabel(close)} on ${weekdayLabel(close)}.`
    const open = new Date(opensAt)
    const day = weekdayLabel(close) === weekdayLabel(open) ? "" : ` on ${weekdayLabel(close)}`
    return `The form opens at ${clockLabel(open)} on ${weekdayLabel(open)} and closes at ${clockLabel(close)}${day}.`
  } catch {
    console.error("[START_PAGE] entry times unread")
    return unknown
  }
}

function Step({ number, title, picture, children }: {
  number: number
  title: string
  picture?: keyof typeof PICTURES
  children: ReactNode
}) {
  const file = picture && `/images/guides/finale-start/${picture}.webp`
  return (
    <li className="space-y-3">
      <h2 className={H2}>{number}. {title}</h2>
      {children}
      {picture && file && existsSync(path.join(process.cwd(), "public", file)) && (
        <Image src={file} alt={PICTURES[picture]} width={360} height={720} className="h-auto w-[240px] rounded-card border border-sand" />
      )}
    </li>
  )
}

export default async function StartPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const event = await getEventBySlug(slug)
  if (!event?.cardOpen) notFound()
  const times = await entryTimes(event)

  return (
    <div className="pb-14 pt-6 sm:pt-10">
      <div className={WRAP}>
        <div className="max-w-[56ch] space-y-10">
          <header className="space-y-3">
            <div className="w-24 rounded-card bg-[#FAF9F5]">
              <Redio pose="hello" still className="size-24 overflow-visible" />
            </div>
            <h1 className={H1}>You&rsquo;ve been accepted</h1>
            <p className={LEAD}>Here is how to get started for {event.title}. It takes two minutes to read.</p>
          </header>

          <ol className="space-y-10">
            <Step number={1} title="Create your account" picture="account">
              <p className={LEAD}>Use the same email you used on Luma. Fill in your first name, last name, email and a password of 8 characters or more. Then tap <strong>Create account</strong>.</p>
              <a href="/signup?callbackUrl=/dashboard" className={BTN_OUTLINE}>Create account</a>
            </Step>
            <Step number={2} title="Confirm your email" picture="confirm">
              <p className={LEAD}>Open the mail called <strong>Verify your CCK email</strong> and tap <strong>Verify Email</strong>. If you do not see it, look in spam.</p>
              <p className={LEAD}>Open the link on the same phone, signed in. If it says <strong>Sign in to finish</strong>, sign in.</p>
              <p className={LEAD}>No mail, or an old link? The link lasts 24 hours. Sign in and tap <strong>Resend</strong> on your dashboard.</p>
            </Step>
            <Step number={3} title="Sign in" picture="sign-in">
              <p className={LEAD}>Use your email and password, then tap <strong>Sign in</strong>. Lost your password? Tap <strong>Forgot password?</strong></p>
              <a href="/login?callbackUrl=/dashboard" className={BTN_OUTLINE}>Sign in</a>
            </Step>
            <Step number={4} title="Look around your dashboard" picture="dashboard">
              <p className={LEAD}>Your next step is at the top. Below it are <strong>The event</strong>, <strong>Your card</strong>, <strong>Your entry</strong> and <strong>Help for your build</strong>. Tap <strong>Show me around</strong> for a short tour.</p>
            </Step>
            <Step number={5} title="Make your card" picture="card">
              <p className={LEAD}>Tap <strong>Make my card</strong>. Add your name and photo, then tap <strong>Download PNG</strong>. Your photo stays on your phone.</p>
            </Step>
            <Step number={6} title="Find the entry form" picture="entry">
              <p className={LEAD}>Look under <strong>Your entry</strong> on your dashboard. {times}</p>
              <p className={LEAD}>You can change your entry until it closes.</p>
            </Step>
            <Step number={7} title="Before you come">
              <p className={LEAD}>{BRING}</p>
              <p className={LEAD}>{DOORS}</p>
            </Step>
          </ol>

          <p className={LEAD}>Claude Community Kenya is an independent community, run by volunteers.</p>
        </div>
      </div>
    </div>
  )
}
