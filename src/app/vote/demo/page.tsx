import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Masthead, WRAP } from "@/components/karibu/kit";
import { VoteDemo } from "./VoteDemo";

export const metadata: Metadata = { title: "Voting demo", robots: { index: false, follow: false } };

/** Made-up entries, nothing saved. Previews only, and removed before this branch can merge. */
export default function VoteDemoPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <div className="bg-paper pb-16">
      <Masthead title="Choose the winner." lead="Demo with made-up builds. Nothing here is saved or sent to anyone." />
      <div className={WRAP}>
        <VoteDemo />
      </div>
    </div>
  );
}
