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
import { FormAlert, focusFirstInvalid, revealMessage } from "@/components/karibu/auth-form";
import { Button, Field, INPUT, INPUT_INVALID, SUBHEAD } from "@/components/karibu/kit";
import { csrfHeaders } from "@/lib/csrf-client";
import { ANSWER_KEYS, draftForAccount, draftOverSaved } from "@/lib/impact-lab/entry-draft";
import { nairobiTime, nairobiWhen, type EntryQuestion } from "@/lib/impact-lab/event-format";

/** Said beside the form and right above the button, in the same words. */
export const SHORT_ENTRY_PRIVACY =
  "Only the judges and organisers can read your answers. If you reach the stage, your name and your build's name go on the big screen. Share only what you are comfortable with.";

const CONTROL = `${INPUT} ${INPUT_INVALID}`;

type Values = Record<string, string>;

interface Mine {
  name: string;
  email: string;
  editCode: string;
  entry: (Record<EntryQuestion["key"], string> & { projectName: string; link: string | null; updatedAt: string }) | null;
}

interface Reply {
  success?: boolean;
  error?: string;
  code?: string;
  fields?: Record<string, string>;
  state?: "not_open" | "open" | "closed";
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
}

const OFFLINE = "No connection. Your answers are safe on this phone. Try again when you are back online.";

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
  const { projectName, story, fix, workflow, works, link } = mine.entry;
  return { projectName, story, fix, workflow, works, link: link ?? "" };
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

