/**
 * Front-end data shapes, written to mirror likely Prisma models.
 * TODO(prisma): replace these with the generated types, for example
 *   import type { Event, Post } from "@prisma/client";
 * and keep the view-only helpers (such as `photo`) as mapped fields.
 */

export type City = "Nairobi" | "Mombasa" | "Kisumu";

export type EventKind = "Meetup" | "Workshop" | "Hackathon" | "Career talk" | "Conversation";

/** A photo slot. `src` stays null until real community photos are uploaded to R2. */
export interface Photo {
  id: string;
  /** TODO(r2): public R2 URL, for example https://media.claudekenya.org/events/... */
  src: string | null;
  alt: string;
  caption?: string;
  credit?: string;
  width: number;
  height: number;
}

export interface Event {
  id: string;
  slug: string;
  title: string;
  city: City;
  kind: EventKind;
  /** ISO date, Africa/Nairobi */
  startsAt: string;
  venue: string;
  summary: string;
  body: string[];
  status: "upcoming" | "past";
  /** TODO(luma): the Luma event id or URL, used for registration */
  lumaUrl: string | null;
  attendees?: number;
  cover: Photo;
  photos: Photo[];
  reportSlug?: string;
}

export interface Author {
  id: string;
  name: string;
  role: string;
}

export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  readingMinutes: number;
  tags: string[];
  author: Author;
  featured?: boolean;
  /** Markdown or rich text from the CMS. Rendered as paragraphs in this demo. */
  body: { type: "p" | "h2" | "quote" | "code" | "list"; text?: string; items?: string[] }[];
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  city: City;
  bio: string;
  photo: Photo;
  links: { label: string; href: string }[];
  /** TODO(prisma): placeholders are flagged so they never ship as real people */
  placeholder?: boolean;
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  owner: string;
  status: "Live" | "In Development";
  description: string;
  stack: string[];
  demoUrl?: string;
  codeUrl?: string;
}

export interface Report {
  id: string;
  slug: string;
  title: string;
  kind: "Impact Lab" | "Conversations";
  date: string;
  summary: string;
  href: string;
  external?: boolean;
}

export type ShowcaseCategory = "Projects" | "Demos" | "Tools" | "Prompts" | "Workflows" | "MCP servers";

export interface ShowcasePost {
  id: string;
  slug: string;
  title: string;
  author: { name: string };
  category: ShowcaseCategory;
  summary: string;
  tags: string[];
  reactions: number;
  comments: number;
  createdAt: string;
}

export interface Guide {
  slug: string;
  number: string;
  title: string;
  summary: string;
  minutes: number;
  sections: { heading: string; body: string[]; code?: string }[];
}

export interface FaqItem {
  id: string;
  category: "General" | "Events" | "Technical";
  question: string;
  answer: string;
}

export interface GalleryAlbum {
  id: string;
  slug: string;
  title: string;
  city: City;
  date: string;
  eventSlug?: string;
  photos: Photo[];
  /** TODO(r2): signed zip download, if the album has one */
  zipUrl?: string | null;
}

export interface ImpactLab {
  slug: string;
  title: string;
  dates: string;
  venue: string;
  stats: { label: string; value: string }[];
  tracks: { name: string; description: string; winner: string }[];
  champion: string;
  eventSlug: string;
}

export interface Season {
  slug: string;
  title: string;
  region: string;
  summary: string;
  calendar: { date: string; city: City; title: string; status: "Completed" | "Upcoming"; eventSlug: string }[];
}
