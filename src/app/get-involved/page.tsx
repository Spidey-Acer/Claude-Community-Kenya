import type { Metadata } from "next";
import { CONTACT } from "@/lib/constants";
import { PageHero } from "@/redesign/sections/Shared";
import { GetInvolvedForms } from "@/redesign/forms/GetInvolvedForms";
import { Container } from "@/redesign/ui/Primitives";

export const metadata: Metadata = { title: "Get involved", description: "Speak, volunteer or pitch an idea to Claude Community Kenya." };

export default function GetInvolvedPage() {
  return (
    <>
      <PageHero eyebrow="Get involved" title={<>Make the room <em className="font-display text-clay">better.</em></>} lead="Every event runs on members who speak, volunteer and bring ideas. Choose how you would like to help." />
      <section className="pb-24">
        <Container size="lg">
          <GetInvolvedForms />
          <a href={`mailto:${CONTACT.email}`} className="group mt-10 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6 rounded-[var(--card-radius)] border border-dashed border-[var(--tone-paper-edge)] bg-paper-card p-6 hover:border-clay">
            <span>
              <span className="block font-serif text-2xl text-ink">Just want to tell us something?</span>
              <span className="mt-1 block text-ink-soft">Email the organisers at {CONTACT.email}.</span>
            </span>
            <span className="shrink-0 font-semibold text-clay group-hover:underline">Send an email →</span>
          </a>
        </Container>
      </section>
    </>
  );
}
