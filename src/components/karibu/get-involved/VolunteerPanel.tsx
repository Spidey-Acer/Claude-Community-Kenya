"use client";

/**
 * VolunteerPanel: the volunteer-application form on /get-involved.
 *
 * Same submission contract as the Terminal Noir VolunteerPage (a CSRF token
 * fetched from /api/csrf-token at send time, POST /api/volunteer/apply, same
 * payload keys, field-level errors). Only the layout differs. The API accepts
 * links typed without "https://", so the link fields are not format-checked here.
 *
 * Role source of truth: src/lib/volunteer-roles.ts.
 */

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Button, Field, INPUT, INPUT_INVALID } from "@/components/karibu/kit";
import { FormAlert, focusFirstInvalid } from "@/components/karibu/auth-form";
import {
  CheckOption,
  ChoiceGroup,
  Disclosure,
  HomeButton,
  SuccessCard,
  checkEmail,
  checkText,
  hasLinkError,
  type FieldErrors,
} from "@/components/karibu/get-involved/form-parts";
import { VOLUNTEER_ROLES, VOLUNTEER_CITIES, VOLUNTEER_AVAILABILITY_OPTIONS } from "@/lib/volunteer-roles";

const CONTROL = `${INPUT} ${INPUT_INVALID}`;

/** Help line under a long answer: the rule in words and the static limit (a live count would be re-read on every keystroke). */
function lengthHint(rule: string, max: number): string {
  return `${rule} Up to ${max} characters.`;
}

