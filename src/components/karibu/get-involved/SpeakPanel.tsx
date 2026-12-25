"use client";

/**
 * SpeakPanel: the speaker-application form on /get-involved.
 *
 * Same submission contract as the Terminal Noir /speak page (CSRF token,
 * POST /api/speakers/apply, field-level errors, same payload keys); only the
 * layout differs. Optional links sit behind a disclosure that opens by itself
 * when one of them has an error.
 */

import { useState, useTransition } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { Button, Field, INPUT, INPUT_INVALID } from "@/components/karibu/kit";
import { FormAlert, focusFirstInvalid } from "@/components/karibu/auth-form";
import { CsrfRetry } from "@/components/karibu/get-involved/CsrfRetry";
import { useCsrfToken } from "@/components/karibu/get-involved/useCsrfToken";
import {
  Disclosure,
  HomeButton,
  SuccessCard,
  checkEmail,
  checkLinks,
  checkText,
  hasLinkError,
  type FieldErrors,
} from "@/components/karibu/get-involved/form-parts";

const CATEGORIES = [
  { value: "FINTECH", label: "Fintech & Finance Tech" },
  { value: "TECHNICAL", label: "Technical Deep-Dive" },
  { value: "CAREER", label: "Career & Community" },
  { value: "LIVE_DEMO", label: "Live Demo / Build Session" },
  { value: "OTHER", label: "Other" },
];

const CITIES = ["Nairobi", "Mombasa", "Either"];

const CONTROL = `${INPUT} ${INPUT_INVALID}`;

/** Reads one text value from the form. */
function read(form: FormData, key: string): string {
  return (form.get(key) as string | null) ?? "";
}

/** Client-side checks that mirror the API's rules (the form is `noValidate`). */
function validate(form: FormData): FieldErrors {
  return {
    ...checkText([
      { key: "name", value: read(form, "name"), message: "Enter your full name.", min: 2 },
      { key: "topic", value: read(form, "topic"), message: "Give your talk a title of at least 5 characters.", min: 5 },
      { key: "category", value: read(form, "category"), message: "Choose the type of talk." },
      { key: "abstract", value: read(form, "abstract"), message: "Write at least 50 characters about your talk.", min: 50 },
      { key: "bio", value: read(form, "bio"), message: "Write at least 30 characters about yourself.", min: 30 },
    ]),
    ...checkEmail("email", read(form, "email")),
    ...checkLinks({ linkedIn: read(form, "linkedIn"), github: read(form, "github"), portfolio: read(form, "portfolio") }),
  };
}

