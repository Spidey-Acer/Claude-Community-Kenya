/**
 * Home, Summit Season direction (see world-class-references.md). Section order:
 * portrait hero (three drifting columns of real community photos, after the Meet Your Legend cover; the KE video
 * mark is retired, see components/karibu/PortraitHero.tsx) → county maps (Kisumu, Nairobi, Mombasa on 3D planes; the skiing Claude sinks into the fixtures) → fixtures → stats → people (organisers) → partners → footer (layout).
 * Round 7 (at Chrisben's request): removed the pinned city photo panels, the "Where we meet" text block, the manifesto and Welcome
 * block, the Build Day podium and the talks and learning section; "Pick your role" is commented out below, not deleted.
 * The people and partners sections share one surface (bg-paper-alt with grain).
 * The Claude splash runs from the root layout, unchanged.
 * Every figure here is verified against the live site; placeholders are labelled on the page.
 */
import { CountyMaps } from "@/redesign/counties/CountyMaps";
import { NextTicket } from "@/redesign/summit/NextTicket";
import { PortraitHero } from "@/components/karibu/PortraitHero";
import { loadPublicPhotos } from "@/lib/hidden-photos";
import { Fixtures } from "@/redesign/summit/Fixtures";
import { People } from "@/redesign/sections/People";
// Hidden at Chrisben's request, round 7. Uncomment this import and <RoleDeck /> below to bring it back.
// import { RoleDeck } from "@/redesign/summit/RoleDeck";
import { PartnersBand } from "@/redesign/summit/PartnersBand";
import { SummitMotion } from "@/redesign/summit/SummitMotion";
import { getEvents } from "@/redesign/lib/repository";
import { team } from "@/redesign/data/team";
import { StatsStrip, type StatItem } from "@/redesign/summit/StatsStrip";
import { partners } from "@/redesign/data/partners";

export default async function Home() {
  const [events, photos] = await Promise.all([getEvents(), loadPublicPhotos()]);
  const next = events.find((e) => e.status === "upcoming") ?? null;
  const counted = events.map((e) => e.attendees ?? 0).filter((n) => n > 0);
  const cities = new Set(events.map((e) => e.city)).size;
  // Every figure comes from their events table. A count of 0 is left out, and with no events
  // (for example when the database is unavailable) the whole strip is hidden. No fixed fallback numbers.
  const stats: StatItem[] = [
    { value: events.length, label: "Events so far", source: "Live events list" },
    { value: cities, label: "Cities", source: "Nairobi, Mombasa, Kisumu" },
    { value: counted.length ? Math.max(...counted) : 0, label: "Builders at one Impact Lab", source: "AI Mashinani, July 2026" },
  ].filter((s) => s.value > 0);

  return (
    <>
      <SummitMotion />
      <PortraitHero photos={photos.flag} />
      <CountyMaps />
      <Fixtures events={events} next={next} seasonLabel="2026" />
      {stats.length > 0 && <StatsStrip stats={stats} />}
      <People team={team} id="players-title" surface="cck-grain bg-paper-alt" className="pb-12 sm:pb-16" />
      {/* Hidden at Chrisben's request, round 7: "Your turn. Pick your role." stays in the code but does not render. */}
      {/* <RoleDeck /> */}
      <PartnersBand partners={partners} />
      <NextTicket next={next} />
    </>
  );
}
