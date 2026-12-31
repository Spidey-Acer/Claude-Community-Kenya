/**
 * The one-line sentence an organiser reads before confirming a publish: what
 * a team will be told about its placing. Lives in lib (not the preview-email
 * route file) so it can be unit tested; a Next route module may export only
 * its HTTP handlers.
 */
import { resultsOrdinal } from "@/lib/email"
import { placementTitle, soloPlaceWords, type Placement } from "./result-card"

/**
 * The one-line sentence an organiser reads before confirming a publish or a
 * correction — "ElimuTayari will be told: Runner-up, 3rd overall." This is
 * the fix for Impact Lab 02 (3 September 2026): three teams were ticked, the
 * panel's actual per-track calls, and published as an overall 1-2-3 naming a
 * team that had won nothing — caught two days later by reading the PDF. A
 * plain sentence, read before the click, is meant to be the thing that makes
 * an operator stop.
 *
 * Built from the same `Placement` the email itself renders from
 * (`placementFor`/`placementTitle`), so this sentence and the email an
 * organiser is being warned about can never disagree with each other.
 */
export function announcementHeadline(
  placement: Placement | null,
  mode: "podium" | "tracks" | "champion",
  /** A solo event: the announced place, or null for everybody else. */
  solo?: { place: number | null }
): string {
  if (solo) return solo.place ? `${soloPlaceWords(solo.place)}.` : "Results are in, with no place stated."
  if (!placement) return "Not part of the published result."
  if (placement.kind === "participant") return "Took part — not scored in the finals."
  const title = placementTitle(placement)
  // Champion mode (founder ruling, 2026-12-04): only the champion and one
  // winner per track carry a placing. `placementFor` has already stripped the
  // position and overall rank from everyone else, so no ordinal can appear.
  if (mode === "champion") {
    if (placement.announced) return "Champion."
    return placement.position === 1
      ? `Winner of the ${placement.track} track.`
      : "Built at the event, with no placing stated."
  }
  // No overall podium exists in "tracks" mode, so it phrases by track
  // position, never "Nth overall", and cannot imply a podium that was never
  // announced.
  const trackPosition = placement.position ?? 0
  if (mode === "tracks") {
    return title === "Built"
      ? `Finished ${resultsOrdinal(trackPosition)} of ${placement.of} in the ${placement.track} track.`
      : `${title} of the ${placement.track} track.`
  }
  return placement.announced
    ? `${title} — ${resultsOrdinal(placement.overallRank ?? 0)} overall.`
    : `Finished ${resultsOrdinal(trackPosition)} of ${placement.of} in the ${placement.track} track (by score).`
}
