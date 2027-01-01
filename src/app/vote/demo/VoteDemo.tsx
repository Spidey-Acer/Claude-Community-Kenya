"use client";

/** Runs the real VoteScreen against an in-memory stand-in for its API. */

import { useEffect, useState } from "react";
import type { VoteEntry, VoteView } from "@/app/api/impact-lab/vote/route";
import { VoteScreen } from "@/components/karibu/vote/VoteScreen";

const BUILDS = ["Shop stock counter", "Matatu fare log", "Exam planner", "Water bill tracker", "Chama book", "Recipe saver", "Farm diary", "Rent reminder"];
const entries: VoteEntry[] = BUILDS.map((projectName, i) => ({
  id: `demo-${i}`,
  name: `Demo Builder ${i + 1}`,
  projectName,
  answers:
    i % 3 === 2
      ? null
      : [
          { heading: "The story", text: "A made-up pain point, written to about the length people really typed on the night, so the card looks the way it will." },
          { heading: "How it fixes it in 2027", text: "A made-up fix." },
          { heading: "How they built it with Claude", text: "A made-up account of what was asked, what broke and how it was fixed." },
          { heading: "What works now", text: "The main screen works. Saving does not yet." },
        ],
  link: i % 3 === 0 ? "https://example.com/" : null,
}));

export function VoteDemo() {
  const [ready, setReady] = useState(false);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    queueMicrotask(() => setPhone(window.location.search === "?phone"));
    const real = window.fetch;
    let signedIn = false;
    let shared: boolean | null = null;
    let picks: string[] = [];
    let sentAt: string | null = null;
    const view = (): VoteView => ({
      phase: "open",
      now: new Date().toISOString(),
      openAt: new Date(Date.now() - 3_600_000).toISOString(),
      closeAt: new Date(Date.now() + 86_400_000).toISOString(),
      winner: null,
      points: [3, 2, 1],
      picksNeeded: 3,
      me: signedIn ? { name: "Demo Builder", projectName: "My own build", shared, onBallot: true } : null,
      entries: signedIn ? entries : [],
      picks,
      sentAt,
    });
    window.fetch = async (input, init) => {
      const url = String(input);
      if (!url.startsWith("/api/impact-lab/vote")) return real(input, init);
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (url.includes("/vote/link")) return Response.json({ success: true });
      if (init?.method === "PUT") signedIn = true;
      if (init?.method === "DELETE") {
        signedIn = false;
        return Response.json({ success: true });
      }
      if (body.action === "share") shared = body.share;
      if (body.action === "ballot") {
        picks = body.picks;
        sentAt = new Date().toISOString();
      }
      return Response.json({ success: true, data: view() });
    };
    queueMicrotask(() => setReady(true));
    return () => {
      window.fetch = real;
    };
  }, []);
  if (phone) return <iframe title="Phone size" src="/vote/demo" width={390} height={780} className="border border-sand" />;
  return (
    <>
      <p className="mb-6 font-inter text-small text-ink-muted">To get in here, press Use my edit code instead and type any email and code.</p>
      {ready && <VoteScreen cohort="demo" />}
    </>
  );
}
