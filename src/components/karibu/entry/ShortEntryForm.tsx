"use client";

/**
 * ShortEntryForm: one builder's typed entry (/enter/<cohort>), saved to
 * /api/impact-lab/entry.
 *
 * Built for a phone on bad venue internet. Every keystroke is kept on the
 * phone, so a dead connection, a reload or a flat battery loses nothing, and
 * signing in is a request of its own before the save (see the route for why).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle } from "lucide-react";
import { FormAlert, focusFirstInvalid, looksLikeEmail, revealMessage } from "@/components/karibu/auth-form";
import { Button, Field, INPUT, INPUT_INVALID, SUBHEAD } from "@/components/karibu/kit";
import { csrfHeaders } from "@/lib/csrf-client";
import { nextChange, phaseAt, serverNow, type EntryClock } from "./entry-clock";
import { ANSWER_KEYS, draftForAccount, draftOverSaved } from "@/lib/impact-lab/entry-draft";
import { linkWarning } from "@/lib/impact-lab/link-warning";
import { SHARE_NO, SHARE_TITLE, SHARE_YES, ShareChoice } from "@/components/karibu/vote/ShareChoice";
import { nairobiTime, nairobiWhen, type EntryProof, type EntryQuestion } from "@/lib/impact-lab/event-format";

/** The same, once the builders choose the winner among themselves. */
export const VOTED_ENTRY_PRIVACY =
  "The builders choose the winner. Your name and your build's name are in the vote. The other builders read your answers and open your links only if you say yes. Share only what you are comfortable with.";

/** Said beside the form and right above the button, in the same words. */
export const SHORT_ENTRY_PRIVACY =
  "Only the judges and organisers can read your answers. If you reach the stage, your name and your build's name go on the big screen. Share only what you are comfortable with.";

const CONTROL = `${INPUT} ${INPUT_INVALID}`;

type Values = Record<string, string>;

interface Mine {
  name: string;
  email: string;
  editCode: string;
  /** Whether the other builders may read the saved entry. Null until they have answered. */
  shared?: boolean | null;
  entry: (Record<EntryQuestion["key"], string> & Partial<Record<EntryProof["key"], string | null>> & { projectName: string; updatedAt: string }) | null;
}

interface Reply {
  success?: boolean;
  error?: string;
  code?: string;
  fields?: Record<string, string>;
  state?: "not_open" | "open" | "closed";
  /** The server's time as it answered. */
  now?: string;
  openAt?: string | null;
  closeAt?: string | null;
  /** Set once results are published. */
  winner?: { name: string; projectName: string } | null;
  /** The person is known from their signed-in account, not from this phone's cookie. */
  account?: boolean;
  /** The confirmed account on this phone, whether or not the entry comes from it. */
  signedInAs?: string;
  /** This phone's cookie no longer holds the entry. */
  openedElsewhere?: boolean;
  mine?: Mine | null;
  /** The answer just saved about who may read the entry. */
  shared?: boolean;
}

/** A full room must not ask again in the same second. */
const SPREAD_MS = 20_000;
/** The longest wait a browser timer can hold. */
const MAX_WAIT_MS = 2_000_000_000;

const OFFLINE = "No connection. Your answers are safe on this phone. Try again when you are back online.";
// Stays until they press again: a page that has reconnected has still not sent anything.
const NOT_SENT = "No connection, so that may not have gone through. Your answers are safe on this phone. Please try again.";

/** localStorage can throw (private mode, storage full): losing the draft copy must not lose the form. */
function store(key: string, values: Values | null) {
  try {
    if (values) window.localStorage.setItem(key, JSON.stringify(values));
    else window.localStorage.removeItem(key);
  } catch {}
}

function restore(key: string): Values {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "{}");
    if (typeof parsed !== "object" || parsed === null) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((pair): pair is [string, string] => typeof pair[1] === "string"),
    );
  } catch {
    return {};
  }
}

