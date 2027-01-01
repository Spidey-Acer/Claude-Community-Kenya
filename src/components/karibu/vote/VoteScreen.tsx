"use client";

/**
 * VoteScreen: the builders' vote (/vote/<cohort>), for a phone with no account.
 *
 * Signing in is an emailed personal link, whose key arrives after the `#` and
 * is swapped for a cookie, or the email and edit code from the entry form.
 * The server decides who may vote, for what, and until when; this only shows it.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle, ExternalLink, Loader2 } from "lucide-react";
import type { VoteEntry, VoteView } from "@/app/api/impact-lab/vote/route";
import { FormAlert, looksLikeEmail, revealMessage } from "@/components/karibu/auth-form";
import { Button, Field, INPUT, INPUT_INVALID, LINK, NewTabNote, SUBHEAD } from "@/components/karibu/kit";
import { csrfHeaders } from "@/lib/csrf-client";
import { nairobiWhen } from "@/lib/impact-lab/event-format";

const PLACES = ["1st", "2nd", "3rd", "4th", "5th"];
const CARD = "rounded-card border border-sand bg-paper-card p-5 [overflow-wrap:anywhere]";
const TEXT = "font-inter text-body text-ink-soft";
const OFFLINE = "No connection, so that may not have gone through. Please try again.";
/** The longest wait a browser timer can hold. */
const MAX_WAIT_MS = 2_000_000_000;

interface Reply {
  success?: boolean;
  error?: string;
  code?: string;
  data?: VoteView;
}

async function ask(url: string, method = "GET", body?: object): Promise<Reply> {
  const response = await fetch(url, {
    method,
    headers: method === "GET" ? undefined : await csrfHeaders(),
    body: body ? JSON.stringify(body) : undefined,
  });
  // A gateway error page is not JSON; say so in words rather than throwing a parse error.
  return (await response.json().catch(() => ({ error: "That did not work. Try again in a moment." }))) as Reply;
}

