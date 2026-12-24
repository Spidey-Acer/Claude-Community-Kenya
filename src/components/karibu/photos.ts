import type { PhotoView } from "@/lib/data";
import type { Event } from "@/lib/types";

/**
 * The registry of every static site photo (the files in
 * /public/images/community and /public/images/events). Public pages never use one of these paths
 * directly. They get them through loadPublicPhotos() in
 * src/lib/hidden-photos.ts, which leaves out any photo an admin has hidden
 * at /admin/photos/hidden. A test fails if a protected image path
 * appears anywhere else in src, so a new photo cannot skip that filter.
 */

function communityPhoto(name: string): string {
  return `/images/community/${name}.webp`;
}

// Both crowd tiles use the same file. Neither a second encoding nor a second hide is needed.
const RIBBON_CROWD = "crowd-nairobi";
const HEALTH_LAB_COVER = "flag-i2";

/** Each block of 16 starts a row. Lead with people in the first two
 * columns (phone), then the two columns clear of desktop copy. */
export const FLAG_PHOTOS: readonly string[] = [
  "flag-e5",
  "flag-f4",
  "duo",
  "workshop-room",
  "flag-d4",
  "flag-a31",
  "flag-b9",
  "flag-g4",
  "flag-h115",
  HEALTH_LAB_COVER,
  "flag-c7",
  "flag-a53",
  "flag-b27",
  "flag-c13",
  "flag-d9",
  "flag-f15",
  "flag-g6",
  "audience",
  "mic-question",
  "flag-a113",
  "flag-a71",
  "flag-b53",
  "flag-c54",
  "flag-d17",
  "flag-i8",
  "flag-h65",
  "flag-i26",
  "hero-crowd",
  "flag-a97",
  "flag-b62",
  "flag-d20",
  "flag-f44",
  "laptops",
  "flag-h1",
  "flag-f23",
  "mombasa-1",
  "flag-h171",
  "flag-h12",
  RIBBON_CROWD,
  "presenting",
  "networking",
  "first-meetup",
  "mural-laptops",
  "flag-i27",
  "founder-talk",
  RIBBON_CROWD,
  "group-standing",
  "workshop-space",
].map(communityPhoto);

/** The photo beside each page's masthead title. */
export const MASTHEAD_PHOTOS = {
  about: communityPhoto("founder-talk"),
  blog: communityPhoto("presenting"),
  faq: communityPhoto("mic-question"),
  join: communityPhoto("workshop-room"),
} as const;

/** The founding meetup photo: "How CCK started" on /about. */
export const FIRST_MEETUP_PHOTO = communityPhoto("first-meetup");

/** Public use approved for this cohort only. The removal list still applies per photo. */
export const HEALTH_LAB_COHORT = "impact-lab-health-nairobi-2026-11";

export interface StaticPhoto {
  src: string;
  alt: string;
}

/** Cover first. Hidden photos drop out before the gallery and covers choose their order. */
export const HEALTH_LAB_PHOTOS: readonly StaticPhoto[] = [
  { src: communityPhoto(HEALTH_LAB_COVER), alt: "Health Lab participants working side by side on laptops under red stage lighting" },
  { src: communityPhoto("health-lab-stage"), alt: "Four presenters on stage at the Nairobi Health Lab, one holding an open laptop" },
  { src: communityPhoto("health-lab-hall"), alt: "A view down the rows of tables in the Health Lab hall at night" },
  { src: communityPhoto("health-lab-front-row"), alt: "Two participants smiling at a table in front of the Health Lab stage" },
  { src: communityPhoto("health-lab-setup"), alt: "Open laptops facing the red-lit stage before the session" },
  { src: communityPhoto("health-lab-briefing"), alt: "Participants at laptop tables looking towards the front of the hall" },
  { src: communityPhoto("health-lab-challenges"), alt: "The opening slide lists nine hospital problems across three tracks" },
  { src: communityPhoto("health-lab-aisle"), alt: "A participant in a red shirt walking along the aisle between the teams" },
  { src: communityPhoto("health-lab-session"), alt: "Teams facing the presentation screen from both sides of the centre aisle" },
  { src: communityPhoto("health-lab-workspace"), alt: "Teams gathered around laptops along a wide wooden walkway" },
  { src: communityPhoto("health-lab-speaker"), alt: "A speaker in a red cap addressing the room beside the Health Lab screen" },
  { src: communityPhoto("health-lab-collaboration"), alt: "A participant in red beside teams talking across their laptops in the Health Lab hall" },
  { src: communityPhoto("health-lab-group"), alt: "Participants lined up on stage with several giving a thumbs up" },
  { src: communityPhoto("health-lab-discussion"), alt: "A participant in a black shirt talking to teammates across a laptop" },
  { src: communityPhoto("health-lab-demo"), alt: "A young presenter holding a microphone next to a laptop on stage" },
  { src: communityPhoto("health-lab-closing"), alt: "A group posing for a closing photograph under the Nairobi Health Lab sign" },
];