function entryValues(mine: Mine): Values {
  if (!mine.entry) return {};
  return Object.fromEntries(
    Object.entries(mine.entry).flatMap(([key, value]) => (key === "updatedAt" ? [] : [[key, value ?? ""]])),
  );
}

/** At the closing minute the whole room saves at once; without this people reload and wait again. */
function SavingLine({ shown }: { shown: boolean }) {
  return (
    <p role="status" className="font-inter text-small text-ink-soft">
      {shown ? "Saving. This can take half a minute when everyone sends at once, so keep this page open." : ""}
    </p>
  );
}

/** What was typed and never sent. It is only shown and copied: nothing here sends. */
function Unsent({ answers }: { answers: { key: string; label: string; text: string }[] }) {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(answers.map(({ label, text }) => `${label}\n${text}`).join("\n\n"));
      setCopied("Copied.");
    } catch {
      setCopied("This phone would not copy it. Press and hold the text to copy it.");
    }
  }
  return (
    <section className="space-y-3 rounded-card border border-clay bg-paper-card p-5 [overflow-wrap:anywhere] sm:p-6">
      <h2 className={SUBHEAD}>Not sent: this stayed on your phone</h2>
      <p className="font-inter text-body text-ink-soft">The judges cannot see this. Speak to an organiser.</p>
      {answers.map(({ key, label, text }) => (
        <div key={key}>
          <p className="font-inter text-small text-ink-soft">{label}</p>
          <p className="whitespace-pre-wrap font-inter text-body text-ink">{text}</p>
        </div>
      ))}
      <Button variant="quiet" onClick={() => void copy()}>
        Copy what was not sent
      </Button>
      <p role="status" className="font-inter text-small text-ink">{copied}</p>
    </section>
  );
}