export function ShortEntryForm({ cohort, questions }: { cohort: string; questions: readonly EntryQuestion[] }) {
  const url = `/api/impact-lab/entry?cohort=${encodeURIComponent(cohort)}`;
  const draftKey = `cck.entry.${cohort}`;

  const [ready, setReady] = useState(false);
  const [state, setState] = useState<Reply["state"]>("open");
  const [mine, setMine] = useState<Mine | null>(null);
  const [account, setAccount] = useState(false);
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [closeAt, setCloseAt] = useState<string | null>(null);
  const [winner, setWinner] = useState<Reply["winner"]>(null);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
  // After the next paint, when the message (and maybe another screen) is there.
  const revealAlert = () => requestAnimationFrame(() => revealMessage(alertRef.current, "center"));

  const load = useCallback(async () => {
    const draft = restore(draftKey);
    try {
      const reply = (await (await fetch(url)).json()) as Reply;
      setState(reply.state ?? "open");
      setMine(reply.mine ?? null);
      setAccount(Boolean(reply.account));
      setOpenAt(reply.openAt ?? null);
      setCloseAt(reply.closeAt ?? null);
      setElsewhere(Boolean(reply.openedElsewhere));
      setSignedInAs(reply.signedInAs ?? null);
      setWinner(reply.winner ?? null);
      const own = reply.signedInAs ? draftForAccount(draft, reply.signedInAs) : draft;
      if (own !== draft) store(draftKey, null);
      // A draft on the phone is newer than the saved entry: it is cleared on
      // every successful save.
      setValues({ ...(reply.mine ? entryValues(reply.mine) : {}), ...own });
    } catch {
      setValues(draft);
      setMessage(OFFLINE);
    } finally {
      setReady(true);
    }
  }, [url, draftKey]);

  useEffect(() => {
    void load();
  }, [load]);

  function change(key: string, value: string) {
    const stamp: Values = ANSWER_KEYS.includes(key) ? { savedAt: String(Date.now()) } : {};
    const next = { ...values, [key]: value, ...stamp };
    setValues(next);
    latest.current = next;
    // What is typed to open an entry is not part of a draft, and must not relabel one.
    if (reopening) return;
    // The event code is not theirs to keep; everything else is, marked with whose it is.
    const kept = Object.fromEntries(Object.entries(next).filter(([k]) => k !== "eventCode"));
    const owner = mine?.email ?? signedInAs;
    store(draftKey, owner ? { ...kept, email: owner } : kept);
    setJustSaved(false);
    if (errors[key]) setErrors(Object.fromEntries(Object.entries(errors).filter(([k]) => k !== key)));
  }

  async function send(method: "PUT" | "POST" | "DELETE", body?: Values): Promise<Reply> {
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
      setMessage(OFFLINE);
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
      if (!values.eventCode?.trim()) missing.eventCode = "Enter the code on the screen in the room.";
    }
    if (!values.projectName?.trim()) missing.projectName = "Give your build a name.";
    for (const q of questions) if (!values[q.key]?.trim()) missing[q.key] = "This one needs an answer.";
    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      setMessage("Check the fields marked above.");
      if (formRef.current) focusFirstInvalid(formRef.current);
      return;
    }

    latest.current = values;
    setChangedSince(false);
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
      const saved = await send("POST", values);
      if (!accept(saved) || !saved.mine) return;
      setShown(null);
      setElsewhere(false);
      setMine(saved.mine);
      setAccount(Boolean(saved.account));
      setJustSaved(true);
      const typed = latest.current;
      if (ANSWER_KEYS.every((key) => (typed[key] ?? "") === (values[key] ?? ""))) {
        store(draftKey, null);
        setValues(entryValues(saved.mine));
        requestAnimationFrame(() => savedRef.current?.focus());
        return;
      }
      // Typed while it was saving: that stays, on screen and on the phone, and
      // is stamped as newer than what the server has just written.
      const newer = Math.max(Date.now(), Date.parse(saved.mine.entry?.updatedAt ?? "") + 1 || 0);
      const unsent = Object.fromEntries(Object.entries(typed).filter(([k]) => k !== "eventCode"));
      store(draftKey, { ...unsent, email: saved.mine.email, savedAt: String(newer) });
      setChangedSince(true);
      revealAlert();
    });
  }

  function reopen(event: React.FormEvent) {
    event.preventDefault();
    void run(async () => {
      const reply = await send("PUT", { email: values.email ?? "", editCode: values.editCode ?? "" });
      if (!accept(reply) || !reply.mine) return;
      const opened = draftOverSaved(restore(draftKey), reply.mine.email, entryValues(reply.mine), reply.mine.entry?.updatedAt ?? null);
      if (opened.shown !== "draft") store(draftKey, null);
      setMine(reply.mine);
      setAccount(Boolean(reply.account));
      setValues(opened.values);
      setShown(opened.shown);
      setElsewhere(false);
      setReopening(false);
      setReopened(true);
    });
  }

  function signOut() {
    void run(async () => {
      if (!accept(await send("DELETE"))) return;
      store(draftKey, null);
      setMine(null);
      setValues({});
      setJustSaved(false);
      // A guest signed in to their account is still known after this.
      await load();
    });
  }

  if (!ready) {
    return <p className="font-inter text-body text-ink-soft">Getting your form ready…</p>;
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

  const isOpen = state === "open";
  const closed = state === "closed";
  // Once closed, the fields hold only what the server has. A draft newer than
  // that was never sent, and is shown apart as such.
  const saved = mine ? entryValues(mine) : {};
  const fields = closed ? saved : values;
  const newer = !mine?.entry || Number(values.savedAt ?? 0) > Date.parse(mine.entry.updatedAt);
  const unsent =
    closed && newer
      ? [{ key: "projectName", label: "What is your build called?" }, ...questions, { key: "link", label: "Link" }]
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
            {mine.entry ? `Sent at ${nairobiTime(mine.entry.updatedAt)}. ` : ""}The judges can see your entry. You can change
            it below until entries close.
          </p>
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
        <p className="font-inter text-body text-ink-soft">Entries close {nairobiWhen(closeAt)}.</p>
      )}

      {!isOpen && (
        <p role="status" className="rounded-card border border-sand bg-paper-card p-5 font-inter text-body text-ink">
          {state === "not_open"
            ? openAt && Date.parse(openAt) > Date.now()
              ? `Entries open ${nairobiWhen(openAt)}. You can read the questions now.${nairobiWhen(openAt).startsWith("at ") ? " Reload this page then." : ""}`
              : "Entries are not open yet."
            : mine?.entry
              ? "Entries are closed. The judges have yours, as it reads below."
              : "Entries are closed. Speak to an organiser if you need help."}
        </p>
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
                <input {...field} type="text" autoComplete="name" maxLength={80} value={values.name ?? ""} onChange={(e) => change("name", e.target.value)} className={CONTROL} />
              )}
            </Field>
            <Field label="Your email" hint="The one you used on Luma. We use it for your entry and tonight's result." error={errors.email}>
              {(field) => (
                <input {...field} type="email" inputMode="email" autoComplete="email" maxLength={254} value={values.email ?? ""} onChange={(e) => change("email", e.target.value)} className={CONTROL} />
              )}
            </Field>
            <Field label="Event code" hint="Eight digits, on the screen in the room." error={errors.eventCode}>
              {(field) => (
                <input {...field} type="text" inputMode="numeric" autoComplete="off" maxLength={12} value={values.eventCode ?? ""} onChange={(e) => change("eventCode", e.target.value)} className={CONTROL} />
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

        <Field label="A link, if you have one" hint="Leave it empty if it only runs on your laptop." error={errors.link}>
          {(field) => (
            <input {...field} type="text" inputMode="url" autoComplete="off" autoCapitalize="none" maxLength={500} readOnly={!isOpen} value={fields.link ?? ""} onChange={(e) => change("link", e.target.value)} className={CONTROL} />
          )}
        </Field>
        </>
        )}

        {isOpen && (
          <>
            <p className="font-inter text-small text-ink-soft">{SHORT_ENTRY_PRIVACY}</p>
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
            {/* At the closing minute the whole room saves at once; without this people reload and wait again. */}
            <p role="status" className="font-inter text-small text-ink-soft">
              {busy ? "Saving. This can take half a minute when everyone sends at once, so keep this page open." : ""}
            </p>
          </>
        )}
      </form>
    </div>
  );
}