export function VoteScreen({ cohort }: { cohort: string }) {
  const url = `/api/impact-lab/vote?cohort=${encodeURIComponent(cohort)}`;
  const [view, setView] = useState<VoteView | null>(null);
  const [picks, setPicks] = useState<(string | null)[]>([]);
  const [changing, setChanging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<"load" | "send" | "share" | "sign" | null>("load");
  const doneRef = useRef<HTMLDivElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const show = useCallback((next: VoteView, resetPicks: boolean) => {
    setView(next);
    setPicks((was) => {
      const known = new Set(next.entries.map((entry) => entry.id));
      const from = resetPicks || !was.some(Boolean) ? next.picks : was;
      return Array.from({ length: next.picksNeeded }, (_, i) => (from[i] && known.has(from[i]) ? from[i] : null));
    });
  }, []);

  const load = useCallback(
    async (resetPicks: boolean) => {
      try {
        const reply = await ask(url);
        if (reply.data) show(reply.data, resetPicks);
        else setMessage(reply.error ?? "That did not load. Try again in a moment.");
      } catch {
        setMessage("No connection. Try again when you are back online.");
      } finally {
        setBusy(null);
      }
    },
    [url, show],
  );

  useEffect(() => {
    const key = new URLSearchParams(window.location.hash.slice(1)).get("key");
    if (!key) {
      void load(true);
      return;
    }
    // Out of the address bar at once, so a screenshot or a shared link does not carry it.
    window.history.replaceState(null, "", window.location.pathname);
    void (async () => {
      try {
        const reply = await ask(url, "PUT", { key });
        if (reply.data) {
          show(reply.data, true);
          setBusy(null);
          return;
        }
        setMessage(reply.error ?? null);
      } catch {
        setMessage("No connection. Open the link in your email again when you are back online.");
      }
      await load(true);
    })();
  }, [url, load, show]);

  // One wait for the next opening or closing, then one question.
  useEffect(() => {
    if (!view || view.phase === "closed") return;
    const wait = Date.parse(view.phase === "before" ? view.openAt : view.closeAt) - Date.parse(view.now);
    const timer = setTimeout(() => void load(false), Math.min(wait + 1000 + Math.random() * 5000, MAX_WAIT_MS));
    return () => clearTimeout(timer);
  }, [view, load]);

  async function send(kind: "send" | "share" | "sign", method: string, body?: object): Promise<boolean> {
    setBusy(kind);
    setMessage(null);
    try {
      const reply = await ask(url, method, body);
      if (reply.data) {
        show(reply.data, kind !== "share");
        return true;
      }
      if (reply.success) {
        await load(true);
        return true;
      }
      setMessage(reply.error ?? "That did not work. Try again in a moment.");
      // What is on screen is out of date: the vote closed, or an entry came off it.
      if (reply.code || kind === "send") await load(false);
    } catch {
      setMessage(OFFLINE);
    } finally {
      setBusy(null);
    }
    requestAnimationFrame(() => revealMessage(alertRef.current, "center"));
    return false;
  }

  function pick(id: string, place: number) {
    setMessage(null);
    setPicks((was) => was.map((held, i) => (i === place ? (held === id ? null : id) : held === id ? null : held)));
  }

  async function vote() {
    if (await send("send", "POST", { action: "ballot", picks })) {
      setChanging(false);
      requestAnimationFrame(() => revealMessage(doneRef.current, "center"));
    }
  }

  const alert = (
    <div ref={alertRef} tabIndex={-1} className="focus:outline-none">
      <FormAlert message={message} />
    </div>
  );

  if (!view) {
    return (
      <div className="space-y-4">
        {busy === "load" ? (
          <p role="status" className={`${TEXT} flex items-center gap-2`}>
            <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
            Opening the vote.
          </p>
        ) : (
          <>
            {alert}
            <Button onClick={() => { setMessage(null); setBusy("load"); void load(true); }}>Try again</Button>
          </>
        )}
      </div>
    );
  }

  const closes = nairobiWhen(view.closeAt, new Date(view.now));
  const { me } = view;

  if (view.phase === "closed") {
    return (
      <section className={`${CARD} space-y-2`}>
        {view.winner ? (
          <>
            <h2 className={SUBHEAD}>The winner is {view.winner.name}</h2>
            <p className={TEXT}>{view.winner.projectName}</p>
          </>
        ) : (
          <>
            <h2 className={SUBHEAD}>Voting is closed</h2>
            <p className={TEXT}>
              {view.sentAt ? "Your vote is counted. " : ""}The organisers are checking the result and will announce it.
            </p>
          </>
        )}
      </section>
    );
  }

  if (!me) {
    return (
      <div className="max-w-[560px] space-y-6">
        {alert}
        <SignIn cohort={cohort} busy={busy === "sign"} onCode={(email, editCode) => send("sign", "PUT", { email, editCode })} />
      </div>
    );
  }

  const signOut = (
    <p className={TEXT}>
      You are voting as <span className="font-semibold text-ink">{me.name}</span>.{" "}
      <button type="button" className={LINK} disabled={busy !== null} onClick={() => void send("sign", "DELETE")}>
        Not you?
      </button>
    </p>
  );

  const entryUrl = `/enter/${cohort}`;

  // Before the vote, the thing to do is the entry, whether or not it is ready.
  if (view.entriesCloseAt) {
    return (
      <div className="space-y-8">
        {alert}
        {signOut}
        <section className={`${CARD} space-y-3`}>
          <h2 className={SUBHEAD}>{me.hasProof ? `${me.projectName} is ready for the vote` : "Show it working"}</h2>
          <p className={TEXT}>
            {me.hasProof
              ? "You can still change it. The more people can see of it working, the easier it is to judge."
              : me.onBallot
                ? `Add a video or a link to ${me.projectName}, so people can see it working.`
                : `${me.projectName} needs at least one video or link before it can be in the vote. A minute filmed on your phone is enough.`}{" "}
            Entries close {nairobiWhen(view.entriesCloseAt, new Date(view.now))}.
          </p>
          <Button href={entryUrl}>{me.hasProof ? "Change my entry" : "Add to my entry"}</Button>
        </section>
        <Sharing view={view} busy={busy !== null} onShare={(share) => void send("share", "POST", { action: "share", share })} />
        <section className={`${CARD} space-y-2`}>
          <h2 className={SUBHEAD}>Then you vote</h2>
          <p className={TEXT}>
            Voting opens here when entries close, and closes {closes}. You pick your top {view.points.length}, never your own.
          </p>
        </section>
      </div>
    );
  }

  if (!me.onBallot) {
    return (
      <div className="space-y-4">
        {alert}
        {signOut}
        <section className={`${CARD} space-y-2`}>
          <h2 className={SUBHEAD}>Your entry is not part of this vote</h2>
          <p className={TEXT}>
            {me.hasProof ? "So you cannot vote either." : "It had no video or link when entries closed, so you cannot vote either."}{" "}
            If that is a mistake, speak to an organiser.
          </p>
        </section>
      </div>
    );
  }

  const nameOf = (id: string | null) => {
    const entry = view.entries.find((e) => e.id === id);
    return entry ? entry.projectName : null;
  };
  const full = picks.length > 0 && picks.every(Boolean);
  const choosing = view.phase === "open" && (!view.sentAt || changing || view.picks.length < view.picksNeeded);
  // Said out loud rather than left to be noticed: their vote no longer counts in full.
  const lostPick = view.sentAt !== null && view.picks.length < view.picksNeeded;

  return (
    <div className="space-y-8">
      {alert}
      {signOut}

      <Sharing view={view} busy={busy !== null} onShare={(share) => void send("share", "POST", { action: "share", share })} />

      {view.phase === "before" && (
        <section className={`${CARD} space-y-2`}>
          <h2 className={SUBHEAD}>Voting opens {nairobiWhen(view.openAt, new Date(view.now))}</h2>
          <p className={TEXT}>Come back to this page then. It closes {closes}.</p>
        </section>
      )}

      {view.phase === "open" && view.sentAt && !choosing && (
        <section className={`${CARD} space-y-3`}>
          <div ref={doneRef} tabIndex={-1} className="flex items-center gap-2 focus:outline-none">
            <CheckCircle aria-hidden="true" className="size-5 shrink-0 text-clay" />
            <h2 className={SUBHEAD}>Your vote is in</h2>
          </div>
          <ol className="space-y-1">
            {view.picks.map((id, i) => (
              <li key={id} className={TEXT}>
                <span className="font-semibold text-ink">{PLACES[i]}</span> {nameOf(id)}
              </li>
            ))}
          </ol>
          <p className={TEXT}>You can change it until voting closes {closes}.</p>
          <Button variant="outline" onClick={() => setChanging(true)}>Change my vote</Button>
        </section>
      )}

      {choosing && view.picksNeeded === 0 && (
        <p className={TEXT}>There is nothing to vote for yet. Check back later.</p>
      )}

      {choosing && view.picksNeeded > 0 && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className={SUBHEAD}>Pick your top {view.picksNeeded}</h2>
            <p className={TEXT}>
              {view.points.slice(0, view.picksNeeded).map((n, i) => `${PLACES[i]} gets ${n}`).join(", ")}. Everyone sees the
              builds in a different order, and yours is left out. Voting closes {closes}. Only the organisers see the totals
              and who has voted.
            </p>
            {lostPick && (
              <p className="font-inter text-body font-semibold text-ink">
                One of your picks is no longer in the vote. Choose another and send your vote again.
              </p>
            )}
          </div>
          <ul className="space-y-4">
            {view.entries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} place={picks.indexOf(entry.id)} places={view.picksNeeded} onPick={pick} />
            ))}
          </ul>
          <div
            data-action-bar=""
            className="fixed inset-x-0 bottom-[calc(var(--spacing-tabs)+env(safe-area-inset-bottom))] z-30 border-t border-sand bg-paper px-5 py-3 lg:sticky lg:bottom-0 lg:px-0"
          >
            <div className="mx-auto flex max-w-[1180px] items-center gap-3">
              <div role="status" className="min-w-0 flex-1 font-inter text-small text-ink-soft">
                {/* Named here because the picks scroll away on a long list. */}
                {picks.map((id, i) => (
                  <p key={PLACES[i]} className="truncate">
                    <span className="font-semibold text-ink">{PLACES[i]}</span> {nameOf(id) ?? "not picked"}
                  </p>
                ))}
              </div>
              {changing && (
                <Button variant="quiet" disabled={busy !== null} onClick={() => { setChanging(false); void load(true); }}>
                  Keep
                </Button>
              )}
              <Button disabled={!full || busy !== null} loading={busy === "send"} onClick={() => void vote()}>
                Send my vote
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function EntryCard({
  entry,
  place,
  places,
  onPick,
}: {
  entry: VoteEntry;
  place: number;
  places: number;
  onPick: (id: string, place: number) => void;
}) {
  return (
    <li className={`${CARD} space-y-3 ${place >= 0 ? "border-clay" : ""}`}>
      <div>
        <h3 className="font-inter text-subtitle font-semibold text-ink">{entry.projectName}</h3>
        <p className={TEXT}>by {entry.name}</p>
      </div>
      {entry.answers ? (
        <details className="group">
          <summary className={`${LINK} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
            <span className="group-open:hidden">Read their answers</span>
            <span className="hidden group-open:inline">Hide their answers</span>
          </summary>
          <dl className="space-y-3">
            {entry.answers.map(({ heading, text }) => (
              <div key={heading}>
                <dt className="font-inter text-small font-semibold text-ink">{heading}</dt>
                <dd className={`${TEXT} whitespace-pre-wrap`}>{text}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : (
        <p className="font-inter text-small text-ink-muted">This builder has not shared their answers.</p>
      )}
      {entry.links.length > 0 && (
        <div className="flex flex-wrap gap-x-6">
          {entry.links.map((link) => (
            <a key={link.label} href={link.url} target="_blank" rel="noopener noreferrer nofollow" className={`${LINK} gap-2`}>
              <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
              {link.label}
              <NewTabNote />
            </a>
          ))}
        </div>
      )}
      <div role="group" aria-label={`Your pick for ${entry.projectName}`} className="flex gap-2">
        {PLACES.slice(0, places).map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={place === i}
            onClick={() => onPick(entry.id, i)}
            className="min-h-11 flex-1 rounded-ctl border border-sand-2 bg-paper font-inter text-body font-semibold text-ink transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2 aria-pressed:border-band-bg aria-pressed:bg-band-bg aria-pressed:text-on-band"
          >
            {label}
          </button>
        ))}
      </div>
    </li>
  );
}

/** Entries were sent for judges' eyes only, so this is asked before anything is shown, and can be undone. */
function Sharing({ view, busy, onShare }: { view: VoteView; busy: boolean; onShare: (share: boolean) => void }) {
  const me = view.me!;
  if (me.shared === null) {
    return (
      <section className="space-y-3 rounded-card border border-clay bg-paper-card p-5 [overflow-wrap:anywhere]">
        <h2 className={SUBHEAD}>Can the other builders read your answers?</h2>
        <p className={TEXT}>
          When you sent {me.projectName}, we said only the judges and organisers would read it. The builders are choosing
          now, so it is your call. Yes shows them your answers and your links. No shows only your name and your build&apos;s
          name.
        </p>
        <div className="flex flex-wrap gap-2 *:flex-auto sm:w-fit">
          <Button disabled={busy} onClick={() => onShare(true)}>Yes, show them</Button>
          <Button variant="outline" disabled={busy} onClick={() => onShare(false)}>No, keep them private</Button>
        </div>
      </section>
    );
  }
  return (
    <p className={TEXT}>
      {me.shared
        ? "The other builders can read your answers and open your links."
        : "The other builders see your name and your build's name only."}{" "}
      <button type="button" className={LINK} disabled={busy} onClick={() => onShare(!me.shared)}>
        {me.shared ? "Make them private" : "Show my answers and links"}
      </button>
    </p>
  );
}

function SignIn({
  cohort,
  busy,
  onCode,
}: {
  cohort: string;
  busy: boolean;
  onCode: (email: string, editCode: string) => Promise<boolean>;
}) {
  const [withCode, setWithCode] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit() {
    setMessage(null);
    if (!looksLikeEmail(email.trim())) {
      setError("Enter the email you used on your entry.");
      return;
    }
    setError(undefined);
    if (withCode) {
      await onCode(email, code);
      return;
    }
    setSending(true);
    try {
      const reply = await ask(`/api/impact-lab/vote/link?cohort=${encodeURIComponent(cohort)}`, "POST", { email });
      if (reply.success) setSentTo(email.trim());
      else setMessage(reply.error ?? "That did not work. Try again in a moment.");
    } catch {
      setMessage(OFFLINE);
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 className={SUBHEAD}>Open your vote</h2>
      <p className={TEXT}>
        {withCode
          ? "Use the email and the edit code you got when you sent your entry."
          : "Type the email you used on your entry and we will send you your own link."}
      </p>
      <Field label="Email" error={error}>
        {(aria) => (
          <input
            {...aria}
            type="email"
            autoComplete="email"
            inputMode="email"
            className={`${INPUT} ${INPUT_INVALID}`}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setSentTo(null);
            }}
          />
        )}
      </Field>
      {withCode && (
        <Field label="Edit code">
          {(aria) => (
            <input
              {...aria}
              autoComplete="off"
              autoCapitalize="characters"
              className={INPUT}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          )}
        </Field>
      )}
      <FormAlert message={message} />
      <p role="status" className="font-inter text-body text-ink [overflow-wrap:anywhere]">
        {sentTo && !withCode
          ? `If ${sentTo} has an entry, your link is on its way. Check your spam folder too, and open it on this phone.`
          : ""}
      </p>
      <Button type="submit" className="w-full" loading={busy || sending} disabled={withCode && code.trim() === ""}>
        {withCode ? "Open my vote" : sentTo ? "Send it again" : "Email me my link"}
      </Button>
      <button
        type="button"
        className={LINK}
        onClick={() => {
          setWithCode(!withCode);
          setMessage(null);
        }}
      >
        {withCode ? "Email me a link instead" : "Use my edit code instead"}
      </button>
    </form>
  );
}
