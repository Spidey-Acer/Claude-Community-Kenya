import { SITE_SELF_DESCRIPTION } from "@/lib/constants";

export interface FAQ {
  id: string;
  category: "general" | "events" | "technical";
  question: string;
  answer: string;
}

export const faqs: FAQ[] = [
  // General
  {
    id: "gen-1",
    category: "general",
    question: "What is Claude Community Kenya?",
    answer:
      `${SITE_SELF_DESCRIPTION} We organize meetups, workshops and career talks.`,
  },
  {
    id: "gen-2",
    category: "general",
    question: "Who can join the community?",
    answer:
      "Anyone. Developers, students, designers, founders and people who are curious about AI are all welcome. You do not need any experience.",
  },
  {
    id: "gen-3",
    category: "general",
    question: "Is it free to join?",
    answer:
      "Yes. Discord, meetups and our resources are all free.",
  },
  {
    id: "gen-4",
    category: "general",
    question: "What cities do you operate in?",
    answer:
      "Nairobi, Mombasa and Kisumu, with plans for more Kenyan cities. Our Discord server is open to anyone, anywhere.",
  },
  {
    id: "gen-5",
    category: "general",
    question: "How is this related to Anthropic?",
    answer:
      "Claude Community Kenya is an independent, volunteer-run community and part of Anthropic's Claude Community Ambassador program. Anthropic supports our events through that program. We are not part of Anthropic PBC and do not speak for it. The community, its content and its opinions are our own.",
  },
  {
    id: "gen-6",
    category: "general",
    question: "How do I get started?",
    answer:
      "Join our Discord server. That is where we talk every day, help each other and post announcements. From there you can RSVP for events. The Join page has all the links.",
  },
  // Events
  {
    id: "evt-7",
    category: "events",
    question: "How often do you host events?",
    answer:
      "At least one event a month across our cities: meetups, workshops, career talks at universities and hackathons.",
  },
  {
    id: "evt-8",
    category: "events",
    question: "How do I register for events?",
    answer:
      "We use Luma. Each event on the Events page has a registration link. Most events are free, but space can be limited.",
  },
  {
    id: "evt-9",
    category: "events",
    question: "Can I attend events remotely?",
    answer:
      "Not yet. Events are in person only. We share recaps and slides on the blog and Discord after each event.",
  },
  {
    id: "evt-10",
    category: "events",
    question: "Can I host or speak at an event?",
    answer:
      "Yes. We are always looking for speakers, workshop leaders and co-organizers. Message us on Discord or email us.",
  },
  // Technical
  {
    id: "tech-11",
    category: "technical",
    question: "What is Claude?",
    answer:
      "Claude is an AI assistant made by Anthropic. It helps with coding, analysis, writing and maths. You can use it through claude.ai, the API or Claude Code.",
  },
  {
    id: "tech-12",
    category: "technical",
    question: "What is Claude Code?",
    answer:
      "A command-line tool from Anthropic for building software with Claude in your terminal. It reads your codebase and helps you add features, fix bugs and refactor, from plain-language instructions.",
  },
  {
    id: "tech-13",
    category: "technical",
    question: "Does Claude Code cost money?",
    answer:
      "Claude Code needs a paid Claude plan, such as Pro ($20 a month) or Team.",
  },
];

export function getFaqsByCategory(category: FAQ["category"]): FAQ[] {
  return faqs.filter((f) => f.category === category);
}
