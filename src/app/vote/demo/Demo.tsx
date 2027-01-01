"use client";

/** Runs the real screens against an in-memory stand-in for their APIs. */

import { useEffect, useState } from "react";
import "@/components/admin/ui/admin.css";
import "@/components/admin/impact-lab/lab.css";
import type { VoteAdminData } from "@/app/api/admin/impact-lab/vote/route";
import type { VoteEntry, VoteView } from "@/app/api/impact-lab/vote/route";
import { VoteTab } from "@/components/admin/impact-lab/VoteTab";
import { ShortEntryForm } from "@/components/karibu/entry/ShortEntryForm";
import { VoteScreen } from "@/components/karibu/vote/VoteScreen";
import type { EntryProof, EntryQuestion, PeerVoteFormat } from "@/lib/impact-lab/event-format";

const ENTRIES_CLOSE = "2027-01-02T17:00:00.000Z";
const VOTE_CLOSES = "2027-01-03T17:00:00.000Z";
const BUILDS = ["Shop stock counter", "Matatu fare log", "Exam planner", "Water bill tracker", "Chama book", "Recipe saver", "Farm diary", "Rent reminder"];
const entries: VoteEntry[] = BUILDS.map((projectName, i) => ({
  id: `demo-${i}`,
  name: `Demo Builder ${i + 1}`,
  projectName,
  answers:
    i % 4 === 2
      ? null
      : [
          { heading: "The story", text: "A made-up pain point, written to about the length people really typed on the night, so the card looks the way it will." },
          { heading: "How it fixes it in 2027", text: "A made-up fix." },
          { heading: "How they built it with Claude", text: "A made-up account of what was asked, what broke and how it was fixed." },
          { heading: "What works now", text: "The main screen works. Saving does not yet." },
        ],
  links: i % 4 === 2 ? [] : [{ label: "Watch the video", url: "https://example.com/" }, ...(i % 2 ? [] : [{ label: "Open the build", url: "https://example.com/" }])],
}));
const STEPS = ["1. Add to your entry", "2. Before the vote", "3. Vote", "4. Emails", "5. Organisers"] as const;

