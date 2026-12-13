"use client";

import type { MatchProfileTrack } from "./MatchProfileForm";

/**
 * Shared track-choice control for `TrackPicker` and `MatchProfileForm`. A
 * track is a required choice once an event declares any — there is no "Any
 * track" option — so this always renders one card per declared track, never
 * a fallback option. Real `<input type="radio">` elements (visually hidden)
 * back each card, so the group works with keyboard and screen readers the
 * same as a native radio set; only the label styling is custom.
 */
export function TrackRadioGroup({
  tracks,
  value,
  onChange,
  name,
  disabled,
}: {
  tracks: MatchProfileTrack[];
  /** The selected track's key, or "" when nothing has been chosen yet. */
  value: string;
  onChange: (key: string) => void;
  /** Groups the underlying radio inputs — must be unique per rendered instance. */
  name: string;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <legend className="sr-only">Choose your track</legend>
      {tracks.map((track) => {
        const selected = value === track.key;
        return (
          <label
            key={track.key}
            className={`flex min-h-11 cursor-pointer flex-row items-center gap-2.5 rounded-[14px] bg-surface px-3 py-2.5 transition-colors focus-within:ring-2 focus-within:ring-[var(--select)] focus-within:ring-offset-2 focus-within:ring-offset-[var(--bg)] ${
              selected
                ? "shadow-[0_0_0_1px_var(--select)]"
                : "shadow-[var(--shadow-control)] hover:bg-subtle"
            } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <input
              type="radio"
              name={name}
              value={track.key}
              checked={selected}
              onChange={() => onChange(track.key)}
              className="sr-only"
            />
            <span
              aria-hidden
              className={`grid size-4 shrink-0 place-items-center rounded-full ${selected ? "bg-[var(--select)]" : "bg-surface shadow-[var(--shadow-control)]"}`}
            >
              {selected && <span className="size-1.5 rounded-full bg-white" />}
            </span>
            <span className="min-w-0">
              <span className={`block text-sm leading-5 text-fg ${selected ? "font-medium" : ""}`}>{track.label}</span>
              {/* The English gloss is the more useful second line for a reader
                  who doesn't speak Kiswahili, so it wins over the description
                  when both exist. Tracks with no gloss keep the description. */}
              {track.englishName ? (
                <span className="mt-0.5 block text-[13px] leading-[18px] text-fg-muted">
                  {track.englishName}
                </span>
              ) : (
                track.description && (
                  <span className="mt-0.5 block text-[13px] leading-[18px] text-fg-muted">
                    {track.description}
                  </span>
                )
              )}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