/** Touch Grass at Karura, 15 November 2026. Only shown in the named About gallery. */
export const KARURA_PHOTOS: readonly StaticPhoto[] = [
  { src: communityPhoto("karura-trail"), alt: "Walkers descending a narrow trail between trees in Karura Forest" },
  { src: communityPhoto("karura-selfie"), alt: "Walkers smiling and making peace signs for a group selfie on the trail" },
  { src: communityPhoto("karura-falls"), alt: "Water cascading over two rock ledges into a pool in Karura Forest" },
  { src: communityPhoto("karura-roots"), alt: "Three walkers resting between the roots of a large tree" },
  { src: communityPhoto("karura-path"), alt: "Four walkers seen from behind on a red earth path through the forest" },
  { src: communityPhoto("karura-bridge"), alt: "A group crossing a wooden footbridge with green railings" },
  { src: communityPhoto("karura-climb"), alt: "A line of walkers climbing a wooded slope beside a green railing" },
  { src: communityPhoto("karura-waterfall"), alt: "A smiling walker in a black T-shirt with the waterfall behind her" },
  { src: communityPhoto("karura-conversation"), alt: "A walker in a white T-shirt holding a microphone beside a smiling walker in blue" },
  { src: communityPhoto("karura-group"), alt: "The walking group gathered beneath hanging roots at the mouth of a cave" },
];

const FABLE_BUILD_DAY = "2026-09-19-fable-build-day";

function eventPhoto(folder: string, file: string): string {
  return "/images/events/" + folder + "/" + file + ".webp";
}

/** Use the staged crops. The first visible pick supplies a missing event cover. */
function album(folder: string, picks: readonly [string, string][]): StaticPhoto[] {
  return picks.map(([file, alt]) => ({ src: eventPhoto(folder, file), alt }));
}

/** Match both the slug and the date so an unrelated event cannot inherit an album. */
export const EVENT_ALBUMS = [
  {
    slug: "kenyas-first-claude-code-meetup",
    date: "2026-01-24",
    photos: album("2026-01-24-first-meetup", [
      ["01", "Rows of chairs and a few people using laptops before the first meetup"],
      ["02", "Attendees seated behind open laptops in the meeting room"],
      ["03", "A flask, cups and a plate of snacks on the refreshments table"],
    ]),
  },
  {
    slug: "nairobi-meetup-2-deep-dive",
    date: "2026-02-20",
    photos: album("2026-02-20-deep-dive", [
      ["01", "Deep Dive attendees sharing a meal in the blue and white meetup room"],
      ["02", "A wall-mounted screen showing a code editor beside a whiteboard"],
      ["03", "Attendees gathering among rows of chairs for the Deep Dive"],
    ]),
  },
  {
    slug: "nairobi-claude-for-everyone-mn0m0sgm",
    date: "2026-03-20",
    photos: album("2026-03-20-claude-for-everyone", [
      ["01", "A presenter beside a Claude Code slide with attendees seated at desks"],
      ["02", "A speaker holding a microphone next to the projection screen"],
      ["03", "The audience watching the presentation from classroom tables"],
      ["04", "An attendee in a football jersey standing between the rows of desks"],
      ["05", "People facing the screen at the front of the classroom"],
      ["06", "The speaker presenting beside a projected slide, with a laptop in the foreground"],
      ["07", "Participants at their laptops with the speaker at the front of the room"],
    ]),
  },
  {
    slug: "impact-lab-ai-mashinani-mt2jpnek",
    date: "2026-07-25",
    photos: album("2026-07-25-ai-mashinani", [
      ["01", "The audience facing the stage from rows of tables at AI Mashinani"],
      ["02", "A presenter beside the DukaSmart slide on stage"],
      ["03", "Three presenters standing in front of the projection screen"],
      ["04", "A view of the stage from behind the audience"],
      ["05", "Drinks and paper cups set out on a wooden table"],
    ]),
  },
  {
    slug: "nairobi-fable-51-build-day-mubldmlo",
    date: "2026-09-19",
    photos: album(FABLE_BUILD_DAY, [
      ["01", "Build Day participants at tables facing the screen in a red-lit hall"],
      ["02", "A group photograph in front of the screen with two participants seated in front"],
      ["03", "Participants cheering with their arms raised in the hall"],
      ["04", "A participant in a white hoodie taking a selfie with the crowd behind him"],
      ["05", "Teams working on laptops along the centre aisle of the hall"],
      ["06", "A line of participants across the stage in front of the red screen"],
      ["07", "Five participants on stage, one wearing a skeleton-print top"],
      ["08", "Six participants posing together on stage"],
      ["09", "Eight participants lined up in front of the screen"],
      ["10", "Three participants taking a selfie beside a roll-up banner"],
      ["11", "Two participants smiling beside a sticker-covered laptop"],
      ["12", "Two participants laughing at a table beside the garden at night"],
      ["17", "Five Build Day participants standing side by side on stage in front of the red screen"],
    ]),
  },
  {
    slug: "claude-for-everyone-mombasa-mvgeiejs",
    date: "2026-10-24",
    photos: album("2026-10-24-mombasa-for-everyone", [
      ["01", "A facilitator taking a group selfie with the Mombasa workshop participants at their tables"],
      ["02", "Attendees looking towards the camera beyond a table with notebooks and a cap"],
      ["03", "Workshop participants posing behind a table with pizza boxes"],
      ["04", "Workshop participants smiling and waving in a group selfie beside the pizza boxes"],
      ["05", "Black notebooks, pens and a cap laid out on a workshop table"],
      ["07", "A smiling facilitator taking a selfie as Mombasa participants give a thumbs up behind him"],
    ]),
  },
];

