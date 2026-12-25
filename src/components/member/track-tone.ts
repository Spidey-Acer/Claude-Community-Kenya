/**
 * Track colours on the member and judge screens (Karibu tokens). The admin
 * screens keep their own in `lib/impact-lab/track-tone`. The label beside the
 * colour carries the meaning; the dot only helps a judge scan the list.
 */
import type { TrackTone } from "@/lib/impact-lab/track-tone";

const NEUTRAL: TrackTone = {
  pill: "border-sand-2 bg-paper-card text-ink-muted",
  dot: "bg-ink-muted",
  label: "text-ink-muted",
};

const TONES: Record<string, TrackTone> = {
  elimu: { pill: "border-clay bg-paper-alt text-clay", dot: "bg-clay", label: "text-clay" },
  kilimo: { pill: "border-success bg-paper-card text-success", dot: "bg-success", label: "text-success" },
  kazi: { pill: "border-ink-faint bg-paper-card text-ink", dot: "bg-ink", label: "text-ink" },
};

export function trackTone(trackKey: string | null | undefined): TrackTone {
  if (!trackKey) return NEUTRAL;
  return TONES[trackKey.toLowerCase()] ?? NEUTRAL;
}
