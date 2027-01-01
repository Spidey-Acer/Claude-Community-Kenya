import { Button, LINK, SUBHEAD } from "@/components/karibu/kit";

/** The heading and answers, in the words the emails to the builders use. */
export const SHARE_TITLE = "Choose who sees it";
export const SHARE_YES = "Yes, show them";
export const SHARE_NO = "No, keep them private";

/**
 * Whether the voters may read this builder's answers. Entries were sent for
 * judges' eyes only, so it is asked before anything is shown, with neither
 * answer chosen for them, and either answer can be changed.
 */
export function ShareChoice({
  shared,
  busy,
  onShare,
}: {
  /** Null until they have answered. */
  shared: boolean | null;
  busy: boolean;
  onShare: (share: boolean) => void;
}) {
  if (shared === null) {
    return (
      <section className="space-y-3 rounded-card border-2 border-clay bg-paper-card p-5 [overflow-wrap:anywhere] sm:p-6">
        <h2 className={SUBHEAD}>{SHARE_TITLE}</h2>
        <p className="font-inter text-body text-ink">
          <strong className="font-semibold">Your answers and links are hidden from the voters.</strong> They see only your
          name and your build&apos;s name until you say yes here. Show them your answers and links too?
        </p>
        <div className="flex flex-wrap gap-2 *:flex-auto sm:w-fit">
          <Button disabled={busy} onClick={() => onShare(true)}>{SHARE_YES}</Button>
          <Button variant="outline" disabled={busy} onClick={() => onShare(false)}>{SHARE_NO}</Button>
        </div>
      </section>
    );
  }
  return (
    <p role="status" className="font-inter text-body text-ink-soft">
      {shared
        ? "The voters can read your answers and open your links."
        : "You said no, so the voters see only your name and your build's name."}{" "}
      <button type="button" className={LINK} disabled={busy} onClick={() => onShare(!shared)}>
        {shared ? "Make them private" : "Show my answers and links"}
      </button>
    </p>
  );
}
