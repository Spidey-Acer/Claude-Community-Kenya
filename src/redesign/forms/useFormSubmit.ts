"use client";

import { useState } from "react";
import { useErrorModal } from "@/redesign/states/ErrorModalProvider";
import { announceAuth } from "@/redesign/auth/stage/events";

export type Validator<T> = (values: T) => Record<string, string>;

/**
 * Small form helper: validates, submits through the given real API call (see lib/real-api.ts), and routes every failure
 * to the friendly error modal (validation, submit failure, offline, rate limit, session expired).
 */
export function useFormSubmit<T extends Record<string, unknown>>(form: string, validate: Validator<T>, send: (v: T) => Promise<unknown>) {
  const { show, showError } = useErrorModal();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function run(values: T) {
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length) {
      announceAuth("error");
      show("validation", { details: Object.values(errs) });
      return;
    }
    setPending(true);
    announceAuth("pending");
    try {
      await send(values);
      announceAuth("success");
      setDone(true);
    } catch (err) {
      announceAuth("error");
      showError(err, { onRetry: () => run(values) });
    } finally {
      setPending(false);
    }
  }

  return { errors, pending, done, setDone, run, setErrors };
}

export const isEmail = (v: unknown) => typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
