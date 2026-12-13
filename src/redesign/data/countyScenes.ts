/**
 * County scenes with Claude, the mascot, on the home page. Each photo is reuse-licensed (credits below are shown on the page);
 * Clawd (clawdicons, MIT) and the props are composited by scripts/clawd-scenes.py. Full source list and
 * licences: notes/county-maps.md. TODO(r2): move these to the R2 media bucket.
 */
export type SceneCredit = { title: string; author: string; licence: string; licenceUrl: string; source: string };
export type CountyScene = {
  key: "kisumu" | "nairobi" | "mombasa";
  code: "KSM" | "NBO" | "MBA";
  county: string;
  line: string;
  doing: string;
  src: string;
  width: number;
  height: number;
  alt: string;
  focus: string;
  // credit: SceneCredit;
};

export const countyScenes: CountyScene[] = [
  {
    key: "kisumu",
    code: "KSM",
    county: "Kisumu County",
    line: "Builders met at Zone01 Kisumu for a Claude for Developers mini-hackathon in May 2026.",
    doing: "Claude is out fishing on Lake Victoria",
    src: "/scenes/kisumu-lake-clawd.webp",
    width: 1500,
    height: 876,
    alt: "A wooden fishing boat on Lake Victoria at sunset, with three fishermen and Claude, the mascot, holding a fishing rod, all in silhouette",
    focus: "50% 50%",

  },
  {
    key: "nairobi",
    code: "NBO",
    county: "Nairobi County",
    line: "Kenya's first Claude Code meetup happened here in January 2026. Meetups, workshops and build days followed.",
    doing: "Claude is on top of KICC with binoculars",
    src: "/scenes/nairobi-kicc-clawd.webp",
    width: 1200,
    height: 1500,
    alt: "The top of the KICC tower in Nairobi under a clear sky, with visitors at the rooftop rail and Claude, the mascot, standing among them looking through binoculars",
    focus: "50% 24%",
  },
  {
    key: "mombasa",
    code: "MBA",
    county: "Mombasa County",
    line: "A full hall at the Technical University of Mombasa in February, then Claude for Everyone in October.",
    doing: "Nyali Beach at high tide",
    src: "/scenes/mombasa-nyali.webp",
    width: 1600,
    height: 833,
    alt: "Nyali Beach in Mombasa at high tide, with white sand, turquoise water and fishing boats",
    focus: "50% 50%",
  },
];
