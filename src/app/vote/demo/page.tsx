"use client";
/* Temporary: made-up data for looking at the screens. Removed before review. */
import { useEffect, useState } from "react";
import { ShortEntryForm } from "@/components/karibu/entry/ShortEntryForm";
import { VoteScreen } from "@/components/karibu/vote/VoteScreen";
import { VoteTab } from "@/components/admin/impact-lab/VoteTab";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { voteEmail } from "@/lib/email";

const C = "impact-lab-season-finale-2026-12";
const f = formatForCohort(C).shortEntry!;
const at = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
const entry = { projectName: "Market Day Ledger", story: "Made-up story.", fix: "Made-up fix.", workflow: "Made-up.", works: "Made-up.", video: null, link: null, code: null, more: null, updatedAt: at(-10) };
const names = ["Sample One", "Sample Two", "Sample Three", "Sample Four", "Sample Five"];

export default function Demo() {
  const [s, setS] = useState<string | null>(null);
  useEffect(() => {
    const state = new URLSearchParams(window.location.search).get("s") ?? "before";
    let shared: boolean | null = state.includes("yes") ? true : null;
    const real = window.fetch;
    window.fetch = async (url, init) => {
      const u = String(url);
      const json = (b: object) => new Response(JSON.stringify(b), { headers: { "content-type": "application/json" } });
      if (u.includes("csrf")) return json({ token: "x" });
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (typeof body.share === "boolean") shared = body.share;
      if (u.includes("/api/admin/")) {
        const row = (i: number, o = {}) => ({ teamId: `t${i}`, name: names[i], projectName: `Build ${i}`, points: 0, places: [0, 0, 0], voted: false, shared: null, excluded: false, hasProof: true, onBallot: true, sameNameAs: [], firstSentAt: at(-14), linksToCheck: [], ...o });
        return json({ success: true, data: { eventStatus: "LIVE", phase: "before", openAt: at(20), closeAt: at(44), entriesCloseAt: at(20), needsProof: true, points: [3, 2, 1], picksNeeded: 3, ballotSize: 4, ballotsIn: 0, tied: [], toFinish: 1, toNudge: 3, toInvite: 0, toRemind: 0, replyTo: "x@example.com", rows: [row(0, { shared: true }), row(1), row(2, { shared: false, linksToCheck: [{ label: "Watch the video", url: "https://drive.google.com/x", why: "Google Drive links are private until you let anyone with the link open them. Open yours in a private window to check." }] }), row(3, { sameNameAs: ["Five Sample"] }), row(4, { sameNameAs: ["Sample Four"], hasProof: false, onBallot: false, firstSentAt: at(-1) })] } });
      }
      if (u.includes("/entry")) return json({ success: true, state: "open", now: at(0), openAt: null, closeAt: at(24), mine: state.startsWith("new") && !body.projectName ? null : { name: "Amani Test", email: "amani@example.com", editCode: "ABC123", shared, entry }, shared });
      if (u.includes("/vote")) {
        const open = state.startsWith("open");
        return json({ success: true, data: { phase: open ? "open" : "before", now: at(0), openAt: at(open ? -1 : 24), closeAt: at(48), entriesCloseAt: open ? null : at(24), winner: null, points: [3, 2, 1], picksNeeded: 3, me: { name: "Amani Test", projectName: "Market Day Ledger", shared, onBallot: true, hasProof: open || state.includes("proof") }, entries: open ? names.map((name, i) => ({ id: `${i}`, name, projectName: `Build ${i}`, answers: i % 2 ? null : [{ heading: "The story", text: "Made-up." }], links: i % 2 ? [] : [{ label: "Watch the video", url: "https://example.com" }] })) : [], picks: [], sentAt: null } });
      }
      return real(url, init);
    };
    setS(state);
  }, []);
  if (!s) return null;
  if (s === "mail")
    return [[true, false], [false, true], [false, false]].map(([hasProof, answered], i) => (
      <iframe key={i} title={`${i}`} className="h-[900px] w-full" srcDoc={voteEmail({ kind: "nudge", to: "a@example.com", eventName: "Season Finale", mark: "2027", voteUrl: "https://example.com/vote", entriesClose: "on Saturday 2 January at 8 PM", voteCloses: "on Sunday 3 January at 8 PM", hasProof, answered }).html} />
    ));
  if (s === "admin") return <div className="bg-[#0a0a0a] p-4 text-white"><VoteTab cohort={C} /></div>;
  return (
    <div className="mx-auto max-w-[700px] bg-paper p-5">
      {s.startsWith("new") || s.startsWith("saved") ? <ShortEntryForm cohort={C} questions={f.questions} proofs={f.proofs} voted /> : <VoteScreen cohort={C} />}
    </div>
  );
}
