import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { REQUIRE_EMAIL_VERIFICATION } from "@/lib/email-verification";
import { getUpcomingEvents } from "@/lib/events/queries";
import { getSocialLinks } from "@/lib/social-links";
import { openRegistrationEvent, resolveMemberEvent, type EventRecord } from "@/lib/impact-lab/events/event-store";
import { extractFrozenTeams } from "@/lib/impact-lab/teams/member";
import { extractJoinRequests } from "@/lib/impact-lab/teams/roster";
import type { Team } from "@/lib/matching";
import type { Event } from "@/lib/types";
import { CLAWD_BODY, CLAWD_EYES } from "@/redesign/ui/Clawd";
import { MemberShell, type NextUpItem } from "@/redesign/member/MemberShell";
import { EventsAgenda, type AgendaEvent } from "@/redesign/member/EventsAgenda";
import { DashIcon, type DashIconName } from "@/redesign/member/DashIcons";
import { Badge, Panel, PanelHead } from "@/redesign/member/primitives";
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

function formatDeadline(d: Date): string {
  return d.toLocaleString("en-GB", {
    timeZone: "Africa/Nairobi",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

interface LabNotice {
  id: string;
  title: string;
  body: string;
  href: string;
}

function labUpdateNotices(input: {
  participantId: string;
  teams: Team[] | null;
  myTeam: Team | null;
  result: unknown;
  closeAt: Date | null;
}): LabNotice[] {
  const notices: LabNotice[] = [];
  const requests = extractJoinRequests(input.result);
  const mine = requests.find((r) => r.participantId === input.participantId && r.status !== "withdrawn");
  if (mine?.status === "accepted" && input.myTeam) {
    notices.push({
      id: "accepted",
      title: `You're on ${input.myTeam.name}`,
      body: "A team accepted your request. Open Impact Lab for your teammates and the submission time.",
      href: "/dashboard/impact-lab",
    });
  } else if (mine?.status === "open") {
    const name = input.teams?.find((t) => t.id === mine.targetTeamId)?.name;
    notices.push({
      id: "waiting",
      title: name ? `Waiting on ${name}` : "Your join request is open",
      body: name
        ? `${name} has your request. This updates when they accept you.`
        : "This updates when a team accepts you.",
      href: "/dashboard/impact-lab",
    });
  }
  if (input.closeAt && !Number.isNaN(input.closeAt.getTime())) {
    const past = input.closeAt.getTime() < Date.now();
    const when = formatDeadline(input.closeAt);
    notices.push({
      id: "deadline",
      title: past ? "Submissions are closed" : `Submissions close ${when}`,
      body: past
        ? `The window closed ${when}.`
        : "That is the deadline for your team's project.",
      href: "/dashboard/impact-lab",
    });
  }
  return notices;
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
  // The third slot is the approved-projects placeholder below; it is always empty for now.
  const [myIdeas, myCommunity, , myDemos] = await Promise.all([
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


  // Impact Lab hackathon status — mirrors the states on /dashboard/impact-lab.
  // null hides the card entirely: someone with no event of their own and
  // nothing open to register for has no reason to see a hackathon card at
  // all, and every live status ("complete your profile", "teams drop
  // Saturday") would be a lie.
  //
  // Membership decides which event this card is about: a member's own event
  // (LIVE preferred, else their most recent) if they have one, else whatever
  // event is currently open for self-registration, else nothing.
  const memberEvent = await resolveMemberEvent(user.email.toLowerCase());
  let impactLabStatus: ImpactLabStatus | null = null;
  // For the redesign card: which event the card is about, and the member's own team once it is revealed.
  let labEvent: EventRecord | null = memberEvent;
  let myTeam: Team | null = null;
  let labNotices: LabNotice[] = [];
  if (memberEvent) {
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
        select: { result: true, submissionsCloseAt: true },
      });
      // Frozen JSON, not schema-enforced — a malformed run degrades to waiting.
      const teams = finalRun ? extractFrozenTeams(finalRun.result) : null;
      if (!teams) {
        impactLabStatus = participant?.consentToMatch ? "waiting" : "profile";
      } else {
        myTeam = teams.find((t) => t.memberIds.includes(memberEvent.participantId)) ?? null;
        impactLabStatus = myTeam ? "revealed" : "unassigned";
        labNotices = labUpdateNotices({
          participantId: memberEvent.participantId,
          teams,
          myTeam,
          result: finalRun?.result,
          closeAt: finalRun?.submissionsCloseAt ?? null,
        });
      }
    } else {
      impactLabStatus = "verify";
    }
  } else {
    // Same flag the API and the Impact Lab page use: with verification off
    // we send no verification mail, so gating on emailVerified alone would
    // strand every pre-flag account on the "verify" card permanently.
    const openEvent = await openRegistrationEvent();
    labEvent = openEvent;
    if (openEvent) {
      impactLabStatus =
        !REQUIRE_EMAIL_VERIFICATION || user.emailVerified ? "not-registered" : "verify";
    }
  }

  const nextEvent = upcomingEvents[0];
  const memberSince = formatJoinDate(user.createdAt);
  const needsVerify = REQUIRE_EMAIL_VERIFICATION && !user.emailVerified;
  const subs: SubmissionItem[] = [
    ...myIdeas.map((s) => ({ key: `idea-${s.id}`, type: "Idea", title: s.title, status: s.status, createdAt: s.createdAt })),
    ...myCommunity.map((s) => ({ key: `community-${s.id}`, type: communityType(s.type), title: s.title, status: s.status, createdAt: s.createdAt, href: `/community/${s.slug}` })),
    ...myDemos.map((s) => ({ key: `demo-${s.id}`, type: "Demo", title: s.projectTitle, status: s.status, createdAt: s.createdAt })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  // Each list is capped at five, so a full list means there may be more.
  const capped = [myIdeas, myCommunity, myDemos].some((l) => l.length === 5);
  const inReview = subs.filter((s) => s.status === "PENDING").length;

  const nextUp: NextUpItem[] = [];
  if (needsVerify) nextUp.push({ id: "verify", label: "Verify your email", href: "/dashboard#verify" });
  if (impactLabStatus && IMPACT_LAB_COPY[impactLabStatus].nextUp) nextUp.push({ id: "lab", label: IMPACT_LAB_COPY[impactLabStatus].nextUp!, href: "/dashboard/impact-lab" });
  if (!user.phone) nextUp.push({ id: "phone", label: "Add your phone number", href: "/dashboard#profile" });

  const kpis: Kpi[] = [
    { id: "events", label: "Next event", icon: "events", value: nextEvent ? shortDay(nextEvent.date) : "None yet", sublabel: nextEvent ? nextEvent.city : "Dates appear here", href: "/dashboard#events" },
    { id: "subs", label: "My submissions", icon: "builds", value: `${subs.length}${capped ? "+" : ""}`, sublabel: subs.length === 0 ? "Nothing yet" : inReview ? `${inReview} in review` : "All reviewed", href: "/dashboard#submissions" },
    { id: "lab", label: "Impact Lab", icon: "lab", value: impactLabStatus ? IMPACT_LAB_COPY[impactLabStatus].short : "Closed", sublabel: labEvent?.name ?? "Nothing open right now", href: "/dashboard/impact-lab" },
    { id: "since", label: "Member since", icon: "profile", value: shortMonth(user.createdAt), sublabel: role && role !== "MEMBER" ? roleName(role) : "Member", href: "/dashboard#profile" },
  ];

  const agenda: AgendaEvent[] = upcomingEvents.slice(0, 8).map((e) => ({
    id: e.id ?? e.slug,
    slug: e.slug,
    title: e.title,
    date: e.date,
    time: e.time,
    city: e.city,
    venue: e.venue,
    kind: EVENT_KIND[e.type] ?? "Meetup",
    registerUrl: e.registrationUrl ?? e.lumaUrl,
  }));

  return (
    <MemberShell member={{ firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role }} nextUp={nextUp}>
      <div className="space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-fg">Overview</h1>
            <p className="mt-1 max-w-xl text-sm leading-5 text-fg-muted">Hello, {user.firstName}. {statusLine(nextEvent)}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm leading-5">
              {socialLinks.discord && (
                <a href={socialLinks.discord} target="_blank" rel="noopener noreferrer" className="text-fg-muted hover:text-fg">
                  Discord<span className="sr-only"> (opens in a new tab)</span>
                </a>
              )}
              <Link href="/dashboard#profile" className="text-fg-muted hover:text-fg">Edit profile</Link>
              {isAdmin && <Link href="/admin" className="text-fg-muted hover:text-fg">Admin</Link>}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href="/dashboard/submit" className="us-btn us-btn-secondary">Submit a project</Link>
            <Link href="/dashboard/impact-lab" className="us-btn us-btn-primary">Open Impact Lab</Link>
          </div>
        </header>

        {needsVerify && <VerifyEmailBanner variant="redesign" />}

        {labNotices.length > 0 && (
          <section aria-label="Impact Lab updates" className="space-y-2">
            {labNotices.map((notice) => (
              <Link
                key={notice.id}
                href={notice.href}
                className="block rounded-[12px] bg-select-soft px-4 py-3 text-select-text transition-colors hover:bg-subtle hover:text-fg"
              >
                <p className="text-sm font-medium leading-5">{notice.title}</p>
                <p className="mt-0.5 text-[13px] leading-5">{notice.body}</p>
              </Link>
            ))}
          </section>
        )}

        <section aria-label="Your numbers" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {kpis.map((k) => (
            <Link key={k.id} href={k.href} className="rounded-[12px] bg-surface p-4 text-fg shadow-[var(--shadow-card)] transition-colors hover:bg-subtle">
              <span className="flex items-center gap-1.5 text-[13px] leading-5 text-fg-muted"><DashIcon name={k.icon} className="size-3.5" />{k.label}</span>
              <span className="mt-3 block text-[26px] font-semibold leading-none tracking-[-0.02em] text-fg">{k.value}</span>
              <span className="mt-2 block truncate text-[13px] leading-5 text-fg-subtle">{k.sublabel}</span>
            </Link>
          ))}
        </section>

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.85fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <ImpactLabPanel status={impactLabStatus} event={labEvent} team={myTeam} />
            {subs.length > 0 ? <Submissions items={subs} /> : <SubmissionsEmpty />}
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            <EventsAgenda events={agenda} />
            <ProfileEditor
              initialFirstName={user.firstName}
              initialLastName={user.lastName}
              initialPhone={user.phone}
              initialImageUrl={user.imageUrl}
              email={user.email}
              memberSince={memberSince}
            />
          </div>
        </div>
      </div>
    </MemberShell>
  );
}

// ─── Presentation helpers (our redesign) ─────────────────────────────────────

const TZ = "Africa/Nairobi";
/** Midday in Nairobi on a calendar date such as "2026-12-17", so the day never shifts. */
const noon = (date: string) => new Date(`${date}T12:00:00+03:00`);
const shortDay = (date: string) => noon(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });
const shortMonth = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: TZ });
const roleName = (role: string) => role.charAt(0) + role.slice(1).toLowerCase().replace("_", " ");

function statusLine(next: Event | undefined) {
  if (!next) return "There is no event on the calendar right now. New dates appear here as soon as they are announced.";
  const day = noon(next.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
  return `Your next event is ${next.title}, on ${day} in ${next.city}.`;
}

const EVENT_KIND: Record<Event["type"], string> = {
  meetup: "Meetup",
  workshop: "Workshop",
  "career-talk": "Career talk",
  hackathon: "Hackathon",
  conversations: "Conversations",
};

interface Kpi {
  id: string;
  label: string;
  icon: DashIconName;
  value: string;
  sublabel: string;
  href: string;
}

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
  { title: string; description: string; short: string; badge: string; action: string; nextUp?: string }
> = {
  verify: {
    title: "Verify your email to unlock",
    description: "Your matching profile opens once your email is verified.",
    short: "Verify email",
    badge: "Locked",
    action: "Open Impact Lab",
  },
  "not-registered": {
    title: "Registration not found",
    description: "We could not match your account email to a Luma registration. Open Impact Lab to register.",
    short: "Register",
    badge: "Open",
    action: "Register",
    nextUp: "Register for Impact Lab",
  },
  profile: {
    title: "Complete your matching profile",
    description: "It takes two minutes, and it is how we place you on the right team.",
    short: "Profile due",
    badge: "Open",
    action: "Complete profile",
    nextUp: "Complete your matching profile",
  },
  waiting: {
    title: "Profile complete",
    description: "Teams drop Saturday morning. Check back here.",
    short: "Waiting",
    badge: "Open",
    action: "Open Impact Lab",
  },
  revealed: {
    title: "Your team is ready",
    description: "Meet your teammates and see your suggested project direction.",
    short: "Team ready",
    badge: "Live",
    action: "Open my team",
    nextUp: "Meet your Impact Lab team",
  },
  unassigned: {
    title: "Not on a team yet",
    description: "Open Impact Lab to ask to join a team, or wait to be placed.",
    short: "No team yet",
    badge: "Live",
    action: "Open Impact Lab",
    nextUp: "Ask to join an Impact Lab team",
  },
  archived: {
    title: "Your Impact Lab record",
    description: "Your team and what you built, kept as a record of the event.",
    short: "Finished",
    badge: "Ended",
    action: "View my record",
  },
};

function ImpactLabPanel({ status, event, team }: { status: ImpactLabStatus | null; event: EventRecord | null; team: Team | null }) {
  if (!status) {
    return (
      <Panel aria-labelledby="lab-h">
        <PanelHead id="lab-h" title="Impact Lab" />
        <div className="p-4">
          <p className="text-[15px] font-medium leading-snug text-ink">No Impact Lab is open right now</p>
          <p className="mt-1 text-[12.5px] text-ink-muted">When the next lab opens for registration, your status shows up here.</p>
          <div className="mt-4 flex gap-2">
            <Link href="/reports" className="us-btn us-btn-secondary">Past results</Link>
          </div>
        </div>
      </Panel>
    );
  }
  const copy = IMPACT_LAB_COPY[status];
  const track = team?.trackKey ? event?.tracks.find((t) => t.key === team.trackKey)?.label : undefined;
  const meta = [event?.dates, event?.location].filter(Boolean).join(" · ");
  return (
    <Panel aria-labelledby="lab-h">
      <PanelHead id="lab-h" title="Impact Lab">
        <Badge tone="muted">{copy.badge}</Badge>
      </PanelHead>
      <div className="p-4">
        {event && <p className="text-[15px] font-medium leading-snug text-ink">{event.name}</p>}
        {meta && <p className="mt-0.5 text-[12.5px] text-ink-muted">{meta}</p>}
        <div className="mt-4 rounded-[14px] bg-subtle px-3 py-2.5">
          <p className="text-sm font-medium leading-5 text-fg">{copy.title}</p>
          <p className="mt-0.5 text-[13px] leading-5 text-fg-muted">{copy.description}</p>
        </div>
        {team && (
          <dl className="mt-3 divide-y divide-[var(--border)] rounded-[14px] text-[13px] shadow-[var(--shadow-control)]">
            <Row k="Team" v={team.name} />
            {typeof team.table === "number" && <Row k="Table" v={`Table ${team.table}`} />}
            {track && <Row k="Track" v={track} />}
            <Row k="Members" v={String(team.memberIds.length)} />
          </dl>
        )}
        {team && typeof team.score?.total === "number" && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-[12.5px]"><span className="text-ink-muted">Team fit score</span><span className="font-medium text-ink">{team.score.total.toFixed(1)} / 100</span></div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--dash-hover)]"><div className="h-full rounded-full bg-ink-soft" style={{ width: `${Math.min(100, Math.max(0, team.score.total))}%` }} /></div>
          </div>
        )}
        <div className="mt-4 flex gap-2">
          <Link href="/dashboard/impact-lab" className="us-btn us-btn-primary">{copy.action}<DashIcon name="arrow" className="size-3.5" /></Link>
          <Link href="/reports" className="us-btn us-btn-secondary">Past results</Link>
        </div>
      </div>
    </Panel>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex items-center justify-between gap-3 px-3 py-2"><dt className="text-ink-muted">{k}</dt><dd className="truncate text-right text-ink">{v}</dd></div>;
}

interface SubmissionItem {
  key: string;
  type: string;
  title: string;
  status: string;
  createdAt: Date;
  href?: string;
}

const communityType = (t: string) => (t === "MCP" ? "MCP server" : t.charAt(0) + t.slice(1).toLowerCase());
const STATUS_LABEL: Record<string, string> = { PENDING: "In review", APPROVED: "Approved", REJECTED: "Not accepted" };
const statusLabel = (s: string) => STATUS_LABEL[s] ?? s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ");

function Submissions({ items }: { items: SubmissionItem[] }) {
  return (
    <Panel aria-labelledby="subs-h" id="submissions" className="scroll-mt-20 overflow-hidden">
      <PanelHead id="subs-h" title="My submissions">
        <Link href="/dashboard/submit" className="text-[12.5px] text-ink-muted hover:text-ink">Submit a project</Link>
      </PanelHead>
      <table className="w-full table-fixed text-left text-[13px]">
        <thead className="text-[12px] text-ink-muted">
          <tr className="border-b border-[var(--dash-line)]">
            <th scope="col" className="px-4 py-2 font-normal">Name</th>
            <th scope="col" className="hidden w-[150px] px-2 py-2 font-normal md:table-cell">Type</th>
            <th scope="col" className="w-[116px] px-2 py-2 font-normal">Status</th>
            <th scope="col" className="hidden w-[116px] px-4 py-2 text-right font-normal sm:table-cell">Sent</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--dash-line)]">
          {items.map((s) => (
            <tr key={s.key} className="hover:bg-[var(--dash-hover)]">
              <td className="px-4 py-3">
                <p className="truncate font-medium text-ink">{s.href ? <Link href={s.href} className="hover:underline">{s.title}</Link> : s.title}</p>
                <p className="truncate text-[12.5px] text-ink-muted md:hidden">{s.type}</p>
              </td>
              <td className="hidden truncate px-2 py-3 text-ink-soft md:table-cell">{s.type}</td>
              <td className="px-2 py-3"><Badge tone={s.status === "APPROVED" ? "muted" : "outline"}>{s.status === "APPROVED" && <span aria-hidden="true" className="size-1.5 rounded-full bg-ink-soft" />}{statusLabel(s.status)}</Badge></td>
              <td className="hidden whitespace-nowrap px-4 py-3 text-right text-ink-muted sm:table-cell">{s.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function Mascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 15" className={className} aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d={CLAWD_BODY} />
      <path fill="var(--dash-surface)" d={CLAWD_EYES} />
    </svg>
  );
}

function SubmissionsEmpty() {
  return (
    <Panel aria-labelledby="subs-h" id="submissions" className="scroll-mt-20">
      <PanelHead id="subs-h" title="My submissions" />
      <div className="flex flex-col items-center px-6 py-10 text-center">
        <Mascot className="h-8 w-auto text-ink-faint" />
        <p className="mt-4 text-[14px] font-medium text-ink">Claude has not seen a submission from you yet</p>
        <p className="mt-1 max-w-sm text-[13px] text-ink-muted">Ship something small with Claude, then share it. Your projects, ideas and demo requests appear here.</p>
        <div className="mt-4 flex gap-2">
          <Link href="/dashboard/submit" className="us-btn us-btn-primary">Submit your project</Link>
          <Link href="/resources" className="us-btn us-btn-secondary">Read a guide</Link>
        </div>
      </div>
    </Panel>
  );
}
