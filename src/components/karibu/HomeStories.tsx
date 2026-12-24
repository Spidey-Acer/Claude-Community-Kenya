import Link from "next/link";
import { ArrowUpRight, ArrowRight, PenLine } from "lucide-react";
import { community, entryHref, publicEntries, type Entry, type Story } from "@/data/stories";
import type { PublicPhotos } from "@/lib/hidden-photos";
import { HEALTH_LAB_COHORT, type StaticPhoto } from "./photos";
import { Button, SiteImage, WRAP } from "./kit";
import { WaveEdge, WaveLines } from "./Wave";
import { SaveStory, SavedStories } from "./SavedStories";
import { StoryPhotos } from "./StoryPhotos";
import styles from "./Home.module.css";

// Keep the identity of the event even when individual frames disappear.
function albumFor(story: Story, photos?: PublicPhotos): StaticPhoto[] {
  if (!photos) return [];
  const album = story.album === HEALTH_LAB_COHORT ? photos.healthLab :
    photos.eventAlbums.find(a => a.slug === story.album)?.photos ?? [];
  // A removed cover gives way only to another frame from this album.
  return album.toSorted((a, b) => Number(b.src.endsWith(story.frame)) - Number(a.src.endsWith(story.frame)));
}

function Feature({ story, photos }: { story: Story; photos: StaticPhoto[] }) {
  return (
    <article className={styles.feature}>
      <StoryPhotos photos={photos} context={story.context} />
      <div className="min-w-0">
        <p className={styles.kicker}>{story.name} · {story.role}</p>
        {!photos.length && <p className="text-small text-ink-muted">{story.context}</p>}
        <h3>{story.title}</h3>
        <p className="text-body text-ink-soft">{story.summary}</p>
        <figure>
          <blockquote cite={story.source}>“{story.quote}”</blockquote>
          <figcaption>{story.attribution ?? story.name}</figcaption>
        </figure>
        <div className="flex flex-wrap items-center gap-3">
          <Button href={entryHref(story)} variant="outline">Read the story <ArrowRight size={18} aria-hidden="true" /></Button>
          <SaveStory href={entryHref(story)} title={story.title} />
        </div>
      </div>
    </article>
  );
}

function StoryCard({ story, photo }: { story: Story; photo?: StaticPhoto }) {
  return (
    <article className={styles.story}>
      {photo && <SiteImage filteredPhoto src={photo.src} alt={photo.alt} fill className="object-cover object-[50%_36%]"
        sizes="(min-width: 900px) 540px, 95vw" />}
      <WaveLines className="text-scrim-text/10" />
      <div>
        <p className={styles.kicker}>{story.context}</p>
        <h3><Link href={entryHref(story)}>{story.title} <ArrowUpRight aria-hidden="true" size={23} /></Link></h3>
        <p>{story.name}</p>
        <p>{story.summary}</p>
        <blockquote cite={story.source}>“{story.quote}”</blockquote>
        <small>{story.attribution ?? story.name}</small>
      </div>
      <SaveStory href={entryHref(story)} title={story.title} />
    </article>
  );
}

interface Props {
  photos?: PublicPhotos;
  entries?: readonly Entry[];
}

export function HomeStories({ photos, entries = community }: Props) {
  const published = publicEntries(entries);
  const [lead, ...more] = published.filter(item => item.kind === "story");
  const voices = published.filter(item => item.kind === "voice");
  const profiles = published.filter(item => item.kind === "profile");
  const covers = {
    firstMeetup: photos?.firstMeetup,
    workshop: photos?.masthead.join,
    presentation: photos?.masthead.blog,
  };
  return (
    <>
      {lead && (
        <section className={WRAP} aria-labelledby="stories-title">
          <h2 id="stories-title" className={styles.heading}>Stories from the <em>community</em></h2>
          <SavedStories stories={[lead, ...more].map(story => ({ title: story.title, href: entryHref(story) }))} />
          <Feature story={lead} photos={albumFor(lead, photos)} />
          {more.length > 0 && (
            <div className={styles.grid}>
              {more.map((story) => {
                return <StoryCard key={story.title} story={story} photo={albumFor(story, photos)[0]} />;
              })}
            </div>
          )}
        </section>
      )}
      {voices.length > 0 && (
        <section aria-labelledby="voices-title" className={styles.voices}>
          <WaveEdge className="top-[-1px] rotate-180 text-paper" />
          <div className={WRAP}>
            <h2 className={styles.heading} id="voices-title">In their <em>words</em></h2>
            <p className="mt-2 text-ink-soft">From the people writing our recaps and sharing their projects.</p>
            <div className={styles.cards}>
              {voices.map(voice => (
                <Link key={voice.context} href={entryHref(voice)} className={styles.voice}>
                  <WaveLines className="text-clay/10" />
                  <figure>
                    <blockquote cite={voice.source}>“{voice.quote}”</blockquote>
                    <figcaption>
                      <strong>{voice.name} <ArrowUpRight size={17} aria-hidden="true" /></strong>
                      {voice.role} · {voice.context}
                    </figcaption>
                  </figure>
                </Link>
              ))}
            </div>
          </div>
          <WaveEdge className="text-paper" />
        </section>
      )}
      <section className={WRAP} aria-labelledby="profiles-title">
        <h2 className={styles.heading} id="profiles-title">How I use <em>Claude</em></h2>
        <div className={styles.profiles}>
          {profiles.map(profile => {
            const cover = covers[profile.cover];
            return (
              <Link key={entryHref(profile)} className={styles.profile} href={entryHref(profile)}>
                {cover && (
                  <div className={styles.portrait}>
                    <SiteImage filteredPhoto src={cover} alt="" fill sizes="(min-width: 900px) 360px, 50vw" className="object-cover" />
                    <WaveEdge className="text-paper-card" />
                  </div>
                )}
                <div className="p-5">
                  <p className={styles.kicker}>{profile.context} · {profile.name}</p>
                  <h3><span className="sr-only">How I use Claude: {profile.name}, </span>{profile.topic} <ArrowUpRight size={20} aria-hidden="true" /></h3>
                </div>
              </Link>
            );
          })}
          <div className={styles.invitation}>
            <WaveLines className="text-scrim-text/10" />
            <PenLine size={30} aria-hidden="true" />
            <h3>Tell us how you use Claude</h3>
            <p>What did you start with? What did you change? Share a prompt or a workflow in the Showcase.</p>
            <Button href="/showcase/submit" variant="onBand">Share your work <ArrowRight size={18} aria-hidden="true" /></Button>
          </div>
        </div>
      </section>
    </>
  );
}
