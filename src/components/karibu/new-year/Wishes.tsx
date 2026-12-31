"use client";

/** The wish form and the wall of approved wishes, which looks for new ones by itself. */

import { useEffect, useState, type FormEvent } from "react";
import { Button, Field, INPUT, INPUT_INVALID } from "@/components/karibu/kit";
import { csrfHeaders } from "@/lib/csrf-client";
import { MAX_WISHER_LENGTH, MAX_WISH_LENGTH, type WishWall } from "@/lib/new-year/wishes";

const LOOK_AGAIN_MS = 20_000;

type Errors = Record<string, string>;

function WishForm() {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError(null);
    setErrors({});
    try {
      const response = await fetch("/api/new-year/wishes", {
        method: "POST",
        headers: await csrfHeaders(),
        body: JSON.stringify({ text, name: form.get("name"), website: form.get("website") }),
      });
      const answer = (await response.json()) as { success?: boolean; error?: string; details?: Errors };
      if (response.ok && answer.success) {
        setSent(true);
        setText("");
        return;
      }
      setErrors(answer.details ?? {});
      setError(answer.error ?? "Your wish was not sent. Please try again.");
    } catch {
      setError("No connection. Your wish is still here, so try again.");
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div role="status" className="rounded-card border border-sand bg-paper-card p-6">
        <p className="font-display text-title font-medium text-ink">Asante. Your wish is in.</p>
        <p className="mt-2 font-inter text-body text-ink-soft">It shows here once an organiser has read it.</p>
        <Button variant="outline" className="mt-5" onClick={() => setSent(false)}>Write another</Button>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="grid gap-5 rounded-card border border-sand bg-paper-card p-6">
      <Field label="Your wish for 2027" hint={`${text.length} of ${MAX_WISH_LENGTH}`} error={errors.text}>
        {(control) => (
          <textarea {...control} required rows={3} maxLength={MAX_WISH_LENGTH} value={text}
            onChange={(e) => setText(e.target.value)} className={`${INPUT} ${INPUT_INVALID} resize-none`} />
        )}
      </Field>
      <Field label="First name" hint="Shown with your wish." error={errors.name}>
        {(control) => (
          <input {...control} name="name" type="text" required minLength={2} maxLength={MAX_WISHER_LENGTH}
            autoComplete="given-name" className={`${INPUT} ${INPUT_INVALID}`} />
        )}
      </Field>
      {/* For bots. People never see or reach it. */}
      <div className="absolute -left-[9999px] size-px overflow-hidden" aria-hidden="true">
        <label>Leave this empty<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {error && <p role="alert" className="font-inter text-small text-error">{error}</p>}
      <Button type="submit" loading={sending}>Send my wish</Button>
      <p className="font-inter text-caption text-ink-muted">An organiser reads every wish before it appears on this public page.</p>
    </form>
  );
}

export function Wishes({ initial }: { initial: WishWall }) {
  const [wall, setWall] = useState(initial);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/new-year/wishes", { cache: "no-store" });
        if (response.ok) setWall((await response.json()) as WishWall);
      } catch {
        // Offline. The wishes already here stay up until the next look.
      }
    }, LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      {wall.open ? <WishForm /> : <p className="font-inter text-body text-ink-soft">Wishes are closed for now.</p>}
      {wall.wishes.length > 0 ? (
        <ul aria-label="Wishes" className="grid gap-4 sm:grid-cols-2">
          {wall.wishes.map((wish) => (
            <li key={wish.id} className="rounded-card border border-sand bg-paper-card p-5 [overflow-wrap:anywhere]">
              <p className="font-display text-title font-medium leading-snug text-ink">{wish.text}</p>
              <p className="mt-3 font-inter text-small font-semibold text-clay">{wish.name}</p>
            </li>
          ))}
        </ul>
      ) : wall.open && (
        <p className="font-inter text-body text-ink-soft">No wishes up yet. Yours could be the first.</p>
      )}
    </div>
  );
}