export function ShortEntryForm({
  cohort,
  questions,
  proofs,
  voted = false,
  voteOver = false,
}: {
  cohort: string;
  questions: readonly EntryQuestion[];
  proofs: readonly EntryProof[];
  /** The builders vote on the entries, so an entry needs proof and its builder a say in who reads it. */
  voted?: boolean;
  /** Once it is, nobody can be shown an entry any more, so there is nothing left to choose. */
  voteOver?: boolean;
}) {
  const url = `/api/impact-lab/entry?cohort=${encodeURIComponent(cohort)}`;
  const draftKey = `cck.entry.${cohort}`;

  const [ready, setReady] = useState(false);
  const [withCode, setWithCode] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [clock, setClock] = useState<EntryClock | null>(null);
  const [, setTick] = useState(0);
  const [mine, setMine] = useState<Mine | null>(null);
  const [account, setAccount] = useState(false);
  const [winner, setWinner] = useState<Reply["winner"]>(null);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [reopened, setReopened] = useState(false);
  const [shown, setShown] = useState<"draft" | "saved" | null>(null);
  const [elsewhere, setElsewhere] = useState(false);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [reopening, setReopening] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const savedRef = useRef<HTMLHeadingElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  /** What is in the fields now, for a save that answers after more typing. */
  const latest = useRef<Values>({});
  const [changedSince, setChangedSince] = useState(false);
  /** Who may read a first entry, sent along with it. A saved entry's answer is kept on the server. */
  const [share, setShare] = useState<boolean | null>(null);
  const closedRef = useRef<HTMLParagraphElement>(null);
  const reopeningRef = useRef(false);
  const lastPhase = useRef<EntryClock["state"] | null>(null);
  /** Counts saves and sign-outs, so an answer asked for before one cannot undo it. */
  const changes = useRef(0);
  /** What was last kept on the phone, for a phone whose storage refuses it. */
  const held = useRef<Values>({});
  /** The fields typed on this page before the server had answered. In memory only: a reload forgets them. */
  const blind = useRef(new Set<string>());
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // After the next paint, when the message (and maybe another screen) is there.
  const revealAlert = () => requestAnimationFrame(() => revealMessage(alertRef.current, "center"));

  const keep = useCallback(
    (next: Values | null) => {
      held.current = next ?? {};
      store(draftKey, next);
    },
    [draftKey],
  );
  const kept = useCallback((): Values => {
    const stored = restore(draftKey);
    return Object.keys(stored).length > 0 ? stored : held.current;
  }, [draftKey]);

  /** False when the server could not be asked. */
  const load = useCallback(async (): Promise<boolean> => {
    const asked = changes.current;
    try {
      const reply = (await (await fetch(url)).json()) as Reply;
      if (!reply.success) throw new Error("no answer");
      if (asked !== changes.current) return true;
      setMessage((was) => (was === OFFLINE ? null : was));
      // Read after the answer, so what was typed while waiting is in it.
      const draft = kept();
      setClock({
        state: reply.state ?? "open",
        openAt: reply.openAt ?? null,
        closeAt: reply.closeAt ?? null,
        serverAt: reply.now ? Date.parse(reply.now) : Date.now(),
        heardAt: performance.now(),
      });
      setMine(reply.mine ?? null);
      setAccount(Boolean(reply.account));
      setElsewhere(Boolean(reply.openedElsewhere));
      setSignedInAs(reply.signedInAs ?? null);
      setWinner(reply.winner ?? null);
      // Typed on this page before anyone knew who was signed in, with no email to
      // say whose: it goes to the account in this first answer, and to no later one.
      const adopted =
        reply.signedInAs && blind.current.size > 0 && !looksLikeEmail(draft.email ?? "")
          ? {
              ...Object.fromEntries(Object.entries(draft).filter(([k]) => k === "savedAt" || blind.current.has(k))),
              email: reply.signedInAs,
            }
          : null;
      const typedBlind = new Set(blind.current);
      blind.current.clear();
      const offered = adopted ?? draft;
      const own = reply.signedInAs ? draftForAccount(offered, reply.signedInAs) : offered;
      // Someone else's draft on this phone: left where it is, never laid over this entry.
      const typedBy = own.email?.trim().toLowerCase();
      const theirs = Boolean(reply.mine && typedBy && typedBy !== reply.mine.email.toLowerCase());
      if (own !== offered) keep(null);
      else if (adopted) keep(adopted);
      // A draft on the phone is newer than the saved entry: it is cleared on
      // every successful save.
      setValues((current) => {
        // Never drafted, so only the page holds them. Dropped with a draft that was another account's.
        const typed: Values = {};
        const unkept = reopeningRef.current ? ["eventCode", "email", "editCode"] : ["eventCode", ...(reply.mine ? [] : ["name", "email"])];
        for (const key of unkept) {
          // Beside an adopted draft, a name or half an email from an older draft is someone else's.
          const fromHere = own === offered && (!adopted || key === "eventCode" || typedBlind.has(key));
          if (fromHere && current[key] !== undefined) typed[key] = current[key];
        }
        return { ...(reply.mine ? entryValues(reply.mine) : {}), ...(theirs ? {} : own), ...typed };
      });
      return true;
    } catch {
      // A refresh that fails changes nothing on screen.
      setValues((current) => (Object.keys(current).length > 0 ? current : kept()));
      setReady((was) => {
        if (!was) setMessage(OFFLINE);
        return was;
      });
      return false;
    } finally {
      setReady(true);
    }
  }, [url, keep, kept]);

  useEffect(() => {
    void load();
    const seen = () => {
      if (document.visibilityState === "visible") void load();
    };
    const online = () => void load();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("online", online);
      clearTimeout(later.current);
    };
  }, [load]);

  const phase = clock ? phaseAt(clock, serverNow(clock)) : "open";

  // No polling: one wait for the next opening or closing, then one question.
  useEffect(() => {
    if (!clock) return;
    const now = serverNow(clock);
    const moment = nextChange(clock, now);
    if (moment === null) return;
    const timer = setTimeout(
      () => {
        setTick((tick) => tick + 1);
        if (serverNow(clock) < moment) return;
        clearTimeout(later.current);
        later.current = setTimeout(() => void load(), Math.random() * SPREAD_MS);
      },
      // Never early: a browser may drop the fraction of a millisecond.
      Math.min(Math.ceil(moment - now) + 50, MAX_WAIT_MS),
    );
    return () => clearTimeout(timer);
  }, [clock, phase, load]);

  useEffect(() => {
    if (lastPhase.current === "open" && phase === "closed") revealMessage(closedRef.current, "center");
    lastPhase.current = phase;
  }, [phase]);

  useEffect(() => {
    reopeningRef.current = reopening;
  }, [reopening]);

  function change(key: string, value: string) {
    // The page's idea of the server's time lags by a slow first answer: what is
    // typed now is still newer than what was saved before it.
    const savedBefore = mine?.entry ? Date.parse(mine.entry.updatedAt) + 1 : 0;
    const stamp: Values = ANSWER_KEYS.includes(key)
      ? { savedAt: String(Math.max(Math.round(serverNow(clock)), savedBefore)) }
      : {};
    const next = { ...values, [key]: value, ...stamp };
    if (!clock) blind.current.add(key);
    setValues(next);
    latest.current = next;
    // What is typed to open an entry is not part of a draft, and must not relabel one.
    if (reopening) return;
    // The event code is not theirs to keep; everything else is, marked with whose it is.
    const typed = Object.fromEntries(Object.entries(next).filter(([k]) => k !== "eventCode"));
    const owner = mine?.email ?? signedInAs;
    keep(owner ? { ...typed, email: owner } : typed);
    setJustSaved(false);
    if (errors[key]) setErrors(Object.fromEntries(Object.entries(errors).filter(([k]) => k !== key)));
  }

  async function send(method: "PUT" | "POST" | "PATCH" | "DELETE", body?: object): Promise<Reply> {
    const response = await fetch(url, {
      method,
      headers: await csrfHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });
    // A gateway error page is not JSON; say so in words rather than throwing a parse error.
    return (await response.json().catch(() => ({ error: "That did not save. Try again in a moment." }))) as Reply;
  }

  /** Shows a refusal beside its fields. Returns true when the reply was a success. */
  function accept(reply: Reply): boolean {
    if (reply.success) return true;
    setErrors(reply.fields ?? {});
    setMessage(reply.error ?? "That did not work. Try again in a moment.");
    if (reply.code === "ENTRIES_CLOSED") void load();
    if (reply.code === "ENTRY_EXISTS") setReopening(true);
    if (reply.code === "OPENED_ELSEWHERE" && mine) {
      // Their name and email go back into the fields, ready to join again.
      setValues((current) => ({ name: mine.name, email: mine.email, ...current }));
    }
    if (reply.code === "SIGNED_OUT" || reply.code === "OPENED_ELSEWHERE") {
      setMine(null);
      setAccount(false);
    }
    if (reply.fields && formRef.current) focusFirstInvalid(formRef.current);
    else revealAlert();
    return false;
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      await work();
    } catch {
      setMessage(NOT_SENT);
      revealAlert();
    } finally {
      setBusy(false);
    }
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    // Checked here first, so nobody is signed in for an entry that cannot save.
    const missing: Record<string, string> = {};
    if (!mine) {
      if (!values.name?.trim()) missing.name = "Enter your name.";
      if (!values.email?.trim()) missing.email = "Enter your email.";
      if (!values.eventCode?.trim()) missing.eventCode = "Enter the event code.";
    }
    if (!values.projectName?.trim()) missing.projectName = "Give your build a name.";
    for (const q of questions) if (!values[q.key]?.trim()) missing[q.key] = "This one needs an answer.";
    const asksShare = voted && !mine?.entry;
    if (asksShare && share === null) missing.share = "Choose yes or no. You can change it later.";
    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      setMessage("Check the fields marked above.");
      if (formRef.current) focusFirstInvalid(formRef.current);
      return;
    }

    latest.current = values;
    setChangedSince(false);
    setSaving(true);
    void run(async () => {
      if (!mine) {
        const signedIn = await send("PUT", {
          name: values.name,
          email: values.email,
          eventCode: values.eventCode,
        });
        if (!accept(signedIn)) return;
        setMine(signedIn.mine ?? null);
        setAccount(Boolean(signedIn.account));
      }
      // Whose entry this page shows: another window may have opened someone else's since.
      const actingAs = mine ? mine.email : values.email;
      const saved = await send("POST", { ...values, ...(asksShare ? { share } : {}), actingAs });
      if (!accept(saved) || !saved.mine) return;
      setShare(null);
      changes.current += 1;
      setShown(null);
      setElsewhere(false);
      setMine(saved.mine);
      setAccount(Boolean(saved.account));
      setJustSaved(true);
      const typed = latest.current;
      if (ANSWER_KEYS.every((key) => (typed[key] ?? "") === (values[key] ?? ""))) {
        keep(null);
        setValues(entryValues(saved.mine));
        requestAnimationFrame(() => savedRef.current?.focus());
        return;
      }
      // Typed while it was saving: that stays, on screen and on the phone, and
      // is stamped as newer than what the server has just written.
      const newer = Math.max(Math.round(serverNow(clock)), Date.parse(saved.mine.entry?.updatedAt ?? "") + 1 || 0);
      const unsent = Object.fromEntries(Object.entries(typed).filter(([k]) => k !== "eventCode"));
      keep({ ...unsent, email: saved.mine.email, savedAt: String(newer) });
      setValues((current) => ({ ...current, savedAt: String(newer) }));
      setChangedSince(true);
      revealAlert();
    }).finally(() => setSaving(false));
  }

  function reopen(event: React.FormEvent) {
    event.preventDefault();
    void run(async () => {
      const reply = await send("PUT", { email: values.email ?? "", editCode: values.editCode ?? "" });
      if (!accept(reply) || !reply.mine) return;
      changes.current += 1;
      const opened = draftOverSaved(kept(), reply.mine.email, entryValues(reply.mine), reply.mine.entry?.updatedAt ?? null);
      if (opened.shown !== "draft") keep(null);
      setMine(reply.mine);
      setAccount(Boolean(reply.account));
      setValues(opened.values);
      setShown(opened.shown);
      setElsewhere(false);
      setReopening(false);
      setReopened(true);
    });
  }

  function chooseShare(next: boolean) {
    void run(async () => {
      const reply = await send("PATCH", { share: next, actingAs: mine?.email });
      if (!accept(reply)) return;
      changes.current += 1;
      setMine((current) => current && { ...current, shared: next });
    });
  }

  function signOut() {
    void run(async () => {
      if (!accept(await send("DELETE"))) return;
      changes.current += 1;
      keep(null);
      setMine(null);
      setValues({});
      setShare(null);
      setJustSaved(false);
      // A guest signed in to their account is still known after this.
      await load();
    });
  }

  if (!ready) {
    return <p className="font-inter text-body text-ink-soft">Getting your form ready…</p>;
  }

  async function again() {
    setRetrying(true);
    if (!(await load())) setMessage(OFFLINE);
    setRetrying(false);
  }

  // Until the server has answered once, nobody knows who this is.
  if (!clock && !withCode && !reopening) {
    return (
      <div className="space-y-5 rounded-card border border-sand bg-paper-card p-5 sm:p-6">
        <FormAlert message={OFFLINE} />
        <Button loading={retrying} onClick={() => void again()} className="w-full">
          Try again
        </Button>
        <Button variant="quiet" onClick={() => setWithCode(true)} className="w-full">
          Enter with the event code
        </Button>
      </div>
    );
  }

  if (reopening) {
    return (
      <form ref={formRef} onSubmit={reopen} noValidate className="space-y-5 rounded-card border border-sand bg-paper-card p-5 sm:p-6">
        <h2 className={SUBHEAD}>Open an entry you already saved</h2>
        <Field label="Your email">
          {(field) => (
            <input {...field} type="email" inputMode="email" autoComplete="email" value={values.email ?? ""} onChange={(e) => change("email", e.target.value)} className={CONTROL} />
          )}
        </Field>
        <Field label="Edit code" hint="Six letters and numbers, shown when you first saved. Lost it? An organiser can look it up.">
          {(field) => (
            <input {...field} type="text" autoCapitalize="characters" autoComplete="off" maxLength={8} value={values.editCode ?? ""} onChange={(e) => change("editCode", e.target.value)} className={CONTROL} />
          )}
        </Field>
        <div ref={alertRef} tabIndex={-1} className="outline-none empty:hidden"><FormAlert message={message} /></div>
        <Button type="submit" loading={busy} className="w-full">
          Open my entry
        </Button>
        <Button variant="quiet" onClick={() => { setReopening(false); setMessage(null); }} className="w-full">
          Back to a new entry
        </Button>
      </form>
    );
  }

  const isOpen = phase === "open";
  const closed = phase === "closed";
  const openAt = clock?.openAt ?? null;
  const closeAt = clock?.closeAt ?? null;
  const now = serverNow(clock);
  // Once closed, the fields hold only what the server has. A draft newer than
  // that was never sent, and is shown apart as such.
  const saved = mine ? entryValues(mine) : {};
  const fields = closed ? saved : values;
  const newer = !mine?.entry || Number(values.savedAt ?? 0) > Date.parse(mine.entry.updatedAt);
  const unsent =
    closed && newer && !saving
      ? [{ key: "projectName", label: "What is your build called?" }, ...questions, ...proofs]
          .map(({ key, label }) => ({ key, label, text: values[key] ?? "" }))
          .filter(({ key, text }) => text.trim() !== "" && text.trim() !== (saved[key] ?? ""))
      : [];
  const answerable = !closed || Boolean(mine?.entry);

  return (
    <div className="space-y-5">
      {justSaved && !closed && mine && (
        <section className="rounded-card border border-sand bg-paper-card p-5 sm:p-6">
          <h2 ref={savedRef} tabIndex={-1} className="flex items-center gap-2 font-display text-title font-medium text-ink outline-none">
            <CheckCircle aria-hidden="true" className="size-6 text-clay" />
            You are in, {mine.name.split(" ")[0]}.
          </h2>
          <p className="mt-2 font-inter text-body text-ink-soft">
            {mine.entry ? `Sent at ${nairobiTime(mine.entry.updatedAt)}. ` : ""}
            {voted ? "You" : "The judges can see your entry. You"} can change it below until entries close.
          </p>
          {voted && !proofs.some(({ key }) => mine.entry?.[key]) && (
            <p className="mt-3 font-inter text-body font-semibold text-ink">
              It is not in the vote yet. Add at least one video or link below.
            </p>
          )}
          <p className="mt-3 font-inter text-body text-ink-soft">
            {account ? (
              "Sign in on any phone to change your entry."
            ) : (
              <>
                Your edit code is <strong className="font-semibold tracking-widest text-ink">{mine.editCode}</strong>. Take a
                screenshot: you need it to open your entry on another phone.
              </>
            )}
          </p>
        </section>
      )}

      {/* First thing under a saved entry: hidden from the voters is the state nobody would guess. */}
      {voted && !voteOver && mine?.entry && (
        <ShareChoice shared={mine.shared ?? null} busy={busy} onShare={chooseShare} />
      )}

      {reopened && !justSaved && mine && (
        <p role="status" className="rounded-card border border-sand bg-paper-card p-5 font-inter text-body text-ink">
          {account ? (
            "Sign in on any phone to change your entry."
          ) : (
            <>
              Your new edit code is <strong className="font-semibold tracking-widest">{mine.editCode}</strong>. The old one
              no longer works. Take a screenshot.
            </>
          )}
        </p>
      )}

      {elsewhere && !closed && !mine && (
        <p role="status" className="rounded-card border border-sand bg-paper-card p-5 font-inter text-body text-ink">
          Your entry was opened on another device. Open it with the newest edit code, sign in, or ask an organiser. If nothing
          was sent yet, you can join again below.
        </p>
      )}

      {shown && !closed && !justSaved && mine && (
        <p role="status" className="rounded-card border border-sand bg-paper-card p-5 font-inter text-body text-ink">
          {shown === "draft"
            ? "You are seeing what you typed on this phone. It is not sent yet: press Save changes to send it."
            : "You are seeing the entry as it was last sent. What was typed on this phone is older."}
        </p>
      )}

      {(closed || !justSaved) && mine?.entry && (
        <p role="status" className="rounded-card border border-sand bg-paper-card p-5 font-inter text-body text-ink">
          <strong className="font-semibold">Sent at {nairobiTime(mine.entry.updatedAt)}.</strong>
          {isOpen ? " Anything you change after that counts only when you press Save changes." : ""}
        </p>
      )}

      {winner && (
        <section className="rounded-card border border-sand bg-paper-card p-5 sm:p-6 [overflow-wrap:anywhere]">
          <h2 className="font-display text-title font-medium text-ink">The winner: {winner.name}</h2>
          <p className="mt-2 font-inter text-body text-ink-soft">{winner.projectName}</p>
        </section>
      )}

      {isOpen && closeAt && (
        <p className="font-inter text-body text-ink-soft">Entries close {nairobiWhen(closeAt, new Date(now))}.</p>
      )}

      {!isOpen && (
        <p ref={closedRef} tabIndex={-1} role="status" className="rounded-card border border-sand bg-paper-card p-5 font-inter text-body text-ink outline-none">
          {phase === "not_open"
            ? openAt && Date.parse(openAt) > now
              ? `Entries open ${nairobiWhen(openAt, new Date(now))}. You can read the questions now.`
              : "Entries are not open yet."
            : mine?.entry
              ? voted
                ? "Entries are closed. Yours is saved as it reads below."
                : "Entries are closed. The judges have yours, as it reads below."
              : "Entries are closed. Speak to an organiser if you need help."}
        </p>
      )}

      {/* The organisers can move the times; this asks without a reload, which would lose what is not kept. */}
      {!isOpen && (
        <Button variant="quiet" loading={retrying} onClick={() => void again()}>
          Check again
        </Button>
      )}

      {unsent.length > 0 && <Unsent answers={unsent} />}

      <form ref={formRef} onSubmit={save} noValidate className="space-y-5 rounded-card border border-sand bg-paper-card p-5 sm:p-6">
        {mine ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-inter text-body text-ink-soft [overflow-wrap:anywhere]">
              Entering as <strong className="font-semibold text-ink">{mine.name}</strong>
              {account ? ` (${mine.email}), from your account.` : ""}
            </p>
            {!account && (
              <Button variant="quiet" onClick={signOut} disabled={busy}>
                Not you?
              </Button>
            )}
          </div>
        ) : closed ? (
          <Button variant="quiet" onClick={() => { setReopening(true); setMessage(null); }}>
            Already saved an entry?
          </Button>
        ) : (
          <>
            <Field label="Your name" error={errors.name}>
              {(field) => (
                <input {...field} type="text" autoComplete="name" maxLength={80} readOnly={closed} value={values.name ?? ""} onChange={(e) => change("name", e.target.value)} className={CONTROL} />
              )}
            </Field>
            <Field label="Your email" hint="The one you used on Luma. We use it for your entry and the result." error={errors.email}>
              {(field) => (
                <input {...field} type="email" inputMode="email" autoComplete="email" maxLength={254} readOnly={closed} value={values.email ?? ""} onChange={(e) => change("email", e.target.value)} className={CONTROL} />
              )}
            </Field>
            <Field label="Event code" hint={voted ? "Eight digits, in the message we sent you." : "Eight digits, on the screen in the room."} error={errors.eventCode}>
              {(field) => (
                <input {...field} type="text" inputMode="numeric" autoComplete="off" maxLength={12} readOnly={closed} value={values.eventCode ?? ""} onChange={(e) => change("eventCode", e.target.value)} className={CONTROL} />
              )}
            </Field>
            <Button variant="quiet" onClick={() => { setReopening(true); setMessage(null); }}>
              Already saved an entry?
            </Button>
          </>
        )}

        {answerable && (
        <>
        <Field label="What is your build called?" error={errors.projectName}>
          {(field) => (
            <input {...field} type="text" autoComplete="off" maxLength={80} readOnly={!isOpen} value={fields.projectName ?? ""} onChange={(e) => change("projectName", e.target.value)} className={CONTROL} />
          )}
        </Field>

        {questions.map((q) => (
          <Field
            key={q.key}
            label={q.label}
            hint={`${q.hint} ${q.maxLength - (fields[q.key]?.length ?? 0)} characters left.`}
            error={errors[q.key]}
          >
            {(field) => (
              <textarea {...field} rows={q.maxLength > 200 ? 4 : 3} maxLength={q.maxLength} readOnly={!isOpen} value={fields[q.key] ?? ""} onChange={(e) => change(q.key, e.target.value)} className={`${CONTROL} resize-y`} />
            )}
          </Field>
        ))}

        <div className="space-y-1 pt-2">
          <h2 className={SUBHEAD}>Show it working</h2>
          <p className="font-inter text-body text-ink-soft">
            {voted
              ? "Your entry needs at least one of these to be in the vote. Add all you have: people judge what they can see."
              : "Add any of these you have. Leave the rest empty."}
          </p>
        </div>
        {proofs.map((proof) => (
          <div key={proof.key} className="space-y-2">
            <Field label={proof.label} hint={proof.hint} error={errors[proof.key]}>
              {(field) => (
                <input {...field} type="text" inputMode="url" autoComplete="off" autoCapitalize="none" placeholder="https://" maxLength={500} readOnly={!isOpen} value={fields[proof.key] ?? ""} onChange={(e) => change(proof.key, e.target.value)} className={CONTROL} />
              )}
            </Field>
            <p role="status" className="font-inter text-small font-semibold text-ink empty:hidden">
              {isOpen ? linkWarning(fields[proof.key]) : null}
            </p>
          </div>
        ))}
        {voted && isOpen && !mine?.entry && (
          <fieldset
            role="radiogroup"
            tabIndex={-1}
            aria-describedby={errors.share ? "share-about share-error" : "share-about"}
            aria-invalid={errors.share ? true : undefined}
            className="space-y-2 pt-2 outline-none"
          >
            <legend className={SUBHEAD}>{SHARE_TITLE}</legend>
            <p id="share-about" className="font-inter text-body text-ink-soft">
              The other builders choose the winner. Can they read your answers and open your links? If not, they see only your
              name and your build&apos;s name.
            </p>
            {([[true, SHARE_YES], [false, SHARE_NO]] as const).map(([answer, label]) => (
              <label
                key={label}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-ctl border border-sand-2 bg-paper px-4 font-inter text-body font-semibold text-ink has-[:checked]:border-ink"
              >
                <input
                  type="radio"
                  name="share"
                  checked={share === answer}
                  onChange={() => {
                    setShare(answer);
                    setErrors((was) => Object.fromEntries(Object.entries(was).filter(([k]) => k !== "share")));
                  }}
                  className="size-5 accent-clay"
                />
                {label}
              </label>
            ))}
            {errors.share && (
              <p id="share-error" className="font-inter text-small text-error">{errors.share}</p>
            )}
          </fieldset>
        )}
        </>
        )}

        {!isOpen && <FormAlert message={message} />}
        {!isOpen && saving && <SavingLine shown />}

        {isOpen && (
          <>
            <p className="font-inter text-small text-ink-soft">{voted ? VOTED_ENTRY_PRIVACY : SHORT_ENTRY_PRIVACY}</p>
            <div ref={alertRef} tabIndex={-1} className="outline-none empty:hidden">
              <FormAlert message={message} />
              {changedSince && (
                <p role="status" className="font-inter text-body font-semibold text-ink">
                  Saved. You changed something since: send again.
                </p>
              )}
            </div>
            <Button type="submit" loading={busy} className="w-full">
              {mine?.entry ? "Save changes" : "Send my entry"}
            </Button>
            <SavingLine shown={busy} />
          </>
        )}
      </form>
    </div>
  );
}
