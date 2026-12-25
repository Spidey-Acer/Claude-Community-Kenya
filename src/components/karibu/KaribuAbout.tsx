/**
 * KaribuAbout: the About page. Every photo is a print, from the masthead to
 * the people; everything else is plain text on the page. The site shows no
 * member, attendee or city counts, so none appear here.
 */

import { ChevronDown, Github, Globe, Linkedin, Twitter } from "lucide-react";
import type { PhotoView, TeamMemberView } from "@/lib/data";
import { communityLifePhotos, type StaticPhoto } from "@/components/karibu/photos";
import { RecapGallery } from "@/components/karibu/RecapGallery";
import { CtaBand } from "@/components/karibu/CtaBand";
import { Print } from "@/components/karibu/inner/Print";
import inner from "@/components/karibu/inner/Inner.module.css";
import { SupporterWall } from "@/components/karibu/SupporterWall";
import { SUPPORTERS } from "@/components/karibu/supporters";
import {
  BTN_OUTLINE, LEAD, Masthead, META, NewTabNote, Section, SectionHeading, SiteImage, Slab, SlabMotion, SUBHEAD, WRAP,
} from "@/components/karibu/kit";
import { SITE_SELF_DESCRIPTION } from "@/lib/constants";

/** Entries shown before the rest open in place. */
const TIMELINE_NEWEST = 6;

interface TimelineEntry {
  date: string;
  title: string;
  /** The place the event title carried, printed under the date. */
  city?: string | null;
  description: string;
  hash: string;
}

const VALUES = [
  { title: "Free, always", body: "No fees, no gatekeeping. The community stays open to everyone." },
  { title: "Hands-on", body: "We learn by building real things together, not by lecturing." },
  { title: "Warm & local", body: "Kenyan at heart, globally connected. Everyone is welcome here." },
];

