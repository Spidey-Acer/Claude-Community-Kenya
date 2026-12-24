"use client";

/**
 * IdeaPanel: the "Pitch an idea" form on /get-involved.
 *
 * Same submission contract as the Terminal Noir SubmitIdeaPage (CSRF token,
 * POST /api/ideas/submit, same payload keys, field-level errors); only the
 * layout differs. Optional links sit behind a disclosure that opens by itself
 * when one of them has an error.
 */

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Button, Field, INPUT, INPUT_INVALID } from "@/components/karibu/kit";
import { FormAlert, focusFirstInvalid } from "@/components/karibu/auth-form";
import { CsrfRetry } from "@/components/karibu/get-involved/CsrfRetry";
import { useCsrfToken } from "@/components/karibu/get-involved/useCsrfToken";
import {
  CheckOption,
  ChoiceGroup,
  Disclosure,
  HomeButton,
  SuccessCard,
  checkEmail,
  checkLinks,
  checkText,
  hasLinkError,
  type FieldErrors,
} from "@/components/karibu/get-involved/form-parts";

const STAGES = [
  { value: "IDEA", label: "Idea / Concept" },
  { value: "MVP", label: "MVP Built" },
  { value: "GROWING", label: "Growing / Scaling" },
];

const SEEKING_ROLES = [
  { value: "COFOUNDER", label: "Co-Founder" },
  { value: "DEVELOPER", label: "Developer" },
  { value: "DESIGNER", label: "Designer" },
  { value: "MENTOR", label: "Mentor / Advisor" },
  { value: "FUNDER", label: "Investor / Funder" },
];

const CONTROL = `${INPUT} ${INPUT_INVALID}`;

/** Reads one text value from the form. */
function read(form: FormData, key: string): string {
  return (form.get(key) as string | null) ?? "";
}

/** Client-side checks that mirror the API's rules (the form is `noValidate`). */
function validate(form: FormData, seekingRoles: string[]): FieldErrors {
  const errors: FieldErrors = {
    ...checkText([
      { key: "title", value: read(form, "title"), message: "Enter a project name.", min: 3 },
      { key: "description", value: read(form, "description"), message: "Write at least 50 characters about your idea.", min: 50 },
      { key: "stage", value: read(form, "stage"), message: "Choose the stage your project is at." },
      { key: "contactName", value: read(form, "contactName"), message: "Enter your name.", min: 2 },
    ]),
    ...checkEmail("contactEmail", read(form, "contactEmail")),
    ...checkLinks({ linkedIn: read(form, "linkedIn"), github: read(form, "github"), website: read(form, "website") }),
  };
  if (seekingRoles.length === 0) errors.seekingRoles = "Choose at least one kind of help you are looking for.";
  return errors;
}

