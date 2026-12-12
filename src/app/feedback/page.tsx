import type { Metadata } from "next";
import { FeedbackForm } from "@/redesign/forms/FeedbackForm";
import { Container, Eyebrow } from "@/redesign/ui/Primitives";

export const metadata: Metadata = { title: "Feedback", description: "Tell Claude Community Kenya what worked and what to change." };

export default function FeedbackPage() {
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden="true" className="beads-field absolute inset-x-0 top-0 -z-10 h-80 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <Container size="md" className="pb-24 pt-16">
        <Eyebrow>Feedback</Eyebrow>
        <h1 className="mt-5 text-6xl leading-[0.98] text-ink">Your thoughts. <em className="font-display text-clay">Tell us.</em></h1>
        <p className="mt-4 text-lg text-ink-soft">Two minutes of your time. For new event ideas, use <a href="/get-involved?role=idea" className="font-semibold text-clay underline underline-offset-4">Pitch an idea</a> instead.</p>
        <div className="mt-10"><FeedbackForm /></div>
      </Container>
    </section>
  );
}