/** The 31 October Build Day has no public record. Keep it off the 24 October workshop. */
export const MOMBASA_BUILD_DAY_PHOTOS = album("2026-10-31-mombasa-build-day", [
  ["01", "Mombasa Build Day participants using laptops around long tables"],
  ["02", "Participants working by windows with hanging plants"],
  ["03", "The agenda displayed on the screen at the front of the room"],
  ["04", "The Build Day group posing in front of roll-up banners"],
  ["05", "A facilitator giving a thumbs up in a group selfie"],
  ["06", "A wide group photograph beside the pillar in the workshop room"],
]);

/** Hiding one frame removes the entire group. Keep groups disjoint. */
export const SAME_PHOTO_GROUPS: readonly (readonly string[])[] = [
  [
    communityPhoto("health-lab-collaboration"),
    communityPhoto("health-lab-discussion"),
    communityPhoto("health-lab-aisle"),
  ],
  [eventPhoto(FABLE_BUILD_DAY, "02"), eventPhoto(FABLE_BUILD_DAY, "03")],
];

/** A takedown recorded before deduplication still protects the surviving file. */
export const RETIRED_PHOTOS = new Map([
  [communityPhoto("health-lab-teams"), communityPhoto(HEALTH_LAB_COVER)],
  [communityPhoto("mombasa-2"), communityPhoto(RIBBON_CROWD)],
]);

/** Check the decoded path as the site serves it, including redirects for repeated separators. */
export function normalizedImagePath(url: URL): string {
  return decodeURIComponent(url.pathname).replace(/[\\/]+/g, "/");
}

/** Recognise legacy album references, including absolute URLs and query strings. */
export function staticPhotoPath(src: string): string | null {
  try {
    // Treat a leading //images/ as a site path before URL can interpret "images" as a host.
    const value = src.trim().replace(/^[\\/]{2,}(?=images[\\/])/i, "/");
    const path = normalizedImagePath(new URL(value, "https://www.claudekenya.org"));
    const lower = path.toLowerCase();
    return lower.startsWith("/images/community/") || lower.startsWith("/images/events/") ? path : null;
  } catch {
    return null;
  }
}

/** Every static photo a public page can show, each once. */
export const PUBLIC_STATIC_PHOTOS: readonly string[] = [
  ...new Set([
    ...FLAG_PHOTOS,
    ...Object.values(MASTHEAD_PHOTOS),
    FIRST_MEETUP_PHOTO,
    ...HEALTH_LAB_PHOTOS.map((photo) => photo.src),
    ...KARURA_PHOTOS.map((photo) => photo.src),
    ...EVENT_ALBUMS.flatMap((event) => event.photos.map((photo) => photo.src)),
    ...MOMBASA_BUILD_DAY_PHOTOS.map((photo) => photo.src),
  ]),
];

/** Never choose a photo from another event or a shared pool. */
export function eventCover(posterUrl: string | undefined | null): string | null {
  return posterUrl?.trim() || null;
}

/** A database poster never gains permission to read a protected file. */
export function eventImageProps(event: Event) {
  const poster = eventCover(event.posterUrl);
  const photo = poster ? undefined : event.coverPhoto;
  return {
    src: poster ?? photo?.src,
    alt: photo?.alt ?? "Poster for " + event.title + " in " + event.city,
    filteredPhoto: Boolean(photo),
    className: photo ? "object-cover" : "object-contain",
  };
}

/**
 * Photos for the /about "community life" strip: only photos that belong to no
 * event, featured first (stable within each group), at most `max`.
 */
export function communityLifePhotos(photos: PhotoView[], max = 8): PhotoView[] {
  const eventless = photos.filter((photo) => photo.event == null);
  return [
    ...eventless.filter((photo) => photo.featured),
    ...eventless.filter((photo) => !photo.featured),
  ].slice(0, max);
}