export function IdeaPanel() {
  const [isPending, startTransition] = useTransition();
  const { token: csrfToken, failed: csrfFailed, retry: retryCsrf } = useCsrfToken();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [linksOpen, setLinksOpen] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [techStack, setTechStack] = useState<string[]>([]);
  const [techInput, setTechInput] = useState("");

  function toggleRole(role: string) {
    setSelectedRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  }

  function addTech(e: React.KeyboardEvent<HTMLInputElement>) {
    if ((e.key === "Enter" || e.key === ",") && techInput.trim()) {
      e.preventDefault();
      const val = techInput.trim().replace(/,$/, "");
      if (val && !techStack.includes(val)) setTechStack((prev) => [...prev, val]);
      setTechInput("");
    }
  }

  function removeTech(t: string) {
    setTechStack((prev) => prev.filter((x) => x !== t));
  }

  /** Shows errors, opens the links disclosure if one of them failed, and moves focus to the first. */
  function showErrors(errors: FieldErrors, formElement: HTMLFormElement) {
    setFieldErrors(errors);
    if (hasLinkError(errors)) setLinksOpen(true);
    focusFirstInvalid(formElement);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const clientErrors = validate(form, selectedRoles);
    if (Object.keys(clientErrors).length > 0) {
      showErrors(clientErrors, formElement);
      return;
    }

    const data = {
      title: form.get("title") as string,
      description: form.get("description") as string,
      stage: form.get("stage") as string,
      seekingRoles: selectedRoles,
      techStack: techStack.length > 0 ? techStack : undefined,
      timeline: (form.get("timeline") as string) || undefined,
      contactName: form.get("contactName") as string,
      contactEmail: form.get("contactEmail") as string,
      linkedIn: (form.get("linkedIn") as string) || undefined,
      github: (form.get("github") as string) || undefined,
      website: (form.get("website") as string) || undefined,
    };

    startTransition(async () => {
      try {
        const res = await fetch("/api/ideas/submit", {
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
        title="Idea sent"
        message="Your project idea has been received. We will review it and may feature it in the community if approved. Approved ideas are shown in the Showcase."
        actions={
          <>
            <Button href="/showcase?type=project">View projects in the Showcase</Button>
            <HomeButton />
          </>
        }
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-[1180px] px-5 pb-16 pt-2 md:px-10 [&>*]:max-w-2xl space-y-5">
      <h2 className="font-display text-title font-medium tracking-tight text-ink">Your idea</h2>

      <Field label="Project name" error={fieldErrors.title}>
        {(field) => <input {...field} name="title" type="text" required placeholder="Your project or startup name" className={CONTROL} />}
      </Field>
      <Field
        label="Description"
        hint="At least 50 characters. What does it do, what problem does it solve, and who is it for?"
        error={fieldErrors.description}
      >
        {(field) => <textarea {...field} name="description" required rows={5} className={`${CONTROL} resize-none`} />}
      </Field>
      <Field label="Stage" error={fieldErrors.stage}>
        {(field) => (
          <select {...field} name="stage" required defaultValue="" className={CONTROL}>
            <option value="" disabled>
              Choose a stage
            </option>
            {STAGES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
      </Field>

      <ChoiceGroup legend="What help are you looking for?" error={fieldErrors.seekingRoles}>
        {SEEKING_ROLES.map(({ value, label }, index) => (
          <CheckOption
            key={value}
            label={label}
            checked={selectedRoles.includes(value)}
            invalid={index === 0 && Boolean(fieldErrors.seekingRoles)}
            onChange={() => toggleRole(value)}
          />
        ))}
      </ChoiceGroup>

      <Field label="Name" error={fieldErrors.contactName}>
        {(field) => <input {...field} name="contactName" type="text" autoComplete="name" required className={CONTROL} />}
      </Field>
      <Field label="Email" error={fieldErrors.contactEmail}>
        {(field) => (
          <input {...field} name="contactEmail" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" className={CONTROL} />
        )}
      </Field>

      <Disclosure summary="Add your links (optional)" open={linksOpen} onOpenChange={setLinksOpen}>
        <Field label="LinkedIn" error={fieldErrors.linkedIn}>
          {(field) => <input {...field} name="linkedIn" type="url" inputMode="url" placeholder="https://linkedin.com/in/yourname" className={CONTROL} />}
        </Field>
        <Field label="GitHub" error={fieldErrors.github}>
          {(field) => <input {...field} name="github" type="url" inputMode="url" placeholder="https://github.com/yourname" className={CONTROL} />}
        </Field>
        <Field label="Website" error={fieldErrors.website}>
          {(field) => <input {...field} name="website" type="url" inputMode="url" placeholder="https://" className={CONTROL} />}
        </Field>
      </Disclosure>

      <Field label="Tech stack (optional)" hint="Type a technology and press Enter, for example React, Python or Claude API.">
        {(field) => (
          <>
            <input
              {...field}
              type="text"
              enterKeyHint="enter"
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              onKeyDown={addTech}
              className={CONTROL}
            />
            {techStack.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {techStack.map((tech) => (
                  <li key={tech} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-sand-2 bg-paper-alt pl-3 font-inter text-small text-ink-soft">
                    {tech}
                    <button
                      type="button"
                      aria-label={`Remove ${tech}`}
                      onClick={() => removeTech(tech)}
                      className="inline-flex size-11 items-center justify-center text-ink-muted transition-colors hover:text-clay"
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Field>
      <Field label="Target timeline (optional)" error={fieldErrors.timeline}>
        {(field) => <input {...field} name="timeline" type="text" placeholder="e.g. Launch in 3 months" className={CONTROL} />}
      </Field>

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
      <p className="font-inter text-caption text-ink-muted">
        You keep full ownership of your idea. We only share approved ideas publicly.
      </p>
    </form>
  );
}