export function SpeakPanel() {
  const [isPending, startTransition] = useTransition();
  const { token: csrfToken, failed: csrfFailed, retry: retryCsrf } = useCsrfToken();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [linksOpen, setLinksOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  /** Shows errors, opens the disclosure holding a failed field, and moves focus to the first. */
  function showErrors(errors: FieldErrors, formElement: HTMLFormElement) {
    setFieldErrors(errors);
    if (hasLinkError(errors)) setLinksOpen(true);
    if (errors.preferredCity || errors.preferredEvent) setPreferencesOpen(true);
    focusFirstInvalid(formElement);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const clientErrors = validate(form);
    if (Object.keys(clientErrors).length > 0) {
      showErrors(clientErrors, formElement);
      return;
    }

    const data = {
      name: form.get("name") as string,
      email: form.get("email") as string,
      phone: (form.get("phone") as string) || undefined,
      topic: form.get("topic") as string,
      abstract: form.get("abstract") as string,
      bio: form.get("bio") as string,
      category: form.get("category") as string,
      preferredEvent: (form.get("preferredEvent") as string) || undefined,
      preferredCity: (form.get("preferredCity") as string) || undefined,
      linkedIn: (form.get("linkedIn") as string) || undefined,
      github: (form.get("github") as string) || undefined,
      portfolio: (form.get("portfolio") as string) || undefined,
    };

    startTransition(async () => {
      try {
        const res = await fetch("/api/speakers/apply", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify(data),
        });
        const json = await res.json();
        if (!res.ok) {
          if (json.details) showErrors(json.details as FieldErrors, formElement);
          setError(json.error || "Submission failed. Please try again.");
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
      <SuccessCard
        title="Application received"
        message="Thank you for applying to speak at a CCK event. We will review your application and reach out within 2 weeks."
        actions={
          <>
            <Button href="/events">View events</Button>
            <HomeButton />
          </>
        }
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-[1180px] px-5 pb-16 pt-2 md:px-10 [&>*]:max-w-2xl space-y-5">
      <h2 className="font-display text-title font-medium tracking-tight text-ink">Your talk</h2>

      <Field label="Full name" error={fieldErrors.name}>
        {(field) => <input {...field} name="name" type="text" autoComplete="name" required className={CONTROL} />}
      </Field>
      <Field label="Email" error={fieldErrors.email}>
        {(field) => (
          <input {...field} name="email" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" className={CONTROL} />
        )}
      </Field>
      <Field label="Phone (optional)" error={fieldErrors.phone}>
        {(field) => (
          <input {...field} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+254 7XX XXX XXX" className={CONTROL} />
        )}
      </Field>
      <Field label="Talk title" error={fieldErrors.topic}>
        {(field) => (
          <input {...field} name="topic" type="text" required placeholder="e.g. Building a production RAG pipeline with Claude" className={CONTROL} />
        )}
      </Field>
      <Field label="Type of talk" error={fieldErrors.category}>
        {(field) => (
          <select {...field} name="category" required defaultValue="" className={CONTROL}>
            <option value="" disabled>
              Choose a type
            </option>
            {CATEGORIES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Abstract" hint="At least 50 characters. What will people learn, and what will you cover?" error={fieldErrors.abstract}>
        {(field) => <textarea {...field} name="abstract" required rows={5} className={`${CONTROL} resize-none`} />}
      </Field>
      <Field label="Speaker bio" hint="At least 30 characters. Your background and what you build." error={fieldErrors.bio}>
        {(field) => <textarea {...field} name="bio" required rows={4} className={`${CONTROL} resize-none`} />}
      </Field>

      <Disclosure summary="Add your links (optional)" open={linksOpen} onOpenChange={setLinksOpen}>
        <Field label="LinkedIn" error={fieldErrors.linkedIn}>
          {(field) => <input {...field} name="linkedIn" type="url" inputMode="url" placeholder="https://linkedin.com/in/yourname" className={CONTROL} />}
        </Field>
        <Field label="GitHub" error={fieldErrors.github}>
          {(field) => <input {...field} name="github" type="url" inputMode="url" placeholder="https://github.com/yourname" className={CONTROL} />}
        </Field>
        <Field label="Portfolio or website" error={fieldErrors.portfolio}>
          {(field) => <input {...field} name="portfolio" type="url" inputMode="url" placeholder="https://" className={CONTROL} />}
        </Field>
      </Disclosure>

      <Disclosure summary="Where would you like to speak? (optional)" open={preferencesOpen} onOpenChange={setPreferencesOpen}>
        <Field label="Preferred city" error={fieldErrors.preferredCity}>
          {(field) => (
            <select {...field} name="preferredCity" className={CONTROL}>
              <option value="">Any city</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Preferred event type" error={fieldErrors.preferredEvent}>
          {(field) => <input {...field} name="preferredEvent" type="text" placeholder="e.g. Meetup, Workshop, Hackathon" className={CONTROL} />}
        </Field>
      </Disclosure>

      <FormAlert message={error} />
      {csrfFailed && <CsrfRetry onRetry={retryCsrf} />}

      <Button
        type="submit"
        loading={isPending}
        disabled={!csrfToken}
        reason={csrfToken || csrfFailed ? undefined : "Getting the form ready."}
        className="w-full"
      >
        {!isPending && <Send aria-hidden="true" className="size-5" />}
        Send application
      </Button>
      <p className="font-inter text-small text-ink-muted">
        By sending this, you agree to the{" "}
        <Link href="/code-of-conduct" className="-my-3 inline-block py-3 font-semibold text-clay hover:text-clay-dark">
          CCK Code of Conduct
        </Link>
        .
      </p>
    </form>
  );
}
