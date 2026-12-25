/**
 * Shared class strings for the judge screens, built on the public site's kit
 * tokens so the brief, the scorecard and the timer look like one product.
 *
 * Two rules are encoded rather than remembered:
 *  - nothing smaller than the kit's 13px caption appears on these screens;
 *  - anything tappable clears 44px.
 */
import { BTN_OUTLINE, BTN_PRIMARY } from "@/components/karibu/kit/tokens"

/** Label above a block. */
export const EYEBROW = "block font-inter text-caption font-semibold text-ink-muted"

/** Body copy, read at arm's length on a phone. */
export const BODY = "font-inter text-body text-ink-soft break-words"

/** The standard surface: one card, one team or one section. */
export const CARD = "rounded-card border border-sand bg-paper-card"

/** Card padding, tighter on a phone. */
export const CARD_PAD = "p-4 sm:p-5"

/** Minimum tap target — 44px, the smallest reliable thumb target. */
export const TAP = "min-h-11"

/** Visible keyboard focus without a permanent ring for mouse users. */
export const FOCUS_RING =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2 focus-visible:ring-offset-paper"

/** A pill chip: filters, tracks, states. Tappable, so it clears 44px. */
export const CHIP = `${TAP} ${FOCUS_RING} shrink-0 rounded-full border px-4 py-2 font-inter text-small font-semibold transition-colors`

/** Chip in its selected state. */
export const CHIP_ON = "border-band-bg bg-band-bg text-on-band"

/** Chip at rest. */
export const CHIP_OFF = "border-sand-2 bg-paper-card text-ink-soft"

/** The primary action: save, start, enter. Full width by default. */
export const PRIMARY_BUTTON = `w-full ${BTN_PRIMARY} disabled:opacity-60`

/** A quiet secondary action beside the primary one. */
export const GHOST_BUTTON = `${BTN_OUTLINE} !min-h-11 !px-4 !text-small`

/**
 * Height of the pitch timer when a team is open, in Tailwind's scale.
 *
 * The scorecard's action bar sits directly on top of the timer, so the two
 * agree on this number: the bar is pinned at `bottom-12` and the timer
 * collapses to `h-12`. Changing one without the other is how they overlap.
 */
export const TIMER_COMPACT_HEIGHT = "h-12"

/**
 * The "ON STAGE" pill. Filled where every other chip is an outline, so it reads
 * as "this one, right now" from across a room.
 */
export const ON_STAGE_PILL =
  "rounded-full bg-band-bg px-2.5 py-0.5 font-inter text-caption font-semibold text-on-band"

/** The ring around the on-stage team's card. */
export const ON_STAGE_GLOW = "ring-2 ring-clay"
