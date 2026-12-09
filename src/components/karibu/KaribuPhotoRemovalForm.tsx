"use client";

/**
 * KaribuPhotoRemovalForm: lets anyone ask for a photo of them to be taken off
 * the site. It posts to the existing contact endpoint (CSRF token, rate limit,
 * admin inbox at /admin/contact) with a fixed subject, so no new API is needed.
 */

import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle, Send } from "lucide-react";
import { Button, Field, INPUT, INPUT_INVALID } from "@/components/karibu/kit";
import { DESCRIPTION_MAX, LINK_MAX, PHOTO_PLACES, photoRemovalMessage } from "@/lib/photo-removal";

/** Input classes: the kit `INPUT`, with the red border Field asks for on `aria-invalid`. */
const FIELD_CLASS = `${INPUT} ${INPUT_INVALID}`;

export function KaribuPhotoRemovalForm() {
  const [isPending, startTransition] = useTransition();
  const [csrfToken, setCsrfToken] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => setCsrfToken(d.csrfToken))
      .catch(() => setError("The form could not load. Refresh the page and try again."));
  }, []);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const form = new FormData(e.currentTarget);
    const { subject, message } = photoRemovalMessage({
      place: String(form.get("place") ?? ""),
      link: String(form.get("link") ?? ""),
      description: String(form.get("description") ?? ""),
    });
    const data = {
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      subject,
      message,
    };

    startTransition(async () => {
      try {
        const res = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify(data),
        });
        const json = await res.json();
        if (!res.ok) {
          if (json.details) setFieldErrors(json.details as Record<string, string>);
          setError(json.error || "The request did not go through. Please try again.");
          return;
        }
        setSubmitted(true);
      } catch {
        setError("Network error. Please check your connection and try again.");
      }
    });
  }

  if (submitted) {
    return (
      <div role="status" className="rounded-card border border-sand bg-paper-card px-5 py-10 text-center">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-clay/10 text-clay">
          <CheckCircle aria-hidden="true" className="h-7 w-7" />
        </div>
        <h2 className="mb-2 font-display text-title font-medium text-ink">Request received</h2>
        <p className="mx-auto max-w-md font-inter text-body text-ink-soft">
          A volunteer will find the photo and take it down, then reply to the email you gave.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-card border border-sand bg-paper-card p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" error={fieldErrors.name}>
          {(field) => (
            <input {...field} name="name" type="text" required minLength={2} maxLength={100} autoComplete="name" className={FIELD_CLASS} />
          )}
        </Field>
        <Field label="Email" hint="So we can tell you when it is done." error={fieldErrors.email}>
          {(field) => (
            <input {...field} name="email" type="email" required autoComplete="email" className={FIELD_CLASS} />
          )}
        </Field>
      </div>

      <Field label="Where did you see the photo?">
        {(field) => (
          <select {...field} name="place" required defaultValue="" className={FIELD_CLASS}>
            <option value="" disabled>
              Choose a page
            </option>
            {PHOTO_PLACES.map((place) => (
              <option key={place} value={place}>
                {place}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Link to the page (optional)">
        {(field) => (
          <input {...field} name="link" type="url" maxLength={LINK_MAX} inputMode="url" placeholder="https://www.claudekenya.org/..." className={FIELD_CLASS} />
        )}
      </Field>

      <Field
        label="Which photo, and how do we find you in it?"
        hint="For example: the event name, and what you were wearing or where you were sitting."
        error={fieldErrors.message}
      >
        {(field) => (
          <textarea {...field} name="description" required minLength={10} maxLength={DESCRIPTION_MAX} rows={4} className={`${FIELD_CLASS} resize-y`} />
        )}
      </Field>

      {error && (
        <p role="alert" className="flex items-start gap-2 font-inter text-small text-error">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      <Button type="submit" loading={isPending} disabled={!csrfToken}>
        <Send aria-hidden="true" className="h-4 w-4" />
        Send request
      </Button>
    </form>
  );
}
