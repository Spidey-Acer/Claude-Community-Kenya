import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { voteEmail, type VoteEmailKind } from "@/lib/email";
import { formatForCohort, nairobiWhen } from "@/lib/impact-lab/event-format";
import { Demo } from "./Demo";

export const metadata: Metadata = { title: "Voting demo", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Made-up entries, nothing saved or sent. Previews only, and removed before this branch can merge. */
export default function DemoPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  const format = formatForCohort("impact-lab-season-finale-2026-12");
  const mail = (kind: VoteEmailKind, hasProof: boolean) =>
    voteEmail({
      kind,
      to: "builder@example.com",
      eventName: "Season Finale",
      mark: "2027",
      voteUrl: "https://www.claudekenya.org/vote/impact-lab-season-finale-2026-12",
      entriesClose: nairobiWhen("2027-01-02T17:00:00Z", new Date(0)),
      voteCloses: nairobiWhen("2027-01-03T17:00:00Z", new Date(0)),
      hasProof,
    });
  return (
    <Demo
      questions={format.shortEntry!.questions}
      proofs={format.shortEntry!.proofs}
      vote={format.peerVote!}
      mails={[mail("finish", false), mail("finish", true), mail("invite", true), mail("reminder", true)].map(({ subject, html }) => ({ subject, html }))}
    />
  );
}