export function Demo({
  questions,
  proofs,
  vote,
  mails,
}: {
  questions: readonly EntryQuestion[];
  proofs: readonly EntryProof[];
  vote: PeerVoteFormat;
  mails: { subject: string; html: string }[];
}) {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    const real = window.fetch;
    let shared: boolean | null = null;
    let picks: string[] = [];
    let sentAt: string | null = null;
    let entry: Record<string, unknown> = { projectName: "My own build", story: "A made-up story.", fix: "A made-up fix.", workflow: "A made-up workflow.", works: "The main screen.", video: null, link: null, code: null, more: null, updatedAt: new Date().toISOString() };
    const adminRows = BUILDS.map((projectName, i) => ({
      teamId: `demo-${i}`, name: `Demo Builder ${i + 1}`, projectName, points: [14, 14, 9, 7, 4, 2, 0, 0][i], places: [[4, 1, 0], [3, 2, 1], [2, 1, 1], [1, 2, 0], [0, 2, 0], [0, 0, 2], [0, 0, 0], [0, 0, 0]][i],
      voted: i < 5, shared: i % 4 === 2 ? false : i === 5 ? null : true, excluded: false, hasProof: i !== 7, onBallot: i !== 7, sameNameAs: [],
    }));
    const admin: VoteAdminData = {
      eventStatus: "LIVE", phase: "open", openAt: ENTRIES_CLOSE, closeAt: VOTE_CLOSES, entriesCloseAt: ENTRIES_CLOSE, needsProof: true, points: vote.points, picksNeeded: 3, ballotSize: 7, ballotsIn: 5,
      rows: adminRows, tied: ["demo-0", "demo-1"], toFinish: 0, toInvite: 0, toRemind: 2, replyTo: "replies@example.com",
    };
    window.fetch = async (input, init) => {
      const url = String(input);
      const before = window.location.hash === "#before";
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (url.startsWith("/api/admin/impact-lab/vote/mail")) return Response.json({ success: true, data: init?.method === "POST" ? { sent: 1, failed: 0 } : mails[url.includes("finish") ? 0 : url.includes("invite") ? 2 : 3] });
      if (url.startsWith("/api/admin/impact-lab/vote")) return Response.json({ success: true, data: admin });
      if (url.startsWith("/api/impact-lab/entry")) {
        if (init?.method === "POST") entry = { ...entry, ...body, updatedAt: new Date().toISOString() };
        const mine = { name: "Demo Builder", email: "demo@example.com", editCode: "DEMO22", entry };
        return Response.json({ success: true, state: "open", now: new Date().toISOString(), openAt: null, closeAt: ENTRIES_CLOSE, winner: null, mine });
      }
      if (!url.startsWith("/api/impact-lab/vote")) return real(input, init);
      if (body.action === "share") shared = body.share;
      if (body.action === "ballot") {
        picks = body.picks;
        sentAt = new Date().toISOString();
      }
      const view: VoteView = {
        phase: before ? "before" : "open", now: new Date().toISOString(), openAt: ENTRIES_CLOSE, closeAt: VOTE_CLOSES, entriesCloseAt: before ? ENTRIES_CLOSE : null, winner: null, points: vote.points, picksNeeded: 3,
        me: { name: "Demo Builder", projectName: "My own build", shared, onBallot: !before, hasProof: !before }, entries: before ? [] : entries, picks, sentAt,
      };
      return Response.json({ success: true, data: view });
    };
    queueMicrotask(() => setStep(0));
    return () => {
      window.fetch = real;
    };
  }, [mails, vote]);

  function go(next: number) {
    window.history.replaceState(null, "", next === 1 ? "#before" : "#");
    setStep(next);
  }

  return (
    <div className="mx-auto max-w-[1180px] space-y-6 bg-paper px-5 py-6 md:px-10">
      <p className="font-inter text-small text-ink-soft">Demo with made-up builds. Nothing here is saved or sent.</p>
      <div className="flex flex-wrap gap-2">
        {STEPS.map((label, i) => (
          <button key={label} type="button" aria-pressed={step === i} onClick={() => go(i)} className="min-h-11 rounded-ctl border border-sand-2 px-3 font-inter text-small text-ink aria-pressed:bg-band-bg aria-pressed:text-on-band">
            {label}
          </button>
        ))}
      </div>
      {(step === 1 || step === 2) && (
        <header className="relative overflow-hidden rounded-panel bg-panel-dark px-5 pb-7 pt-6 sm:px-10 sm:pb-10 sm:pt-9">
          <p className="font-display text-[5rem] font-medium leading-none tracking-tight text-clay-light sm:text-[8rem]">{vote.mark}</p>
          <p className="mt-3 font-inter text-small text-on-panel-dark-muted">Season Finale · 31 Dec 2026 to 1 Jan 2027</p>
          <h1 className="mt-6 font-display text-display font-medium tracking-tight text-on-panel-dark">{vote.title}</h1>
          <p className="mt-3 max-w-[620px] font-inter text-body text-on-panel-dark">{vote.lead}</p>
        </header>
      )}
      {step === 0 && <ShortEntryForm cohort="demo" questions={questions} proofs={proofs} voted />}
      {step === 1 && <VoteScreen key="before" cohort="demo" />}
      {step === 2 && <VoteScreen key="open" cohort="demo" />}
      {step === 3 &&
        mails.map((mail, i) => (
          <section key={i} className="space-y-2">
            <h2 className="font-inter text-body font-semibold text-ink">{mail.subject}</h2>
            <iframe title={mail.subject} sandbox="" srcDoc={mail.html} className="h-[820px] w-full max-w-[640px] border-0" />
          </section>
        ))}
      {step === 4 && (
        <div className="adm">
          <VoteTab cohort="demo" />
        </div>
      )}
    </div>
  );
}
