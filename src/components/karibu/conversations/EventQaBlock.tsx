"use client";

/**
 * EventQaBlock — "Ask Anthropic's team" section on an event detail page.
 *
 * Renders only when the event has an open EventQuestionSession (server
 * passes `session` as null otherwise, and the parent skips the section
 * entirely — see KaribuEventDetail). Same submission contract as the
 * Conversations ContributionForm: CSRF token on mount, POST with
 * x-csrf-token, useTransition, per-field errors from json.details, inline
 * success panel. Posts to POST /api/events/[slug]/questions.
 *
 * No public listing of question bodies — the "N questions already in"
 * counter is the only thing shown, and it bumps by one locally on a
 * successful submit (a count, never content, so this isn't the optimistic
 * public display the spec rules out).
 */

import { useEffect, useState, useTransition } from "react";
import { Send, CheckCircle, AlertTriangle } from "lucide-react";
import { Button, INPUT } from "@/components/karibu/kit";
import { KaribuSelect } from "@/components/karibu/KaribuSelect";
import { KENYA_COUNTIES, MAX_QUESTION_LENGTH, MAX_NAME_LENGTH } from "@/lib/events/participation";
import type { OpenQuestionSessionView } from "@/lib/conversations/queries";

const COUNTY_OPTIONS = KENYA_COUNTIES.map((c) => ({ value: c, label: c }));

const inputCls = (hasError?: string) => `${INPUT} ${hasError ? "border-error/60" : ""}`;

interface EventQaBlockProps {
  eventSlug: string;
  session: OpenQuestionSessionView;
}

export function EventQaBlock({ eventSlug, session }: EventQaBlockProps) {
  const [isPending, startTransition] = useTransition();
  const [csrfToken, setCsrfToken] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [county, setCounty] = useState("");
  const [body, setBody] = useState("");
  const [count, setCount] = useState(session.questionCount);

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => setCsrfToken(d.csrfToken))
      .catch(() => {});
  }, []);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const form = new FormData(e.currentTarget);
    const data = {
      body,
      submitterName: form.get("submitterName") as string,
      county,
      website: (form.get("website") as string) || "",
    };

    startTransition(async () => {
      try {
        const res = await fetch(`/api/events/${eventSlug}/questions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify(data),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          if (json.details) setFieldErrors(json.details as Record<string, string>);
          setError(json.error || "Submission failed. Please try again.");
          return;
        }
        setCount((n) => n + 1);
        setSubmitted(true);
      } catch {
        setError("Network error. Please check your connection and try again.");
      }
    });
  }

  return (
    <div className="mt-9">
      <h2 className="mb-2 font-display text-title font-medium tracking-tight text-ink sm:text-title-sm">{session.title}</h2>
      <p className="mb-2 font-inter text-body text-ink-soft">{session.prompt}</p>
      <p className="mb-5 font-inter text-small font-semibold text-clay">
        {count} {count === 1 ? "question" : "questions"} already in
      </p>

      {submitted ? (
        <div className="rounded-card border border-sand bg-paper-card py-10 text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-clay/10 text-clay">
            <CheckCircle className="size-7" />
          </div>
          <h3 className="mb-2 font-display text-subtitle font-medium text-ink">
            Asante &mdash; your question is in review
          </h3>
          <p className="mx-auto max-w-md px-4 font-inter text-small text-ink-soft">
            Approved questions go into the live session pool and may be read
            from the stage during the session. We don&apos;t publish a public
            list &mdash; they&apos;re for the room, not a wall.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="rounded-card border border-sand bg-paper-card p-6">
            <div className="mb-4">
              <div className="mb-1.5 flex items-baseline justify-between">
                <label
                  htmlFor="qa-body"
                  className="font-inter text-small font-semibold text-ink"
                >
                  Your question *
                </label>
                <span className="font-inter text-caption text-ink-muted">
                  {body.length}/{MAX_QUESTION_LENGTH}
                </span>
              </div>
              <textarea
                id="qa-body"
                name="body"
                required
                rows={3}
                maxLength={MAX_QUESTION_LENGTH}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className={`${inputCls(fieldErrors.body)} resize-none`}
                placeholder="What do you want to ask Anthropic's team?"
              />
              {fieldErrors.body && <FieldError msg={fieldErrors.body} />}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-inter text-small font-semibold text-ink">
                  Your name *
                </label>
                <input
                  name="submitterName"
                  type="text"
                  required
                  maxLength={MAX_NAME_LENGTH}
                  className={inputCls(fieldErrors.submitterName)}
                  placeholder="Your full name"
                />
                {fieldErrors.submitterName && <FieldError msg={fieldErrors.submitterName} />}
              </div>
              <KaribuSelect
                id="qa-county"
                label="County *"
                value={county}
                onChange={setCounty}
                options={COUNTY_OPTIONS}
                placeholder="Select your county"
                error={fieldErrors.county}
              />
            </div>

            {/* Honeypot — real visitors never see this field. */}
            <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
              <label htmlFor="qa-website">Leave this field empty</label>
              <input id="qa-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-ctl border border-error/30 bg-error/10 p-4 font-inter text-small text-error">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {error}
            </div>
          )}

          <Button
            type="submit"
            loading={isPending}
            disabled={!csrfToken || !county}
            className="w-full sm:w-auto"
          >
            <Send className="size-4" /> Submit question
          </Button>
        </form>
      )}
    </div>
  );
}

function FieldError({ msg }: { msg: string }) {
  return <p className="mt-1 font-inter text-caption text-error">{msg}</p>;
}
