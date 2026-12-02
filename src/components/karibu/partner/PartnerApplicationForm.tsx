"use client";

/**
 * PartnerApplicationForm: an organisation brings a problem for an upcoming
 * Impact Lab (/impact-lab/partner).
 *
 * Same submission contract as the Get involved panels: CSRF token from
 * useCsrfToken, JSON POST, field-level errors from the route, and uncontrolled
 * inputs so nothing typed is lost when the server rejects a field.
 *
 * Copy rules (Impact Lab partner rules): no Lab dates or venues, because none
 * are promised until a Lab is approved; eligibility is nonprofits, health
 * facilities and local government only.
 */

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle, Loader2, Send } from "lucide-react";
import { BTN_OUTLINE, BTN_PRIMARY, Field, INPUT, INPUT_INVALID, Masthead } from "@/components/karibu/kit";
import { CsrfRetry } from "@/components/karibu/get-involved/CsrfRetry";
import { useCsrfToken } from "@/components/karibu/get-involved/useCsrfToken";
import {
  PARTNER_CITIES,
  PARTNER_HONEYPOT_FIELD,
  PARTNER_LIMITS,
  PARTNER_ORG_TYPES,
  PARTNER_ORG_TYPE_LABELS,
} from "@/lib/impact-lab/partner-application";

const WRAP = "mx-auto max-w-[880px] px-6 md:px-10";
const CONTROL = `${INPUT} ${INPUT_INVALID}`;
const CARD = "rounded-2xl border border-sand bg-paper-card p-6";
const CARD_TITLE = "mb-5 font-newsreader text-[20px] text-ink";
const GROUP_LABEL = "mb-1.5 block font-inter text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted";
const OPTION =
  "flex cursor-pointer items-start gap-3 rounded-lg border border-sand-2 p-3 transition-colors hover:border-clay/50 has-[:checked]:border-clay has-[:checked]:bg-clay/5";

const ORG_TYPE_HINTS: Record<(typeof PARTNER_ORG_TYPES)[number], string> = {
  NONPROFIT: "Registered NGOs, CBOs, faith-based and community groups",
  HOSPITAL: "Public, mission and nonprofit hospitals, clinics and health centres",
  LOCAL_GOVERNMENT: "County departments, sub-county and ward offices",
};

const EXAMPLES = [
  "Outpatients wait for hours and nobody can see the queue until it is out the door",
  "Medicine stock-outs are found only when a patient is turned away",
  "Water and waste complaints sit in a paper log that no one adds up",
  "Field officers record visits in notebooks, so no one can see the whole picture",
];

const NEXT_STEPS = [
  "We read every submission ourselves.",
  "Each Lab works on one partner's problem, so we shortlist and contact organisations by email.",
  "Each Lab is co-hosted as Claude Community x your organisation.",
  "Sending this does not commit you to anything.",
];

type FieldErrors = Record<string, string>;

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function RadioGroupError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 font-inter text-xs text-error">
      {message}
    </p>
  );
}

