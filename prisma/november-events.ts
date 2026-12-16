import type { Prisma } from "../src/generated/prisma/client"

// Only for add-events.ts. The older sync-events.ts updates existing rows.
// Both dates use the scheduled start in Nairobi. Counts are Luma door check-ins.
export const NOVEMBER_EVENTS = [
  {
    // Luma claude-sznz and cck-event-week-2026-11/final/01-karura-report.md
    slug: "touch-grass-at-karura-2026-11",
    title: "Nairobi | Claude Conversation: Touch Grass at Karura Forest",
    date: new Date("2026-11-15T14:00:00+03:00"),
    time: "2 PM to 5 PM EAT",
    venue: "Karura Forest Gate A, Limuru Road",
    city: "Nairobi",
    type: "CONVERSATIONS",
    status: "COMPLETED",
    lumaUrl: "https://luma.com/claude-sznz",
    attendeeCount: 39,
    description:
      "On this Claude Conversations walk, small groups followed the trails through Karura Forest and talked about how AI was changing their daily lives.",
    fullDescription:
      "Each group took one question on the walk. People talked about how adults can use AI with children and how AI could help people earn a living.",
    highlights: [
      "39 people checked in for the walk.",
      "Walkers asked for more time to talk, hands-on sessions and hackathons.",
    ],
  },
  {
    // Luma claude-ptdd and cck-closeout-2026-12/health-lab/FACTS.md.
    // The exact cohort slug lets linkedCohortForPublicEvent find the published recap.
    slug: "impact-lab-health-nairobi-2026-11",
    title: "Nairobi | Claude Impact Lab: Health",
    date: new Date("2026-11-28T17:00:00+03:00"),
    time: "5 PM Sat 28 Nov to 8 AM Sun 29 Nov EAT",
    venue: "Hackhouse Africa",
    city: "Nairobi",
    type: "HACKATHON",
    status: "COMPLETED",
    lumaUrl: "https://luma.com/claude-ptdd",
    partnerOrg: "Guru Nanak Ramgarhia Sikh Hospital",
    attendeeCount: 109,
    description:
      "Teams spent the night building tools with Claude for Guru Nanak Ramgarhia Sikh Hospital in Nairobi.",
    fullDescription:
      "The challenges included matching patients to the right records, following up on referrals after health camps and finding cover for missed shifts.",
    highlights: [
      "109 people checked in at Hackhouse Africa.",
      "Teams submitted 17 projects across three tracks.",
    ],
  },
] satisfies Prisma.EventCreateManyInput[]
