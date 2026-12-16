"use client";

/**
 * KaribuAbout: the About page on the page kit. Origin story, values, who runs
 * the community, the real team, community photos and the past-events timeline.
 * The site shows no member, attendee or city counts, so none appear here.
 */

import { useRef } from "react";
import { SiteImage } from "./kit/SiteImage";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { Github, Linkedin, Twitter, Globe } from "lucide-react";
import type { PhotoView, TeamMemberView } from "@/lib/data";
import { communityLifePhotos, type StaticPhoto } from "@/components/karibu/photos";
import { RecapGallery } from "@/components/karibu/RecapGallery";
import { Reveal } from "@/components/karibu/motion/Reveal";
import { CtaBand } from "@/components/karibu/CtaBand";
import { FramedPhoto } from "@/components/karibu/FramedPhoto";
import { SupporterWall } from "@/components/karibu/SupporterWall";
import { SUPPORTERS } from "@/components/karibu/supporters";
import { LEAD, Masthead, NewTabNote, Section, SectionHeading, WRAP } from "@/components/karibu/kit";
import { SITE_SELF_DESCRIPTION } from "@/lib/constants";

interface TimelineEntry {
  date: string;
  title: string;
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
      <Masthead
        title="We're a free, founder-led community."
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
        <div className={firstMeetupPhoto ? "grid gap-12 md:grid-cols-2" : ""}>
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
            <FramedPhoto
              src={firstMeetupPhoto}
              alt="A Claude Community Kenya founding meetup"
              caption="First meetup · Jan 2026"
            />
          )}
        </div>
      </Section>

      <Section id="values" title="What we stand for">
        <div className="grid gap-4 sm:grid-cols-3">
          {VALUES.map((v) => (
            <div key={v.title} className="rounded-card border border-sand bg-paper-card p-6">
              <h3 className="mb-2 font-display text-subtitle font-medium text-ink">{v.title}</h3>
              <p className="font-inter text-small text-ink-soft">{v.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {activeTeam.length > 0 && (
        <Section id="team" title="Who you will meet">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {activeTeam.map((m, i) => (
              <TeamCard key={m.slug ?? `${m.name}-${i}`} member={m} />
            ))}
          </div>
          <p className="mt-4 font-inter text-caption text-ink-muted">
            Plus the volunteers who set up chairs, answer questions, and keep
            the rooms warm.
          </p>
        </Section>
      )}

      {lifePhotos.length > 0 && (
        <Section id="community-life" title="In the room">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {lifePhotos.map((photo) => (
              <div key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-card bg-paper-alt">
                <SiteImage
                  filteredPhoto
                  src={photo.thumbnailUrl ?? photo.url}
                  alt={photo.alt || photo.caption || "Claude Community Kenya gathering"}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  unoptimized={photo.fromR2}
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </Section>
      )}

      {karuraPhotos.length > 0 && (
        <section id="karura" aria-labelledby="karura-heading" className={`${WRAP} scroll-mt-20 py-10 sm:py-12`}>
          <div className="grid items-start gap-5 lg:grid-cols-[1fr_2fr] lg:gap-12">
            <div>
              <p className="mb-2 font-inter text-caption font-semibold text-clay">
                Nairobi · <time dateTime="2026-11-15">15 November 2026</time>
              </p>
              <SectionHeading id="karura-heading" title="Touch Grass at Karura" />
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

      <section className={`${WRAP} py-10`} aria-labelledby="anthropic-connection-heading">
        <Reveal>
          <div className="rounded-card border border-sand bg-paper-card p-6">
            <SectionHeading id="anthropic-connection-heading" title="Independent, and in service of the community" />
            <p className={`${LEAD} max-w-[660px]`}>
              CCK is an independent, volunteer-run community, led by Kenya&apos;s Claude Community Ambassador and
              supported through Anthropic&apos;s Claude Community Ambassadors program —
              kept firmly in service of the community, never a sales channel.
            </p>
          </div>
        </Reveal>
      </section>

      <section className={`${WRAP} py-10`} aria-label="Supported by">
        <Reveal>
          <SupporterWall
            supporters={SUPPORTERS}
            caption="Anthropic, via the Claude Community Ambassadors program · and the venues that open their doors to us"
          />
        </Reveal>
      </section>

      <section className={`${WRAP} pb-16 pt-6`} aria-label="Join CTA">
        <Reveal>
          <CtaBand />
        </Reveal>
      </section>
    </>
  );
}

/**
 * Community timeline with a scroll-linked clay line-draw. The static sand
 * border is the always-visible track (degrade-safe); the clay overlay draws
 * as the list scrolls through the viewport and is omitted under reduced
 * motion. Each milestone reveals once via the shared degrade-safe Reveal.
 */
function Timeline({ entries }: { entries: TimelineEntry[] }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 55%"],
  });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <ol ref={ref} className="relative border-l border-sand pl-6">
      {!reduce && (
        <motion.span
          aria-hidden="true"
          style={{ scaleY, transformOrigin: "top" }}
          className="pointer-events-none absolute -left-px top-0 h-full w-px bg-clay"
        />
      )}
      {entries.map((t, i) => (
        <li key={t.hash} className="mb-7 last:mb-0">
          <span className="absolute -left-[7px] mt-1.5 h-3.5 w-3.5 rounded-full border-2 border-paper bg-clay" />
          <Reveal index={i}>
            <div className="font-inter text-caption font-semibold text-clay">
              {t.date}
            </div>
            <div className="font-display text-subtitle font-medium text-ink">{t.title}</div>
            {t.description && (
              <p className="mt-1 max-w-2xl font-inter text-small text-ink-soft">
                {t.description}
              </p>
            )}
          </Reveal>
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
    <div>
      <div className="relative mb-3 aspect-square overflow-hidden rounded-card">
        <SiteImage
          src={member.avatar}
          alt={member.name}
          fill
          sizes="(max-width: 640px) 45vw, 260px"
          className="object-cover"
          fallback={
            <span aria-hidden="true" className="grid h-full place-items-center bg-band-bg font-display text-title-sm text-on-band">
              {initials}
            </span>
          }
        />
      </div>
      <div className="font-inter text-small font-semibold text-ink">{member.name}</div>
      <div className="font-inter text-caption text-ink-muted">{member.role}</div>
      <div className="mt-1 flex items-center text-ink-muted">
        {member.github && (
          <SocialLink href={member.github} label={`${member.name} on GitHub`}>
            <Github className="h-3.5 w-3.5" />
          </SocialLink>
        )}
        {member.linkedIn && (
          <SocialLink href={member.linkedIn} label={`${member.name} on LinkedIn`}>
            <Linkedin className="h-3.5 w-3.5" />
          </SocialLink>
        )}
        {member.twitter && (
          <SocialLink href={member.twitter} label={`${member.name} on Twitter`}>
            <Twitter className="h-3.5 w-3.5" />
          </SocialLink>
        )}
        {member.website && (
          <SocialLink href={member.website} label={`${member.name} website`}>
            <Globe className="h-3.5 w-3.5" />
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
      className="inline-flex h-11 w-11 items-center justify-center transition-colors hover:text-clay"
    >
      {children}
      <NewTabNote />
    </a>
  );
}
