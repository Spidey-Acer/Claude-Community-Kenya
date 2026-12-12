import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getEvents } from "@/lib/events/queries";
import { MemberShell } from "@/redesign/member/MemberShell";
import { ShowcaseComposer, type ComposerEventOption } from "@/components/karibu/showcase/ShowcaseComposer";
import { VerifyEmailBanner } from "../VerifyEmailBanner";

export const metadata: Metadata = {
  title: "Submit your project | Claude Community Kenya",
  description: "Share a project, demo, tool or prompt with the community from your dashboard.",
  robots: { index: false, follow: false },
};

/**
 * /dashboard/submit — the showcase composer inside the member shell.
 *
 * Same form and the same API as the public /showcase/submit page; the
 * difference is the frame. A member who starts from their dashboard stays in
 * it: the sidebar, top bar and header rhythm are the member shell's, and after
 * posting they get a link to the live post rather than being routed out to the
 * public showcase.
 */
export default async function DashboardSubmitPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/login?callbackUrl=/dashboard/submit");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { firstName: true, lastName: true, email: true, role: true, active: true, emailVerified: true },
  });
  if (!user) redirect("/login");

  const member = { firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role };

  // Same gate the API re-checks on every write: signed in, active, verified.
  if (!user.active || !user.emailVerified) {
    return (
      <MemberShell member={member} nextUp={[]} title="Submit your project">
        <div className="mx-auto max-w-3xl space-y-5">
          <SubmitHeader />
          <VerifyEmailBanner variant="redesign" />
          <p className="text-[13.5px] text-ink-muted">
            Verify your email first, then come back here to share what you built.
          </p>
        </div>
      </MemberShell>
    );
  }

  // All events, newest first — a post can point at a past event it grew out
  // of just as easily as one it's launching at.
  const events = await getEvents().catch(() => []);
  const eventOptions: ComposerEventOption[] = events.flatMap((e) =>
    e.id ? [{ id: e.id, title: e.title, date: e.date, city: e.city }] : [],
  );

  return (
    <MemberShell member={member} nextUp={[]} title="Submit your project">
      <div className="mx-auto max-w-3xl space-y-5">
        <SubmitHeader />
        <ShowcaseComposer inShell authState={{ status: "ready", events: eventOptions }} />
      </div>
    </MemberShell>
  );
}

/** Same header rhythm as the member home and the Impact Lab page. */
function SubmitHeader() {
  return (
    <header>
      <p className="mb-1 text-[12px] font-medium uppercase tracking-[0.12em] text-clay">Showcase</p>
      <h1 className="dash-title text-[24px] leading-tight text-ink sm:text-[26px]">Built something with Claude?</h1>
      <p className="mt-1 text-[13.5px] text-ink-muted">
        Share it with the community: a screenshot, a demo clip, what you need help with next.
      </p>
    </header>
  );
}
