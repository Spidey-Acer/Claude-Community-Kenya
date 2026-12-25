export interface MerchEvent {
  event: string;
  city: string;
  date: string;
  winners: readonly {
    team: string;
    track: string;
    champion?: boolean;
    /** Use TBC until the organisers confirm the prize. */
    prize: string;
  }[];
}

// Publish team names only. A tee in the gallery is not a prize announcement.
export const merchEvents: readonly MerchEvent[] = [
  {
    event: "Claude Impact Lab: Health",
    city: "Nairobi",
    date: "28 to 29 November 2026",
    winners: [
      {
        team: "Nanak One",
        champion: true,
        track: "Records",
        prize: "One month of Claude Max for each team member",
      },
      { team: "Nimmi", track: "Front desk and outreach", prize: "TBC" },
      { team: "Oravi", track: "Clinical and staffing", prize: "TBC" },
    ],
  },
];

interface TeeDesign {
  code: "B" | "C";
  name: string;
  editions: readonly {
    city: "Mombasa" | "Nairobi";
    image: string;
    alt: string;
  }[];
  sheet: { image: string; alt: string };
}

export const impactLabTees: readonly TeeDesign[] = [
  {
    code: "B",
    name: "Exploded build",
    editions: [
      {
        city: "Mombasa",
        image: "/merch/b-mombasa.webp",
        alt: "Black Mombasa tee with a small city wordmark on the chest and an exploded stack of ivory and terracotta blocks on the back.",
      },
      {
        city: "Nairobi",
        image: "/merch/b-nairobi.webp",
        alt: "Black Nairobi tee with the city name on the chest and an assembly diagram of stacked blocks under Nairobi on the back.",
      },
    ],
    sheet: {
      image: "/merch/b-front.webp",
      alt: "Exploded build print sheet showing both chest wordmarks and the enlarged block diagrams for Mombasa and Nairobi.",
    },
  },
  {
    code: "C",
    name: "1-bit",
    editions: [
      {
        city: "Mombasa",
        image: "/merch/c-mombasa.webp",
        alt: "Black Mombasa tee with a chest wordmark and a pixelated sunset, palm tree and sailing boat on the back.",
      },
      {
        city: "Nairobi",
        image: "/merch/c-nairobi.webp",
        alt: "Black Nairobi tee with a chest wordmark and a terracotta moon behind the pixelated city skyline on the back.",
      },
    ],
    sheet: {
      image: "/merch/c-front.webp",
      alt: "1-bit print sheet showing the city wordmarks and enlarged illustrations of the Mombasa coast and Nairobi skyline.",
    },
  },
];
