/**
 * Home, Summit Season direction (see world-class-references.md). Section order:
 * KE hero (the mark flies into the navbar) → county maps (Kisumu, Nairobi, Mombasa on 3D planes; the skiing Claude sinks into the fixtures) → fixtures → stats → people (organisers) → partners → footer (layout).
 * Round 7 (at Chrisben's request): removed the pinned city photo panels, the "Where we meet" text block, the manifesto and Welcome
 * block, the Build Day podium and the talks and learning section; "Pick your role" is commented out below, not deleted.
 * The people and partners sections share one surface (bg-paper-alt with grain).
 * The Claude splash runs from the root layout, unchanged.
 * Every figure here is verified against the live site; placeholders are labelled on the page.
 */
import { CountyMaps } from "@/redesign/counties/CountyMaps";
import { NextTicket } from "@/redesign/summit/NextTicket";
import { KeHero } from "@/redesign/summit/KeHero";
import { Fixtures } from "@/redesign/summit/Fixtures";
import { People } from "@/redesign/sections/People";
// Hidden at Chrisben's request, round 7. Uncomment this import and <RoleDeck /> below to bring it back.
// import { RoleDeck } from "@/redesign/summit/RoleDeck";
import { PartnersBand } from "@/redesign/summit/PartnersBand";
import { SummitMotion } from "@/redesign/summit/SummitMotion";
import { getEvents, getTeam } from "@/redesign/lib/repository";
import { partners } from "@/redesign/data/partners";

export default async function Home() {
  const [events, team] = await Promise.all([getEvents(), getTeam()]);
  const next = events.find((e) => e.status === "upcoming") ?? null;
  return (
    <>
      <SummitMotion />
      <KeHero />
      <CountyMaps />
      <Fixtures events={events} next={next} seasonLabel="2026" />
      {/* Stats strip hidden: its figures (for example "19 projects shipped in one night") are not in their database. */}
      <People team={team} id="players-title" surface="cck-grain bg-paper-alt" className="pb-12 sm:pb-16" />
      {/* Hidden at Chrisben's request, round 7: "Your turn. Pick your role." stays in the code but does not render. */}
      {/* <RoleDeck /> */}
      <PartnersBand partners={partners} />
      <NextTicket next={next} />
    </>
  );
}