export function PartnerApplicationForm() {
  const [isPending, startTransition] = useTransition();
  const { token: csrfToken, failed: csrfFailed, retry: retryCsrf } = useCsrfToken();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);
    const payload = {
      orgName: text(form, "orgName"),
      orgType: text(form, "orgType"),
      contactName: text(form, "contactName"),
      email: text(form, "email"),
      phone: text(form, "phone"),
      problemTitle: text(form, "problemTitle"),
      problem: text(form, "problem"),
      affected: text(form, "affected"),
      dataAvailable: text(form, "dataAvailable"),
      preferredCity: text(form, "preferredCity"),
      [PARTNER_HONEYPOT_FIELD]: text(form, PARTNER_HONEYPOT_FIELD),
    };

    startTransition(async () => {
      try {
        const response = await fetch("/api/impact-lab/partners", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify(payload),
        });
        const json: { error?: string; details?: FieldErrors } = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (json.details) setFieldErrors(json.details);
          setError(json.error || "Something went wrong. Please try again.");
          return;
        }
        setSubmitted(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch {
        setError("Network error. Please check your connection and try again.");
      }
    });
  }

  if (submitted) {
    return (
      <section className={`${WRAP} py-24`} aria-label="Problem received">
        <div className="rounded-2xl border border-sand bg-paper-card px-4 py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-clay/10 text-clay">
            <CheckCircle className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mb-2 font-newsreader text-[26px] text-ink">Thank you, we have your problem</h1>
          <p className="mx-auto mb-6 max-w-md font-inter text-sm text-ink-soft">
            We read every submission. If it fits an upcoming Impact Lab, we&apos;ll reach out by email to talk it through.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/reports" className={BTN_PRIMARY}>
              See past Labs
            </Link>
            <Link href="/" className={BTN_OUTLINE}>
              Back to home
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className={`${WRAP} pb-6 pt-16`} aria-label="Impact Lab partners">
        <Masthead
          flush
          eyebrow="Impact Lab partners"
          title={
            <>
              Bring a real problem to an <span className="italic text-clay">upcoming Impact Lab.</span>
            </>
          }
          lead="At an Impact Lab, Kenyan builders use Claude to work on one partner organisation's real problem. If you run a nonprofit, a health facility or a county office and something is slowing your work down, tell us about it."
        />
      </section>

      <section className={`${WRAP} pb-4`} aria-labelledby="partner-examples-title">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className={CARD}>
            <h2 id="partner-examples-title" className="mb-3 font-newsreader text-[18px] text-ink">
              Problems that work well
            </h2>
            <ul className="space-y-2 font-inter text-sm text-ink-soft">
              {EXAMPLES.map((example) => (
                <li key={example} className="flex gap-2">
                  <span aria-hidden="true" className="text-clay">
                    •
                  </span>
                  {example}
                </li>
              ))}
            </ul>
          </div>
          <div className={CARD}>
            <h2 className="mb-3 font-newsreader text-[18px] text-ink">What happens next</h2>
            <ul className="space-y-2 font-inter text-sm text-ink-soft">
              {NEXT_STEPS.map((step) => (
                <li key={step} className="flex gap-2">
                  <span aria-hidden="true" className="text-clay">
                    •
                  </span>
                  {step}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className={`${WRAP} py-10`} aria-label="Partner application form">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Honeypot: hidden from people and assistive tech, filled only by bots. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="partner-website">Leave this empty</label>
            <input id="partner-website" name={PARTNER_HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" />
          </div>

          <div className={CARD}>
            <h2 className={CARD_TITLE}>Your organisation</h2>
            <div className="space-y-4">
              <Field label="Organisation name" error={fieldErrors.orgName}>
                {(fieldProps) => (
                  <input
                    {...fieldProps}
                    name="orgName"
                    type="text"
                    autoComplete="organization"
                    required
                    maxLength={PARTNER_LIMITS.orgName}
                    className={CONTROL}
                  />
                )}
              </Field>

              <div>
                <p id="partner-orgtype-label" className={GROUP_LABEL}>
                  Type of organisation
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="partner-orgtype-label"
                  aria-describedby={fieldErrors.orgType ? "partner-orgtype-error" : undefined}
                  className="grid grid-cols-1 gap-2"
                >
                  {PARTNER_ORG_TYPES.map((value) => (
                    <label key={value} className={OPTION}>
                      <input type="radio" name="orgType" value={value} required className="mt-0.5 accent-[var(--clay)]" />
                      <div>
                        <div className="font-inter text-sm font-semibold text-ink">{PARTNER_ORG_TYPE_LABELS[value]}</div>
                        <div className="mt-0.5 font-inter text-xs text-ink-muted">{ORG_TYPE_HINTS[value]}</div>
                      </div>
                    </label>
                  ))}
                </div>
                <RadioGroupError id="partner-orgtype-error" message={fieldErrors.orgType} />
                <p className="mt-2 font-inter text-xs text-ink-muted">
                  Impact Labs partner with nonprofits, health facilities and local government only.
                </p>
              </div>
            </div>
          </div>

          <div className={CARD}>
            <h2 className={CARD_TITLE}>The problem</h2>
            <div className="space-y-4">
              <Field label="Give it a short title" error={fieldErrors.problemTitle}>
                {(fieldProps) => (
                  <input
                    {...fieldProps}
                    name="problemTitle"
                    type="text"
                    required
                    maxLength={PARTNER_LIMITS.problemTitle}
                    className={CONTROL}
                    placeholder="e.g. Nobody can see the outpatient queue"
                  />
                )}
              </Field>
              <Field
                label="What is the problem?"
                hint="What happens today, and why it matters. At least 80 characters."
                error={fieldErrors.problem}
              >
                {(fieldProps) => (
                  <textarea
                    {...fieldProps}
                    name="problem"
                    required
                    rows={5}
                    maxLength={PARTNER_LIMITS.problem}
                    className={`${CONTROL} resize-y`}
                  />
                )}
              </Field>
              <Field
                label="Who is affected?"
                hint="The people this touches, and roughly how many."
                error={fieldErrors.affected}
              >
                {(fieldProps) => (
                  <textarea
                    {...fieldProps}
                    name="affected"
                    required
                    rows={3}
                    maxLength={PARTNER_LIMITS.affected}
                    className={`${CONTROL} resize-y`}
                  />
                )}
              </Field>
              <Field
                label="What data or records exist?"
                hint="Describe them (spreadsheets, paper registers, a system you use). Please don't paste names, patient records or any personal data."
                error={fieldErrors.dataAvailable}
              >
                {(fieldProps) => (
                  <textarea
                    {...fieldProps}
                    name="dataAvailable"
                    required
                    rows={3}
                    maxLength={PARTNER_LIMITS.dataAvailable}
                    className={`${CONTROL} resize-y`}
                  />
                )}
              </Field>

              <div>
                <p id="partner-city-label" className={GROUP_LABEL}>
                  Preferred city
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="partner-city-label"
                  aria-describedby={fieldErrors.preferredCity ? "partner-city-error" : undefined}
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {PARTNER_CITIES.map((city) => (
                    <label key={city} className={`${OPTION} items-center`}>
                      <input type="radio" name="preferredCity" value={city} required className="accent-[var(--clay)]" />
                      <span className="font-inter text-sm font-semibold text-ink">{city === "Any" ? "Any city" : city}</span>
                    </label>
                  ))}
                </div>
                <RadioGroupError id="partner-city-error" message={fieldErrors.preferredCity} />
              </div>
            </div>
          </div>

          <div className={CARD}>
            <h2 className={CARD_TITLE}>Who should we talk to?</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Contact name" error={fieldErrors.contactName}>
                {(fieldProps) => (
                  <input
                    {...fieldProps}
                    name="contactName"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={PARTNER_LIMITS.contactName}
                    className={CONTROL}
                  />
                )}
              </Field>
              <Field label="Work email" error={fieldErrors.email}>
                {(fieldProps) => (
                  <input
                    {...fieldProps}
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    className={CONTROL}
                    placeholder="you@organisation.org"
                  />
                )}
              </Field>
              <Field label="Work phone (optional)" error={fieldErrors.phone}>
                {(fieldProps) => (
                  <input
                    {...fieldProps}
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={PARTNER_LIMITS.phone}
                    className={CONTROL}
                    placeholder="+254 ..."
                  />
                )}
              </Field>
            </div>
            <p className="mt-4 font-inter text-xs text-ink-muted">
              We use these details only to follow up on this submission. Nothing you send here is published.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-error/30 bg-error/10 p-4 font-inter text-sm text-error"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}

          {csrfFailed && <CsrfRetry onRetry={retryCsrf} />}

          <button
            type="submit"
            disabled={isPending || !csrfToken}
            className={`${BTN_PRIMARY} w-full disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Sending...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" /> Send our problem
              </>
            )}
          </button>
        </form>
      </section>
    </>
  );
}
