import type { Photo } from "./types";
import { communityPhoto } from "@/components/karibu/photos";

/**
 * Real community photos from the fork's static photo registry (components/karibu/photos.ts).
 * Pages read them through loadMedia() in lib/visible-media.ts, so a photo an admin hides stays hidden.
 */
const p = (id: string, file: string, alt: string, caption: string, width: number, height: number): Photo => ({ id, src: communityPhoto(file.replace(/\.webp$/, "")), alt, caption, width, height });

export const media = {
  heroCrowd: p("hero-crowd", "hero-crowd.webp", "Students fill the hall at the Mombasa AI and Career Talk", "Mombasa AI and Career Talk", 1600, 1066),
  crowdNairobi: p("crowd-nairobi", "crowd-nairobi.webp", "A full crowd at a Claude Community Kenya event in Nairobi", "Nairobi", 1400, 933),
  laptops: p("laptops", "laptops.webp", "Members building on their laptops at a CCK meetup", "Building together", 1300, 975),
  presenting: p("presenting", "presenting.webp", "A member presenting at a CCK event", "Show and tell", 960, 1280),
  audience: p("audience", "audience.webp", "An engaged audience at a CCK meetup", "Meetup audience", 1200, 800),
  workshopRoom: p("workshop-room", "workshop-room.webp", "A full room at a CCK workshop", "Workshop", 1200, 675),
  micQuestion: p("mic-question", "mic-question.webp", "A member asks a question into the microphone at a CCK event", "Questions from the floor", 1200, 800),
  founderTalk: p("founder-talk", "founder-talk.webp", "Peter Kibet speaking at a CCK event", "Peter Kibet on stage", 1200, 800),
  firstMeetup: p("first-meetup", "first-meetup.webp", "The founding Claude Community Kenya meetup in January 2026", "First meetup, January 2026", 1400, 638),
};

const PEXELS = "Pexels License (free to use, no attribution required; https://www.pexels.com/license/)";

/**
 * KE hero media (round 4). Downloaded 30 November 2026 from Pexels (the Mombasa photo from Wikimedia Commons), compressed on the box.
 * The video is a muted 1080p loop (H.264 MP4 and VP9 WebM, 30 fps, about 8.9 s) with a poster frame.
 */
export const heroVideo = {
  mp4: "/media/hero/nairobi-sunset.mp4",
  webm: "/media/hero/nairobi-sunset.webm",
  poster: "/media/hero/nairobi-sunset-poster.webp",
  alt: "Aerial view of the Nairobi skyline at sunset",
  credit: "Ken Mwaura",
  source: "https://www.pexels.com/video/29069413/ (Sunset Over Nairobi Cityscape, Aerial View)",
  licence: PEXELS,
} as const;

/** The real community photos the gallery wall shows, as in our original redesign. */
export const realPhotos: Photo[] = Object.values(media);
