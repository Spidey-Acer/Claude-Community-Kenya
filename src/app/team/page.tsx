import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/redesign/sections/Shared";
import { People } from "@/redesign/sections/People";
import { ButtonLink } from "@/redesign/ui/Button";

export const metadata: Metadata = { title: "Team", description: "The organisers behind Claude Community Kenya: Peter Kibet, Billy Mwangi and Sam Kyalo." };

import { team } from "@/redesign/data/team";

export default function TeamPage() {
  return (
    <>
      <PageHero eyebrow="Team" title={<>Many hands, <em className="font-display text-clay">one room.</em></>} lead="Claude Community Kenya is run by volunteers in Nairobi, Mombasa and Kisumu. Here is who does what, and where we need you.">
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/get-involved?role=volunteer" arrow>Volunteer with us</ButtonLink>
          <ButtonLink href="/about" variant="secondary">Read our story</ButtonLink>
        </div>
      </PageHero>
      <People team={team} action={{ href: "/events", label: "See where we meet" }} className="pt-4 sm:pt-8" />
      <CtaBand title="Want your face here?" lead="City hosts and volunteers are the heart of every event. Tell us your city and what you would like to help with." />
    </>
  );
}
