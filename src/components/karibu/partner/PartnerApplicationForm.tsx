"use client";

/**
 * PartnerApplicationForm: an organisation brings a problem for an Impact Lab
 * (/impact-lab/partner). Posts JSON to /api/impact-lab/partners with the CSRF
 * token from useCsrfToken.
 *
 * Built from the Get involved forms kit: `noValidate` with client checks that
 * mirror the server's rules, errors next to their field, focus moved to the
 * first invalid control, and uncontrolled inputs so nothing typed is lost when
 * the server rejects a field. Limits come from the shared contract module.
 */

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Button, Field, INPUT, INPUT_INVALID } from "@/components/karibu/kit";
import { FormAlert } from "@/components/karibu/auth-form";
import { CsrfRetry } from "@/components/karibu/get-involved/CsrfRetry";
import { useCsrfToken } from "@/components/karibu/get-involved/useCsrfToken";
import {
  ChoiceGroup,
  HomeButton,
  SuccessCard,
  checkEmail,
  checkText,
  type FieldErrors,
} from "@/components/karibu/get-involved/form-parts";
import {
  PARTNER_AVAILABILITY,
  PARTNER_AVAILABILITY_LABELS,
  PARTNER_COMPANY_HINT,
  PARTNER_CONSENT_TEXT,
  PARTNER_HONEYPOT_FIELD,
  PARTNER_LIMITS,
  PARTNER_RECEIVED_MESSAGE,
  PARTNER_SECTORS,
  PARTNER_SECTOR_LABELS,
} from "@/lib/impact-lab/partner-application";

const CONTROL = `${INPUT} ${INPUT_INVALID}`;
const OPTION =
  "flex min-h-11 cursor-pointer items-start gap-3 rounded-ctl border border-sand-2 bg-paper px-3 py-2 font-inter text-body text-ink transition-colors has-[:checked]:border-clay has-[:checked]:bg-clay/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-clay motion-reduce:transition-none";