export function KaribuAbout({
  team,
  timelineEntries,
  photos,
  karuraPhotos,
  mastheadPhoto,
  firstMeetupPhoto,
}: {
  team: TeamMemberView[];
  timelineEntries: TimelineEntry[];
  photos: PhotoView[];
  karuraPhotos: readonly StaticPhoto[];
  /** Static photos, with any an admin has hidden already left out (null). */
  mastheadPhoto: string | null;
  firstMeetupPhoto: string | null;
}) {
  const activeTeam = team.filter((m) => m.active !== false);
  const lifePhotos = communityLifePhotos(photos);

  return (
    <>
      <SlabMotion />
      <Masthead
        title={<>We&apos;re a free, <span className="whitespace-nowrap">founder-led</span> community.</>}
        lead={SITE_SELF_DESCRIPTION}
        media={
          <SiteImage
            filteredPhoto
            src={mastheadPhoto}
            alt="Peter Kibet speaking at a CCK event"
            fill
            priority
            sizes="(min-width: 1024px) 560px, 100vw"
            className="object-cover"
          />
        }
      />

      <Section id="story" title="How CCK started">
        <div className={firstMeetupPhoto ? "grid items-start gap-10 md:grid-cols-2 lg:gap-16" : ""}>
          <div>
            <p className={`${LEAD} mb-4`}>
              It began with a handful of people in Nairobi swapping notes on what
              they were building with Claude. Word spread, the group filled up,
              and meetups followed in Mombasa and beyond. Today CCK brings together
              builders across WhatsApp, Discord and socials: students, founders,
              marketers and engineers at every level.
            </p>
            <p className={LEAD}>
              We stayed free and volunteer-run on purpose. The point isn&apos;t to
              sell anything. It&apos;s to make sure that if you&apos;re in Kenya and
              curious about AI, there&apos;s a warm, capable room waiting for you.
            </p>
          </div>
          {firstMeetupPhoto && (
            <Print
              src={firstMeetupPhoto}
              alt="A Claude Community Kenya founding meetup"
              caption="First meetup · Jan 2026"
              sheets={2}
              sizes="(min-width: 768px) 520px, 100vw"
            />
          )}
        </div>
      </Section>

      <Section id="values" title="What we stand for">
        <div className="grid gap-8 sm:grid-cols-3 lg:gap-14">
          {VALUES.map((v) => (
            <div key={v.title}>
              <h3 className={`${inner.words} mb-3 text-ink`}>{v.title}</h3>
              <p className={LEAD}>{v.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {activeTeam.length > 0 && (
        <Section id="team" title="Who you will meet">
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 lg:gap-x-6">
            {activeTeam.map((m, i) => (
              <TeamCard key={m.slug ?? `${m.name}-${i}`} member={m} />
            ))}
          </div>
          <p className="mt-8 font-inter text-body text-ink-soft">
            Plus the volunteers who set up chairs, answer questions, and keep
            the rooms warm.
          </p>
        </Section>
      )}

      {lifePhotos.length > 0 && (
        <Section id="community-life" title="In the room">
          <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-4">
            {lifePhotos.map((photo) => (
              <Print
                key={photo.id}
                flat
                src={photo.thumbnailUrl ?? photo.url}
                alt={photo.alt || photo.caption || "Claude Community Kenya gathering"}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                unoptimized={photo.fromR2}
              />
            ))}
          </div>
        </Section>
      )}

      {karuraPhotos.length > 0 && (
        <section id="karura" aria-labelledby="karura-heading" className={`${WRAP} ${inner.section} scroll-mt-20`}>
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.7fr] lg:gap-14">
            <div>
              <p className={`${inner.kicker} mb-3`}>
                Nairobi · <time dateTime="2026-11-15">15 November 2026</time>
              </p>
              <SectionHeading id="karura-heading" title="Touch Grass at Karura" large />
              <p className={LEAD}>
                We took Claude Conversations outside for a walk through Karura Forest,
                following the trail to the waterfall.
              </p>
            </div>
            <RecapGallery href="/about#karura" photos={karuraPhotos} priority={false} />
          </div>
        </section>
      )}

      {timelineEntries.length > 0 && (
        <Section id="timeline" title="How we got here">
          <Timeline entries={timelineEntries} />
        </Section>
      )}

      <Section id="anthropic-connection" title="Independent, and in service of the community">
        <p className={`${LEAD} max-w-[660px]`}>
          CCK is an independent, volunteer-run community, led by Kenya&apos;s Claude Community Ambassador and
          supported through Anthropic&apos;s Claude Community Ambassadors program —
          kept firmly in service of the community, never a sales channel.
        </p>
        <SupporterWall
          className="mt-12"
          supporters={SUPPORTERS}
          caption="Anthropic, via the Claude Community Ambassadors program · and the venues that open their doors to us"
        />
      </Section>

      <section className={`${WRAP} pb-16 pt-6`} aria-label="Join CTA">
        <CtaBand />
      </section>
    </>
  );
}

/** Past events, newest first. The older ones open in place and are always in the page. */
function Timeline({ entries }: { entries: TimelineEntry[] }) {
  const older = entries.slice(TIMELINE_NEWEST);
  return (
    <>
      <TimelineList entries={entries.slice(0, TIMELINE_NEWEST)} />
      {older.length > 0 && (
        <details className="group">
          <summary className={`${BTN_OUTLINE} mt-6 cursor-pointer list-none group-open:mb-6 [&::-webkit-details-marker]:hidden`}>
            <span className="group-open:hidden">Show {older.length} earlier events</span>
            <span className="hidden group-open:inline">Show fewer</span>
            <ChevronDown aria-hidden="true" className="size-5 group-open:rotate-180" />
          </summary>
          <TimelineList entries={older} />
        </details>
      )}
    </>
  );
}

function TimelineList({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="divide-y divide-sand border-y border-sand">
      {entries.map((t) => (
        <li key={t.hash} className="grid gap-x-10 gap-y-1 py-5 sm:grid-cols-[9rem_minmax(0,1fr)]">
          <p className={`${inner.kicker} tabular-nums sm:pt-1`}>
            {t.date}
            {t.city && <span className="block">{t.city}</span>}
          </p>
          <div>
            <h3 className={SUBHEAD}>{t.title}</h3>
            {t.description && <p className="mt-1 max-w-[65ch] font-inter text-body sm:text-small text-ink-soft">{t.description}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function TeamCard({ member }: { member: TeamMemberView }) {
  const initials = member.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div data-slab-group="">
      <Slab form="print" flat className={inner.frame}>
        <div className={`${inner.photo} aspect-square`}>
          <SiteImage
            src={member.avatar}
            alt={member.name}
            fill
            sizes="(max-width: 640px) 45vw, 260px"
            className="object-cover"
            fallback={<span aria-hidden="true" className={inner.initials}>{initials}</span>}
          />
        </div>
      </Slab>
      <h3 className="mt-4 font-inter text-body font-semibold text-ink">{member.name}</h3>
      <div className={META}>{member.role}</div>
      <div className="-ml-3 mt-1 flex flex-wrap items-center text-ink-muted">
        {member.github && (
          <SocialLink href={member.github} label={`${member.name} on GitHub`}>
            <Github className="size-4" />
          </SocialLink>
        )}
        {member.linkedIn && (
          <SocialLink href={member.linkedIn} label={`${member.name} on LinkedIn`}>
            <Linkedin className="size-4" />
          </SocialLink>
        )}
        {member.twitter && (
          <SocialLink href={member.twitter} label={`${member.name} on Twitter`}>
            <Twitter className="size-4" />
          </SocialLink>
        )}
        {member.website && (
          <SocialLink href={member.website} label={`${member.name} website`}>
            <Globe className="size-4" />
          </SocialLink>
        )}
      </div>
    </div>
  );
}

function SocialLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center transition-colors hover:text-clay"
    >
      {children}
      <NewTabNote />
    </a>
  );
}
