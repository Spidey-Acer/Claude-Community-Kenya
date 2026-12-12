import type { TeamMember } from "./types";

/**
 * The organisers shown on the home page and /about#team. Static, as in our original redesign.
 * - Peter Kibet: "Founder & Lead Organizer" on https://www.claudekenya.org/about.
 * - Billy Mwangi: "Claude Community Ambassador" (his LinkedIn headline; the Mombasa event page lists
 *   "Hosted by Peter Kibet and Billy Mwangi, Claude Community Ambassadors for Kenya").
 * - Sam Kyalo: "Community and experience lead, Claude Community Kenya" on https://www.fluent.ke/sam.
 *   Photo: https://www.fluent.ke/img/people/sam.jpg (same portrait series as Billy's).
 */
export const team: TeamMember[] = [
  {
    id: "peter-kibet",
    name: "Peter Kibet",
    role: "Founder and lead organiser",
    city: "Nairobi",
    bio: "",
    photo: { id: "peter", src: "/images/peter-kibet.webp", alt: "Portrait of Peter Kibet, founder and lead organiser of Claude Community Kenya", width: 800, height: 800 },
    links: [{ label: "LinkedIn", href: "https://linkedin.com/in/peter-kibet" }],
  },
  {
    id: "billy-mwangi",
    name: "Billy Mwangi",
    role: "Claude Community Ambassador",
    city: "Nairobi",
    bio: "",
    photo: { id: "billy", src: "/images/billy-mwangi.webp", alt: "Portrait of Billy Mwangi, Claude Community Ambassador with Claude Community Kenya", width: 800, height: 800 },
    links: [{ label: "LinkedIn", href: "https://www.linkedin.com/in/billy-mwangi-5b6b5926a" }],
  },
  {
    id: "sam-kyalo",
    name: "Sam Kyalo",
    role: "Community and experience lead",
    city: "Nairobi",
    bio: "",
    photo: { id: "sam", src: "/images/sam-kyalo.webp", alt: "Portrait of Sam Kyalo, community and experience lead at Claude Community Kenya", width: 800, height: 800 },
    links: [],
  },
];