export function VolunteerPanel() {
  const [isPending, startTransition] = useTransition();
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [linksOpen, setLinksOpen] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [role, setRole] = useState("");
  const [experience, setExperience] = useState("");
  const [availabilitySelections, setAvailabilitySelections] = useState<string[]>([]);
  const [motivation, setMotivation] = useState("");
  const [linkedIn, setLinkedIn] = useState("");
  const [github, setGithub] = useState("");
  const [twitter, setTwitter] = useState("");
  const [portfolio, setPortfolio] = useState("");

  const selectedRole = VOLUNTEER_ROLES.find((option) => option.value === role);

  function toggleAvailability(option: string) {
    setAvailabilitySelections((previous) =>
      previous.includes(option) ? previous.filter((item) => item !== option) : [...previous, option],
    );
  }

  /** Shows errors, opens the links disclosure if one of them failed, and moves focus to the first. */
  function showErrors(errors: FieldErrors, formElement: HTMLFormElement) {
    setFieldErrors(errors);
    if (hasLinkError(errors)) setLinksOpen(true);
    focusFirstInvalid(formElement);
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {
      ...checkText([
        { key: "name", value: name, message: "Enter your name.", min: 2 },
        { key: "experience", value: experience, message: "Write at least 20 characters about your experience.", min: 20 },
        { key: "motivation", value: motivation, message: "Write at least 20 characters about why you want to volunteer.", min: 20 },
      ]),
      ...checkEmail("email", email),
    };
    if (!role) errors.role = "Choose a volunteer role.";
    if (availabilitySelections.length === 0) errors.availability = "Choose at least one time that suits you.";
    return errors;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const formElement = e.currentTarget;
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      showErrors(clientErrors, formElement);
      return;
    }

    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token");
        const { csrfToken } = await csrfRes.json();

        const res = await fetch("/api/volunteer/apply", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-csrf-token": csrfToken ?? "",
          },
          body: JSON.stringify({
            name,
            email,
            phone: phone || undefined,
            city: city || undefined,
            role,
            experience,
            availability: availabilitySelections.join(", "),
            motivation,
            linkedIn: linkedIn || undefined,
            github: github || undefined,
            twitter: twitter || undefined,
            portfolio: portfolio || undefined,
          }),
        });

        const data = await res.json();
        if (!data.success) {
          if (data.details) showErrors(data.details, formElement);
          setError(data.error || "Something went wrong");
          return;
        }

        setSuccess(true);
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  if (success) {
    return (
      <SuccessCard
        title="Application sent"
        message="Thank you for volunteering with Claude Community Kenya. We will review your application and get back to you soon."
        actions={
          <>
            <Button href="https://discord.gg/CkD9QWjsHm" external>
              Join Discord
            </Button>
            <HomeButton />
          </>
        }
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-[1180px] px-5 pb-16 pt-2 md:px-10 [&>*]:max-w-2xl space-y-5">
      <h2 className="font-display text-title font-medium tracking-tight text-ink">About you</h2>

      <Field label="Name" error={fieldErrors.name}>
        {(field) => (
          <input {...field} type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} className={CONTROL} />
        )}
      </Field>
      <Field label="Email" error={fieldErrors.email}>
        {(field) => (
          <input {...field} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className={CONTROL} />
        )}
      </Field>
      <Field label="Phone (optional)" error={fieldErrors.phone}>
        {(field) => (
          <input {...field} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} placeholder="+254 7XX XXX XXX" className={CONTROL} />
        )}
      </Field>
      <Field label="City (optional)" error={fieldErrors.city}>
        {(field) => (
          <select {...field} value={city} onChange={(e) => setCity(e.target.value)} className={CONTROL}>
            <option value="">Select a city</option>
            {VOLUNTEER_CITIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Volunteer role" hint={selectedRole?.description} error={fieldErrors.role}>
        {(field) => (
          <select {...field} value={role} onChange={(e) => setRole(e.target.value)} required className={CONTROL}>
            <option value="" disabled>
              Choose a role
            </option>
            {VOLUNTEER_ROLES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
      </Field>

      <ChoiceGroup legend="When can you help?" error={fieldErrors.availability}>
        {VOLUNTEER_AVAILABILITY_OPTIONS.map((option, index) => (
          <CheckOption
            key={option}
            label={option}
            checked={availabilitySelections.includes(option)}
            invalid={index === 0 && Boolean(fieldErrors.availability)}
            onChange={() => toggleAvailability(option)}
          />
        ))}
      </ChoiceGroup>

      <Field
        label="Relevant experience"
        hint={lengthHint("At least 20 characters. What have you done that prepares you for this role?", 2000)}
        error={fieldErrors.experience}
      >
        {(field) => (
          <textarea {...field} value={experience} onChange={(e) => setExperience(e.target.value)} required maxLength={2000} rows={4} className={`${CONTROL} resize-none`} />
        )}
      </Field>
      <Field
        label="Why volunteer?"
        hint={lengthHint("At least 20 characters. What do you want to get out of it, and why CCK?", 2000)}
        error={fieldErrors.motivation}
      >
        {(field) => (
          <textarea {...field} value={motivation} onChange={(e) => setMotivation(e.target.value)} required maxLength={2000} rows={4} className={`${CONTROL} resize-none`} />
        )}
      </Field>

      <Disclosure summary="Add your links (optional)" open={linksOpen} onOpenChange={setLinksOpen}>
        <Field label="LinkedIn" error={fieldErrors.linkedIn}>
          {(field) => <input {...field} type="url" inputMode="url" value={linkedIn} onChange={(e) => setLinkedIn(e.target.value)} placeholder="linkedin.com/in/yourname" className={CONTROL} />}
        </Field>
        <Field label="GitHub" error={fieldErrors.github}>
          {(field) => <input {...field} type="url" inputMode="url" value={github} onChange={(e) => setGithub(e.target.value)} placeholder="github.com/yourname" className={CONTROL} />}
        </Field>
        <Field label="Twitter / X" error={fieldErrors.twitter}>
          {(field) => <input {...field} type="url" inputMode="url" value={twitter} onChange={(e) => setTwitter(e.target.value)} placeholder="x.com/yourname" className={CONTROL} />}
        </Field>
        <Field label="Portfolio" error={fieldErrors.portfolio}>
          {(field) => <input {...field} type="url" inputMode="url" value={portfolio} onChange={(e) => setPortfolio(e.target.value)} placeholder="yoursite.com" className={CONTROL} />}
        </Field>
      </Disclosure>

      <FormAlert message={error} />

      <Button type="submit" loading={isPending} className="w-full">
        {!isPending && <Send aria-hidden="true" className="size-5" />}
        Send application
      </Button>
    </form>
  );
}