/** Reads one text value from the form. */
function read(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

/** Client checks that mirror the API's rules; the server stays the authority. */
function validate(form: FormData): FieldErrors {
  const errors: FieldErrors = {
    ...checkText([
      { key: "orgName", value: read(form, "orgName"), message: "Enter your organisation's name.", min: PARTNER_LIMITS.orgName.min },
      { key: "sector", value: read(form, "sector"), message: "Choose the kind of organisation." },
      { key: "contactName", value: read(form, "contactName"), message: "Enter a contact name.", min: PARTNER_LIMITS.contactName.min },
      { key: "role", value: read(form, "role"), message: "Enter your role.", min: PARTNER_LIMITS.role.min },
      {
        key: "problem",
        value: read(form, "problem").trim(),
        message: `Describe the problem in at least ${PARTNER_LIMITS.problem.min} characters.`,
        min: PARTNER_LIMITS.problem.min,
      },
      {
        key: "dataAvailable",
        value: read(form, "dataAvailable").trim(),
        message: 'Tell us what data you could share. "None yet" is fine.',
        min: PARTNER_LIMITS.dataAvailable.min,
      },
      { key: "availability", value: read(form, "availability"), message: "Choose when you could join a few working calls." },
    ]),
    ...checkEmail("email", read(form, "email")),
  };
  if (form.get("consent") !== "on") errors.consent = "Tick the box to agree, or we cannot keep your details.";
  return errors;
}

/**
 * Moves focus to the first invalid control once React has painted the errors.
 * Radios cannot carry aria-invalid (the ChoiceGroup's error is announced
 * through its fieldset), so the first radio of a failing group is marked with
 * data-invalid instead; one selector keeps document order.
 */
function focusFirstError(form: HTMLFormElement): void {
  requestAnimationFrame(() => {
    form.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.focus();
  });
}

/** One radio row inside a ChoiceGroup; the first row of a failing group takes focus. */
function RadioOption({
  name,
  value,
  label,
  hint,
  invalid,
}: {
  name: string;
  value: string;
  label: string;
  hint?: string;
  invalid?: boolean;
}) {
  return (
    <label className={OPTION}>
      <input
        type="radio"
        name={name}
        value={value}
        data-invalid={invalid ? true : undefined}
        className="mt-0.5 size-5 shrink-0 accent-[var(--clay)]"
      />
      <span className="flex flex-col">
        <span>{label}</span>
        {hint && <span className="font-inter text-small text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function PartnerApplicationForm() {
  const [isPending, startTransition] = useTransition();
  const { token: csrfToken, failed: csrfFailed, retry: retryCsrf } = useCsrfToken();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function showErrors(errors: FieldErrors, formElement: HTMLFormElement) {
    setFieldErrors(errors);
    focusFirstError(formElement);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const clientErrors = validate(form);
    if (Object.keys(clientErrors).length > 0) {
      showErrors(clientErrors, formElement);
      return;
    }

    const payload = {
      orgName: read(form, "orgName"),
      sector: read(form, "sector"),
      contactName: read(form, "contactName"),
      role: read(form, "role"),
      email: read(form, "email"),
      phone: read(form, "phone"),
      problem: read(form, "problem"),
      dataAvailable: read(form, "dataAvailable"),
      availability: read(form, "availability"),
      consent: true,
      [PARTNER_HONEYPOT_FIELD]: read(form, PARTNER_HONEYPOT_FIELD),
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
          if (json.details) showErrors(json.details, formElement);
          setError(json.error || "Something went wrong. Please try again.");
          return;
        }
        setSubmitted(true);
      } catch {
        setError("Network error. Please check your connection and try again.");
      }
    });
  }

  if (submitted) {
    return <SuccessCard title="Problem received" message={PARTNER_RECEIVED_MESSAGE} actions={<HomeButton />} />;
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-card border border-sand bg-paper-card p-5 sm:p-6">
      {/* Honeypot: hidden from people and assistive tech, filled only by bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="partner-website">Leave this empty</label>
        <input id="partner-website" name={PARTNER_HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <Field label="Organisation name" error={fieldErrors.orgName}>
        {(field) => (
          <input {...field} name="orgName" type="text" autoComplete="organization" maxLength={PARTNER_LIMITS.orgName.max} className={CONTROL} />
        )}
      </Field>

      <ChoiceGroup legend="What kind of organisation is it?" error={fieldErrors.sector}>
        {PARTNER_SECTORS.map((sector, index) => (
          <RadioOption
            key={sector}
            name="sector"
            value={sector}
            label={PARTNER_SECTOR_LABELS[sector]}
            hint={sector === "COMPANY_SOCIAL_ENTERPRISE" ? PARTNER_COMPANY_HINT : undefined}
            invalid={index === 0 && Boolean(fieldErrors.sector)}
          />
        ))}
      </ChoiceGroup>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" error={fieldErrors.contactName}>
          {(field) => (
            <input {...field} name="contactName" type="text" autoComplete="name" maxLength={PARTNER_LIMITS.contactName.max} className={CONTROL} />
          )}
        </Field>
        <Field label="Your role" error={fieldErrors.role}>
          {(field) => (
            <input {...field} name="role" type="text" autoComplete="organization-title" maxLength={PARTNER_LIMITS.role.max} className={CONTROL} />
          )}
        </Field>
        <Field label="Work email" error={fieldErrors.email}>
          {(field) => (
            <input
              {...field}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={PARTNER_LIMITS.email.max}
              placeholder="you@organisation.org"
              className={CONTROL}
            />
          )}
        </Field>
        <Field label="Phone (optional)" error={fieldErrors.phone}>
          {(field) => (
            <input {...field} name="phone" type="tel" autoComplete="tel" maxLength={PARTNER_LIMITS.phone.max} placeholder="+254 ..." className={CONTROL} />
          )}
        </Field>
      </div>

      <Field
        label="The problem, in your words"
        hint="What happens today, and who feels it? At least 80 characters."
        error={fieldErrors.problem}
      >
        {(field) => (
          <textarea {...field} name="problem" rows={6} maxLength={PARTNER_LIMITS.problem.max} className={`${CONTROL} resize-y`} />
        )}
      </Field>

      <Field
        label="Data you could share"
        hint='Describe it: spreadsheets, paper registers, a system you use. No names or patient records. "None yet" is fine.'
        error={fieldErrors.dataAvailable}
      >
        {(field) => (
          <textarea {...field} name="dataAvailable" rows={3} maxLength={PARTNER_LIMITS.dataAvailable.max} className={`${CONTROL} resize-y`} />
        )}
      </Field>

      <ChoiceGroup legend="When could you join a few working calls?" error={fieldErrors.availability}>
        {PARTNER_AVAILABILITY.map((value, index) => (
          <RadioOption
            key={value}
            name="availability"
            value={value}
            label={PARTNER_AVAILABILITY_LABELS[value]}
            invalid={index === 0 && Boolean(fieldErrors.availability)}
          />
        ))}
      </ChoiceGroup>

      <div>
        <label className="flex cursor-pointer items-start gap-3 font-inter text-small text-ink-soft">
          <input
            type="checkbox"
            name="consent"
            aria-invalid={fieldErrors.consent ? true : undefined}
            aria-describedby={fieldErrors.consent ? "partner-consent-error" : undefined}
            className="mt-0.5 size-5 shrink-0 accent-[var(--clay)]"
          />
          <span>{PARTNER_CONSENT_TEXT}</span>
        </label>
        {fieldErrors.consent && (
          <p id="partner-consent-error" role="alert" className="mt-1 font-inter text-small text-error">
            {fieldErrors.consent}
          </p>
        )}
      </div>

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
        Send the problem
      </Button>
    </form>
  );
}
