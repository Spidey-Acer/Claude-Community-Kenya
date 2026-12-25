import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { REQUIRE_EMAIL_VERIFICATION } from "@/lib/email-verification";
import { getUpcomingEvents } from "@/lib/data";
import { isEventOnNow } from "@/lib/event-dates";
import { getSocialLinks } from "@/lib/social-links";
import { openRegistrationEvent, resolveMemberEvent } from "@/lib/impact-lab/event-store";
import { extractFrozenTeams } from "@/lib/impact-lab/member";
import { Calendar, MessageSquare, BookOpen, Sparkles, Code2, Send } from "lucide-react";
import {
  BADGE_SAND,
  BTN_OUTLINE,
  BTN_PRIMARY,
  CARD,
  EYEBROW,
  H1,
  LEAD,
  LINK,
  META,
  SUBHEAD,
  WRAP,
} from "@/components/karibu/kit/tokens";
import { dayLabel, eventDateLabel } from "@/components/member/dates";
import { soloCopy, type SoloState } from "@/components/member/solo-event-copy";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { loadSoloState } from "./solo-state";
import { SignOutButton } from "./SignOutButton";
import { VerifyEmailBanner } from "./VerifyEmailBanner";
import { ProfileEditor } from "./ProfileEditor";

export const metadata: Metadata = {
  title: "Dashboard | Claude Community Kenya",
  description: "Your CCK member dashboard.",
  robots: { index: false, follow: false },
};

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"]);

function formatJoinDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/login?callbackUrl=/dashboard");
  }

  const role = (session.user as { role?: string }).role;
  const isAdmin = role ? ADMIN_ROLES.has(role) : false;

  const [user, upcomingEvents, socialLinks] = await Promise.all([
    prisma.user.findUnique({
      where: { email: session.user.email },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        imageUrl: true,
        createdAt: true,
        role: true,
        emailVerified: true,
      },
    }),
    getUpcomingEvents().catch(() => []),
    getSocialLinks(),
  ]);

  if (!user) redirect("/login");

  // My submissions — small recent slice across all submission types
  const [myIdeas, myCommunity, myProjects, myDemos] = await Promise.all([
    prisma.ideaSubmission.findMany({
      where: { userId: user.id },
      select: { id: true, title: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }).catch(() => []),
    prisma.communitySubmission.findMany({
      where: { userId: user.id },
      select: { id: true, slug: true, title: true, type: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }).catch(() => []),
    // Approved community projects don't link via userId yet — leave for future schema pass.
    Promise.resolve([] as never[]),
    prisma.demoRequest.findMany({
      where: { userId: user.id },
      select: { id: true, projectTitle: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }).catch(() => []),
  ]);

  const totalSubmissions =
    myIdeas.length + myCommunity.length + myProjects.length + myDemos.length;

  const nextEvent = upcomingEvents[0];

  // Impact Lab hackathon status — mirrors the states on /dashboard/impact-lab.
  // null hides the card entirely: someone with no event of their own and
  // nothing open to register for has no reason to see a hackathon card at
  // all, and every live status ("complete your profile", "teams drop
  // revealed") would be a lie.
  //
  // Membership decides which event this card is about: a member's own event
  // (LIVE preferred, else their most recent) if they have one, else whatever
  // event is currently open for self-registration, else nothing.
  const memberEvent = await resolveMemberEvent(user.email.toLowerCase());
  let impactLabStatus: ImpactLabStatus | null = null;
  // A solo night has no teams to be on, so it has a card of its own.
  let solo: SoloState | null = null;
  const soloEvent = memberEvent ?? (await openRegistrationEvent());
  if (soloEvent && formatForCohort(soloEvent.cohort).shortEntry) {
    const verified = !REQUIRE_EMAIL_VERIFICATION || Boolean(user.emailVerified);
    // An unverified address learns nothing about who registered with it.
    solo = await loadSoloState(soloEvent, memberEvent?.participantId ?? null, !verified);
  } else if (memberEvent) {
    if (memberEvent.status !== "LIVE") {
      // Closed event: the card is a link to the record.
      impactLabStatus = "archived";
    } else if (!REQUIRE_EMAIL_VERIFICATION || user.emailVerified) {
      // No .catch(() => null) here: swallowing a DB error would show a
      // registered participant the affirmative "Registration not found"
      // copy. A down DB surfaces via the page error boundary, same as the
      // user query.
      const participant = await prisma.impactLabParticipant.findUnique({
        where: { id: memberEvent.participantId },
        select: { consentToMatch: true },
      });
      const finalRun = await prisma.impactLabMatchRun.findFirst({
        where: { cohort: memberEvent.cohort, isFinal: true },
        orderBy: { createdAt: "desc" },
        select: { result: true },
      });
      // Frozen JSON, not schema-enforced — a malformed run degrades to waiting.
      const teams = finalRun ? extractFrozenTeams(finalRun.result) : null;
      if (!teams) {
        impactLabStatus = participant?.consentToMatch ? "waiting" : "profile";
      } else {
        impactLabStatus = teams.some((t) => t.memberIds.includes(memberEvent.participantId))
          ? "revealed"
          : "unassigned";
      }
    } else {
      impactLabStatus = "verify";
    }
  } else {
    // Same flag the API and the Impact Lab page use: with verification off
    // we send no verification mail, so gating on emailVerified alone would
    // strand every pre-flag account on the "verify" card permanently.
    const openEvent = await openRegistrationEvent();
    if (openEvent) {
      impactLabStatus =
        !REQUIRE_EMAIL_VERIFICATION || user.emailVerified ? "not-registered" : "verify";
    }
  }

  return (
    <div className="pb-12 pt-6 sm:pt-10">
      <div className={`${WRAP} !max-w-[900px]`}>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className={H1}>Welcome back, {user.firstName}.</h1>
            <p className={`mt-2 ${META}`}>
              <span className="break-all">{user.email}</span> · member since {formatJoinDate(user.createdAt)}
              {role ? ` · ${role.toLowerCase().replace("_", " ")}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && (
              <Link href="/admin" className={`${BTN_OUTLINE} !min-h-11 !text-small`}>
                Open admin
              </Link>
            )}
            <SignOutButton />
          </div>
        </header>

        {REQUIRE_EMAIL_VERIFICATION && !user.emailVerified && !solo && <VerifyEmailBanner />}

        <div className="space-y-4">
          {solo && (
            <section aria-label="Impact Lab solo build">
              <SoloCard state={solo} />
            </section>
          )}

          {impactLabStatus && (
            <section aria-label="Impact Lab hackathon">
              <ImpactLabCard status={impactLabStatus} />
            </section>
          )}

          {nextEvent && (
            <section aria-label="Next event">
              <Link href={`/events/${nextEvent.slug}`} className={`${CARD} p-4 sm:p-6`}>
                <p className={EYEBROW}>
                  {isEventOnNow(nextEvent.date, nextEvent.time) ? "On now" : "Next event for you"}
                  {nextEvent.status === "sold-out" && " · Sold out"}
                </p>
                <h2 className={`mt-1 ${SUBHEAD}`}>{nextEvent.title}</h2>
                <p className={`mt-1 ${META}`}>
                  {eventDateLabel(nextEvent.date)} · {nextEvent.city} · {nextEvent.venue}
                </p>
                <p className="mt-3 font-inter text-small font-semibold text-clay">Event details &rarr;</p>
              </Link>
            </section>
          )}

          <section aria-label="Profile">
            <ProfileEditor
              initialFirstName={user.firstName}
              initialLastName={user.lastName}
              initialPhone={user.phone}
              initialImageUrl={user.imageUrl}
              email={user.email}
            />
          </section>
        </div>

        <section className="mt-10" aria-labelledby="more-heading">
          <h2 id="more-heading" className={`mb-3 ${SUBHEAD}`}>Around the community</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {socialLinks.discord && (
              <li>
                <a href={socialLinks.discord} target="_blank" rel="noopener noreferrer" className={TILE}>
                  <MessageSquare aria-hidden="true" className="size-4 shrink-0 text-clay" />
                  Discord
                </a>
              </li>
            )}
            {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className={TILE}>
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-clay" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {totalSubmissions > 0 && (
          <section className="mt-10" aria-label="My submissions">
            <h2 className={`mb-3 ${SUBHEAD}`}>My submissions</h2>
            <div className="space-y-2">
              {myIdeas.map((s) => (
                <SubmissionRow key={`idea-${s.id}`} type="Idea" title={s.title} status={s.status} createdAt={s.createdAt} />
              ))}
              {myCommunity.map((s) => (
                <SubmissionRow
                  key={`community-${s.id}`}
                  type={s.type}
                  title={s.title}
                  status={s.status}
                  createdAt={s.createdAt}
                  href={`/community/${s.slug}`}
                />
              ))}
              {myDemos.map((s) => (
                <SubmissionRow key={`demo-${s.id}`} type="Demo" title={s.projectTitle} status={s.status} createdAt={s.createdAt} />
              ))}
            </div>
          </section>
        )}

        <p className={`mt-10 ${LEAD}`}>
          Have an idea?{" "}
          <Link href="/submit-idea" className={LINK}>
            Tell us
          </Link>
        </p>
      </div>
    </div>
  );
}

const QUICK_LINKS = [
  { href: "/events", label: "Events", icon: Calendar },
  { href: "/community", label: "Tools and prompts", icon: Sparkles },
  { href: "/resources", label: "Resources", icon: BookOpen },
  { href: "/showcase", label: "Showcase", icon: Code2 },
  { href: "/submit-project", label: "Submit a project", icon: Send },
];

const TILE =
  "flex min-h-ctl items-center gap-2 rounded-card border border-sand bg-paper-card px-3 py-2 font-inter text-small font-semibold text-ink transition-colors hover:border-clay";

type ImpactLabStatus =
  | "verify"
  | "not-registered"
  | "profile"
  | "waiting"
  | "revealed"
  | "unassigned"
  | "archived";

const IMPACT_LAB_COPY: Record<
  ImpactLabStatus,
  { title: string; description: string }
> = {
  verify: {
    title: "Verify your email to unlock",
    description:
      "Your hackathon matching profile opens once your email is verified.",
  },
  "not-registered": {
    title: "Registration not found",
    description:
      "We couldn't match your account email to a Luma registration. Open to register.",
  },
  profile: {
    title: "Complete your matching profile",
    description: "Two minutes — it's how we place you on the right team.",
  },
  waiting: {
    title: "Profile complete",
    description: "Teams are revealed during the event. Check back here.",
  },
  revealed: {
    title: "Your team is ready",
    description: "Meet your teammates and see your suggested project direction.",
  },
  unassigned: {
    title: "Not on a team yet",
    description: "Open Impact Lab to ask to join a team, or wait to be placed.",
  },
  archived: {
    title: "Your Impact Lab record",
    description: "Your team and what you built. Kept as a record of the event.",
  },
};

function ImpactLabCard({ status }: { status: ImpactLabStatus }) {
  const copy = IMPACT_LAB_COPY[status];
  // Archived is a record, not a task, so it carries no primary action.
  const archived = status === "archived";

  return (
    <Link href="/dashboard/impact-lab" className={`${CARD} p-4 sm:p-6 ${archived ? "" : "!border-clay"}`}>
      <p className={EYEBROW}>{archived ? "Impact Lab · archived" : "Impact Lab hackathon"}</p>
      <h2 className={`mt-1 ${SUBHEAD}`}>{copy.title}</h2>
      <p className={`mt-1 ${LEAD}`}>{copy.description}</p>
      {archived ? (
        <p className="mt-3 font-inter text-small font-semibold text-clay">View &rarr;</p>
      ) : (
        <span className={`mt-4 self-stretch sm:self-start ${BTN_PRIMARY}`}>Open Impact Lab</span>
      )}
    </Link>
  );
}

function SoloCard({ state }: { state: SoloState }) {
  const copy = soloCopy(state);
  const href = copy.action?.href ?? `/dashboard/impact-lab?cohort=${encodeURIComponent(state.cohort)}`;

  // The banner holds the send-again button, so this card cannot be one big link.
  if (state.unverified) {
    return (
      <>
        <VerifyEmailBanner title={copy.title} body={copy.description} />
        {copy.action && (
          <Link href={copy.action.href} className={`w-full sm:w-auto ${BTN_OUTLINE}`}>
            {copy.action.label}
          </Link>
        )}
      </>
    );
  }

  return (
    <Link href={href} className={`${CARD} p-4 sm:p-6 !border-clay`}>
      <p className={EYEBROW}>{copy.eyebrow}</p>
      <h2 className={`mt-1 ${SUBHEAD}`}>{copy.title}</h2>
      <p className={`mt-1 ${LEAD}`}>{copy.description}</p>
      <span className={`mt-4 self-stretch sm:self-start ${BTN_PRIMARY}`}>{copy.action?.label ?? "Open Impact Lab"}</span>
    </Link>
  );
}

interface SubmissionRowProps {
  type: string;
  title: string;
  status: string;
  createdAt: Date;
  href?: string;
}

function SubmissionRow({ type, title, status, createdAt, href }: SubmissionRowProps) {
  const statusColor =
    status === "APPROVED" ? "text-success" : status === "REJECTED" ? "text-error" : "text-clay";

  const inner = (
    <div className="flex flex-col items-start gap-1 rounded-card border border-sand bg-paper-card px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
      <span className={BADGE_SAND}>{type.charAt(0) + type.slice(1).toLowerCase()}</span>
      <span className="w-full font-inter text-body text-ink sm:flex-1 sm:truncate">{title}</span>
      <span className={`font-inter text-small font-semibold ${statusColor}`}>
        {status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ")}
      </span>
      <span className={META}>{dayLabel(createdAt)}</span>
    </div>
  );

  return href ? <Link href={href}>{inner}</Link> : inner;
}
