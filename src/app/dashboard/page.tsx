import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { BTN_OUTLINE, H1, META, WRAP } from "@/components/karibu/kit/tokens";
import { CommunityFeed } from "@/components/member/CommunityFeed";
import { ConfirmForSolo } from "@/components/member/ConfirmForSolo";
import { DoSomething } from "@/components/member/DoSomething";
import { GuestHome } from "@/components/member/GuestHome";
import { GuestTour } from "@/components/member/guide/GuestTour";
import { CouldNotLoad, HomeSection } from "@/components/member/HomeSection";
import { NextEventCard } from "@/components/member/NextEventCard";
import { NextStepCard } from "@/components/member/NextStepCard";
import { ApplicationsPanel, LabsPanel, ProjectsPanel } from "@/components/member/YoursPanels";
import { YoursTabs } from "@/components/member/YoursTabs";
import { loadAccount, missingFromProfile, needsConfirm } from "@/lib/member/account";
import { loadCommunity } from "@/lib/member/community";
import { stepFacts } from "@/lib/member/facts";
import { loadGuestNight } from "@/lib/member/guest-night";
import { loadLabs } from "@/lib/member/labs";
import { loadNextEvent } from "@/lib/member/next-event";
import { nextStep } from "@/lib/member/next-step";
import { section } from "@/lib/member/section";
import { loadSoloNight } from "@/lib/member/solo";
import { soloCopy } from "@/components/member/solo-event-copy";
import { loadApplications, loadProjects } from "@/lib/member/yours";
import { SignOutButton } from "./SignOutButton";
import { VerifyEmailBanner } from "./VerifyEmailBanner";
import { ProfileEditor } from "./ProfileEditor";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your CCK member dashboard.",
  robots: { index: false, follow: false },
};

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"]);

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.email) redirect("/login?callbackUrl=/dashboard");

  const account = await loadAccount(session.user.email);
  if (!account) redirect("/login");

  const [labs, community, projects, applications] = await Promise.all([
    section("labs", () => loadLabs(account)),
    section("community", () => loadCommunity(account.id)),
    section("projects", () => loadProjects(account)),
    section("applications", () => loadApplications(account)),
  ]);
  const event = await section("next event", () => loadNextEvent(account, labs.ok ? labs.data : []));

  const solo = await section("solo night", () => loadSoloNight(account, labs.ok ? labs.data : [], event.ok ? event.data : null));

  const guest = await section("guest night", () => loadGuestNight(account.id, labs.ok ? labs.data : []));
  // Only a proven guest gets the guest page. Everyone unproven keeps their own, listed or not.
  const night = guest.ok && guest.data?.status === "guest" ? guest.data : null;
  const unproven = guest.ok && guest.data?.status === "confirm-email" ? guest.data : null;

  const now = new Date();
  const facts = stepFacts(account, labs.ok ? labs.data : [], event.ok ? event.data : null, now, solo.ok ? solo.data : null);
  // With the labs unread we cannot say anyone is not registered.
  const step = nextStep(labs.ok ? facts : { ...facts, unregistered: null }, now);

  // An unconfirmed address on a solo night keeps the entry page within reach.
  const unconfirmedSolo = step.kind === "confirm" && solo.ok && solo.data ? soloCopy(solo.data.state) : null;

  const question = community.ok ? community.data.find((i) => i.kind === "question") : undefined;
  const missing = missingFromProfile(account);

  return (
    <div className="pb-14 pt-6 sm:pt-10">
      <div className={WRAP}>
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
          <div className="min-w-0">
            <h1 className={H1}>Karibu, {account.firstName}.</h1>
            <p className={`mt-1 ${META}`}>
              Member since {account.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Nairobi" })}
            </p>
          </div>
          {ADMIN_ROLES.has(account.role) && (
            <Link href="/admin" className={`${BTN_OUTLINE} !min-h-11 !text-small`}>Open admin</Link>
          )}
          {night && <GuestTour userKey={account.id} firstName={account.firstName} eventDate={night.event.date} stage={night.stage} sent={night.sent} opensAt={night.opensAt} closesAt={night.closesAt} serverNow={now.toISOString()} />}
        </header>

        {night ? (
          <GuestHome night={night} checkInCohort={event.ok ? (event.data?.checkInCohort ?? null) : null} now={now} />
        ) : step.kind === "confirm" ? (
          <div className="[&>div]:mb-0">
            <VerifyEmailBanner title={unconfirmedSolo?.title} body={unconfirmedSolo?.description} />
            {unconfirmedSolo?.action && (
              <Link href={unconfirmedSolo.action.href} className={`mt-3 w-full sm:w-auto ${BTN_OUTLINE}`}>{unconfirmedSolo.action.label}</Link>
            )}
          </div>
        ) : (
          <NextStepCard step={step} />
        )}
        {unproven && step.kind !== "confirm" && <ConfirmForSolo night={unproven} now={now} />}

        {/* On a phone the two columns dissolve and `order` sets the reading order. */}
        <div className="mt-8 flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start lg:gap-12">
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-10">
            <HomeSection title="Community now" className="order-2">
              {community.ok ? <CommunityFeed items={community.data} /> : <CouldNotLoad what="what others are doing" />}
            </HomeSection>
            <HomeSection id="projects" title="Yours" className="order-3">
              <YoursTabs
                tabs={[
                  { key: "projects", label: "Projects", count: projects.ok ? projects.data.length : null, panel: projects.ok ? <ProjectsPanel projects={projects.data} /> : <CouldNotLoad what="your projects" /> },
                  { key: "labs", label: "Impact Labs", count: labs.ok ? labs.data.length : null, panel: labs.ok ? <LabsPanel labs={labs.data} unconfirmed={needsConfirm(account)} /> : <CouldNotLoad what="your Impact Labs" /> },
                  { key: "applications", label: "Applications", count: applications.ok ? applications.data.length : null, panel: applications.ok ? <ApplicationsPanel applications={applications.data} /> : <CouldNotLoad what="your applications" /> },
                ]}
              />
            </HomeSection>
          </div>

          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-10">
            {!night && (!event.ok || event.data) && (
              <HomeSection title="Next event" aside={{ label: "All events", href: "/events" }} className="order-1">
                {event.ok && event.data ? <NextEventCard event={event.data} now={now} /> : <CouldNotLoad what="the next event" />}
              </HomeSection>
            )}
            <HomeSection title="Do something" className="order-4">
              <DoSomething conversationHref={question ? `/conversations/${question.slug}` : "/reports"} />
            </HomeSection>
            <HomeSection id="profile" title="Your profile" className="order-5">
              {missing.length > 0 && <p className={`mb-2 ${META}`}>Still missing: {missing.join(" and ")}.</p>}
              <ProfileEditor
                initialFirstName={account.firstName}
                initialLastName={account.lastName}
                initialPhone={account.phone}
                initialImageUrl={account.imageUrl}
                email={account.email}
              />
              <div className="mt-3"><SignOutButton /></div>
            </HomeSection>
          </div>
        </div>
      </div>
    </div>
  );
}
