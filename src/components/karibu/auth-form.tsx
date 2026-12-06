/**
 * Small helpers shared by the sign-in family of forms: where a failed submit
 * sends focus, a basic email check (these forms use `noValidate`, so the
 * browser's own pop-up bubbles never show), and the form-level error line.
 */

/** Moves focus to the first control Field marked `aria-invalid`, once React has painted the errors. */
export function focusFirstInvalid(form: HTMLFormElement): void {
  requestAnimationFrame(() => {
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}

/** True for `name@host`. The server does the strict check; this only catches typos. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(value);
}

/** The line under the fields for errors that belong to the whole form (server answers, network). */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="font-inter text-small text-error">
      {message}
    </p>
  );
}
