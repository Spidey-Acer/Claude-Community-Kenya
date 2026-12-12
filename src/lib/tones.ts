/** UI redesign card tones. One palette for every card on the public site; see .cck-card in globals.css. */
export type Tone = "paper" | "oat" | "lavender" | "sage" | "blush" | "clay" | "ink";

const CYCLE: Tone[] = ["oat", "lavender", "sage", "blush"];

/** Cycle the four light tones across a grid so neighbours differ. */
export const toneCycle = (i: number): Tone => CYCLE[((i % CYCLE.length) + CYCLE.length) % CYCLE.length];

/** Each city keeps one tone everywhere (events, fixtures, city pages). */
export const cityTone = (city: string): Tone => (city === "Nairobi" ? "oat" : city === "Mombasa" ? "sage" : city === "Kisumu" ? "lavender" : "blush");

/** Stable tone for any label (category, kind, tag), so the same label always gets the same colour. */
export function toneFor(key: string): Tone {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return CYCLE[h % CYCLE.length];
}

export const toneClass = (t: Tone) => `tone-${t}`;
