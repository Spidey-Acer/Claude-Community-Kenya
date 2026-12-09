/** City chapters linked from the KE hero codes (round 7). Copy is plain English; facts come from events.ts and countyScenes.ts. */
import type { City } from "./types";
import { site } from "./site";

export type CityChapter = { slug: "nairobi" | "kisumu" | "mombasa"; city: City; code: "NBO" | "KSM" | "MBA"; scene: "nairobi" | "kisumu" | "mombasa"; lead: string; luma?: string };

export const cityChapters: CityChapter[] = [
  { slug: "nairobi", city: "Nairobi", code: "NBO", scene: "nairobi", lead: "Where it started. Meetups, workshops, Impact Labs and overnight build days across the city, all free.", luma: site.links.lumaNairobi },
  { slug: "kisumu", city: "Kisumu", code: "KSM", scene: "kisumu", lead: "Builders by the lake. Hackathons and sessions with partners such as Zone01 Kisumu, all free." },
  { slug: "mombasa", city: "Mombasa", code: "MBA", scene: "mombasa", lead: "Claude on the coast. Talks and hands-on sessions for beginners and builders alike, all free.", luma: site.links.lumaMombasa },
];

export const cityHref = (code: CityChapter["code"]) => `/cities/${cityChapters.find((c) => c.code === code)!.slug}`;
