import Link from "next/link";
import { ArrowDown } from "lucide-react";
import type { Event } from "@/lib/types";
import type { HomeData, LatestReport } from "@/lib/home/home-data";
import type { PublicPhotos } from "@/lib/hidden-photos";
import { formatDay, recapDate } from "@/lib/dates";
import { isOnNow } from "@/lib/events/event-list";
import { FaqAccordion } from "./FaqAccordion";
import { BTN_GROUP, Button, SiteImage, Slab, SlabMotion, TYPE_LABEL, WRAP, eventDayMonth, splitEventTitle, splitTitleCity } from "./kit";
import { TYPE_LABELS } from "@/lib/showcase/constants";
import { ReportCover } from "./ReportCover";
import { PhotoFlag } from "./PhotoFlag";
import { HomeStories } from "./HomeStories";
import { titleStep } from "./kit/title-step";
import { WaveEdge, WaveLines } from "./Wave";
import { SUPPORTERS } from "./supporters";
import type { StaticPhoto } from "./photos";
import styles from "./Home.module.css";

type Props = HomeData & {
  flagPhotos: readonly string[];
  photos?: PublicPhotos;
  healthLabCover?: StaticPhoto;
};

export function KaribuHome(props: Props) {
  const { latestReport, healthLabCover, photos, faqItems } = props;
  return (
    <div className={styles.home}>
      <SlabMotion />
      <Cover {...props} />
      <div id="stories" className={styles.sections}>
        <Calendar {...props} />
        <HomeStories photos={photos} />
        <Reading {...props} />
        {latestReport && <Report report={latestReport} healthLabCover={healthLabCover} />}
        <section className={WRAP} aria-labelledby="support-title">
          <h2 className={styles.heading} id="support-title">Our venue partners</h2>
          <ul className={styles.partners}>
            {SUPPORTERS.filter(partner => !partner.logo).map(partner => <li key={partner.name}>{partner.name}</li>)}
          </ul>
        </section>
        <section className={styles.join} aria-labelledby="join-title">
          {photos?.masthead.join && <SiteImage filteredPhoto src={photos.masthead.join} alt="" fill sizes="100vw" className="object-cover" />}
          <WaveEdge className="top-[-1px] rotate-180 text-paper" />
          <div className={WRAP}>
            <h2 className={styles.heading} id="join-title">Come as you are.</h2>
            <p>Say hello on WhatsApp. Pick a meetup near you. Bring a question, a project or just your curiosity.</p>
            <Button href="/join">Join the community</Button>
          </div>
          <WaveEdge className="text-paper" />
        </section>
        <section className={`${WRAP} ${styles.split}`} aria-labelledby="questions-title">
          <div>
            <h2 className={styles.heading} id="questions-title">Questions</h2>
            <More href="/faq">All questions</More>
          </div>
          {faqItems.length > 0 && <FaqAccordion items={faqItems} variant="rule" />}
        </section>
      </div>
    </div>
  );
}

/** One ticket for the hero and for the dates below. The stub carries the date. */
function Ticket({ event, label, detail, className = "" }: { event: Event; label?: string; detail?: string; className?: string }) {
  const { day, month } = eventDayMonth(event.date);
  return (
    <Link className={`${styles.ticket} ${className}`} href={`/events/${event.slug}`}>
      <Slab form="ticket" flat>
        <div className={styles.ticketFace}>
          <time dateTime={event.date}>{day}<span>{month}</span></time>
          <div>
            <p className={styles.kicker}>{[isOnNow(event) ? "On now" : label, event.status === "sold-out" && "Sold out", event.city].filter(Boolean).join(" · ")}</p>
            <p>{splitEventTitle(event.title, event.city)}</p>
            {detail && <p>{detail}</p>}
          </div>
        </div>
      </Slab>
    </Link>
  );
}

function Cover({ flagPhotos, numbers, nextEvent, lastEvent }: Props) {
  const ticket = nextEvent ?? lastEvent;
  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={`${WRAP} ${styles.cover}`} data-ticket={!!ticket || undefined} data-counts={!!numbers?.length || undefined}>
        <PhotoFlag
          photos={flagPhotos} label="Claude Community Kenya meetups, workshops and build days"
          cue={<a href="#stories"><ArrowDown aria-hidden="true" size={17} /> Stories</a>}
          footer={<Link href="/photos/remove">Photo removal</Link>}
        >
          <div className={styles.intro}>
            <h1 id="home-title">Learn Claude<br />together.</h1>
            <p>Free, volunteer-run meetups and workshops across Kenya. Beginners welcome.</p>
            <div className={styles.actions}>
              <Button href="/join"><span>Join <span className="hidden sm:inline">the community</span></span></Button>
              <Button variant="onDark" href="/events">See events</Button>
            </div>
          </div>
          <div className={styles.dock}>
            {numbers && numbers.length > 0 && (
              <dl className={styles.numbers}>
                {numbers.map(({ label, value }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value.toLocaleString("en-KE")}</dd>
                  </div>
                ))}
                <WaveLines className="text-scrim-text/10" />
              </dl>
            )}
            {ticket && <Ticket event={ticket} label={nextEvent ? "Next event" : "Last event"} className={styles.heroTicket} />}
          </div>
        </PhotoFlag>
      </div>
      <WaveEdge className="text-paper" />
    </section>
  );
}

function More({ href, children }: { href: string; children: string }) {
  return <Link href={href} className={styles.more}>{children}</Link>;
}

function Reading({ posts, photos, featured }: Props) {
  // Only an event cover that survived the takedown filter can be a photo
  // on Home. The lead article may borrow a general community scene. The
  // others show their own cover or their title set large.
  const scene = photos?.masthead.blog;
  const cleared = new Set(photos ? [
    ...photos.flag,
    ...photos.eventAlbums.flatMap(album => album.photos.map(photo => photo.src)),
  ] : []);
  return (
    <>
      {!!posts?.length && (
        <section className={WRAP} aria-labelledby="blog-title">
          <div className={styles.sectionHead}>
            <h2 className={styles.heading} id="blog-title">From the blog</h2>
            <More href="/blog">All posts</More>
          </div>
          <div className={styles.posts}>
            {posts.map((post, i) => {
              const own = post.coverImage && cleared.has(post.coverImage) ? post.coverImage : undefined;
              const cover = own ?? (i === 0 ? scene : undefined);
              const text = (
                <>
                  <p className={styles.kicker}>{formatDay(post.date)} · {post.readingTime} min read</p>
                  <h3 data-title={titleStep(post.title)}>{post.title}</h3>
                </>
              );
              return (
                <Link key={post.slug} className={styles.post} href={`/blog/${post.slug}`} data-slab-group>
                  {cover ? (
                    <>
                      <Slab form="print" sheets={i === 0 ? 2 : 0}>
                        <div className={styles.coverPhoto}>
                          <SiteImage filteredPhoto src={cover} alt="" fill sizes="(min-width: 900px) 640px, 95vw" className="object-cover" />
                        </div>
                      </Slab>
                      <div className={styles.postText}>{text}</div>
                    </>
                  ) : (
                    <Slab form="print" flat><div className={styles.typeFace}>{text}</div></Slab>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {featured.length > 0 && (
        <section className={`${WRAP} ${styles.split}`} aria-labelledby="work-title">
          <div>
            <h2 className={styles.heading} id="work-title">Built by members</h2>
            <More href="/showcase">See all work</More>
          </div>
          <div>
            {featured.map(post => (
              <Link key={post.slug} href={`/showcase/${post.slug}`} className={styles.work} data-slab-group>
                <Slab form="print" className={styles.workPrint}>
                  <div className={styles.initial}>
                    <SiteImage src={post.coverImageUrl} alt="" fill sizes="112px" className="object-cover"
                      fallback={<span aria-hidden="true">{[...post.title.trim()][0]?.toUpperCase()}</span>} />
                  </div>
                </Slab>
                <div>
                  <p className={styles.kicker}>{[TYPE_LABELS[post.type], post.authorName].filter(Boolean).join(" · ")}</p>
                  <h3 data-title={titleStep(post.title)}>{post.title}</h3>
                </div>
              </Link>
            ))}
            <Button className="mt-5" variant="outline" href="/showcase/submit">Share your work</Button>
          </div>
        </section>
      )}
    </>
  );
}

function Calendar({ nextEvent, seasonLive, season, seasonDates, seasonHeld, lastEvent }: HomeData) {
  const past = seasonLive ? seasonHeld : lastEvent ? [lastEvent] : [];
  const dates = [...(nextEvent ? [nextEvent] : []), ...(seasonLive ? seasonDates : []), ...past];
  return (
    <section className={`${WRAP} ${styles.split}`} aria-labelledby="events-title">
      <div>
        <h2 className={styles.heading} id="events-title">Meet in person</h2>
        <p className="mt-4 text-ink-soft">Try a tool at a workshop, build in a team at an Impact Lab or bring a question to Claude Conversations.</p>
        <More href="/events">All events</More>
      </div>
      <div>
        {!nextEvent && <p className="mb-5 text-body text-ink-soft">{nextEvent === undefined
          ? "We couldn’t load the next date. Check Events for an update."
          : "No event is scheduled right now. The WhatsApp group hears first."}</p>}
        <div className={styles.dates}>
          {dates.map(event => (
            <Ticket key={event.slug} event={event} detail={TYPE_LABEL[event.type]}
              label={event === nextEvent ? "Next event" : event === past[0] ? seasonLive ? "So far" : "Last event" : undefined}
              className={event === nextEvent ? styles.nextTicket : ""} />
          ))}
        </div>
        <More href={`/season/${season.slug}`}>{season.name}</More>
      </div>
    </section>
  );
}

function Report({ report, healthLabCover }: { report: LatestReport; healthLabCover?: StaticPhoto }) {
  const { title, city } = splitTitleCity(report.title);
  const date = recapDate(report.published ? undefined : report.date, report.date);
  return (
    <section aria-labelledby="report-title" className={WRAP}>
      <div className={styles.report} data-slab-group>
        <div>
          <p className={styles.kicker}>{["Latest report", city, date].filter(Boolean).join(" · ")}</p>
          <h2 className={styles.heading} id="report-title">{title}</h2>
          <div className={BTN_GROUP}>
            <Button href={report.href} external={report.external}>Read the report</Button>
            <Button variant="outline" href="/reports">All reports</Button>
          </div>
        </div>
        <Slab form="booklet" className={styles.booklet} cover={
          <>
            <div className={styles.bookletPhoto}>
              <ReportCover fill href={report.href} healthLabCover={healthLabCover}
                fallback={<span className={styles.bookletInitial} aria-hidden="true">{title}</span>} />
            </div>
            <p aria-hidden="true"><b>{title}</b><span className={styles.bookletDate}>{[city, date].filter(Boolean).join(" · ")}</span></p>
          </>
        }>
          <span className={styles.page} aria-hidden="true" />
        </Slab>
      </div>
    </section>
  );
}
