"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@heroui/button";
import { Checkbox } from "@heroui/checkbox";
import { Link as HeroLink } from "@heroui/link";
import { Input } from "@heroui/input";
import { SuccessPanel } from "@/redesign/forms/Fields";
import { isEmail, useFormSubmit } from "@/redesign/forms/useFormSubmit";
import { realForgotPassword, realResetPassword, realSignIn, realSignUp } from "@/redesign/lib/real-api";
import { toast } from "@/redesign/states/Toast";
import { cn } from "@/redesign/lib/format";
import { afterSignInPath } from "@/redesign/lib/safe-callback";
import { ClaudeThinking } from "@/redesign/ui/ClaudeThinking";
import { announceAuth, celebrationPause } from "./stage/events";

const inputClass = {
  label: "text-[13px] font-medium text-ink",
  inputWrapper: "h-12 rounded-xl border border-sand-2 bg-paper-card shadow-none group-data-[focus=true]:border-clay data-[hover=true]:border-ink-muted group-data-[invalid=true]:border-error",
  input: "text-[15px] text-ink placeholder:text-ink-muted",
  errorMessage: "text-[13px] font-medium text-error",
  description: "text-[13px] text-ink-muted",
};

export function Field(props: { label: string; name: string; type?: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string; hint?: string }) {
  return (
    <Input
      label={props.label}
      labelPlacement="outside"
      placeholder=" "
      name={props.name}
      type={props.type ?? "text"}
      value={props.value}
      onValueChange={props.onChange}
      autoComplete={props.autoComplete}
      isInvalid={Boolean(props.error)}
      errorMessage={props.error}
      description={props.hint}
      variant="bordered"
      classNames={inputClass}
    />
  );
}

function EyeIcon({ off }: { off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 12s3.6-7 9.5-7 9.5 7 9.5 7-3.6 7-9.5 7-9.5-7-9.5-7z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 19.5 20 4.5" />}
    </svg>
  );
}

export function PasswordField({ label, name, value, onChange, error, autoComplete, meter }: { label: string; name: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string; meter?: boolean }) {
  const [show, setShow] = useState(false);
  const score = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  const words = ["Too short", "Weak", "Okay", "Good", "Strong"];
  return (
    <div className="space-y-2">
      <Input
        label={label}
        labelPlacement="outside"
        placeholder=" "
        name={name}
        type={show ? "text" : "password"}
        value={value}
        onValueChange={onChange}
        autoComplete={autoComplete}
        isInvalid={Boolean(error)}
        errorMessage={error}
        variant="bordered"
        classNames={inputClass}
        endContent={
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-pressed={show}
            aria-label={show ? "Hide password" : "Show password"}
            className="rounded-md p-1 text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-clay"
          >
            <EyeIcon off={!show} />
          </button>
        }
      />
      {meter && value && (
        <div aria-live="polite">
          <div className="flex gap-1" aria-hidden="true">{[0, 1, 2, 3].map((i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < score ? (score < 2 ? "bg-error" : score < 4 ? "bg-clay-light" : "bg-clay") : "bg-sand")} />)}</div>
          <p className="mt-1 text-xs text-ink-muted">Password strength: {words[score]}</p>
        </div>
      )}
    </div>
  );
}

/**
 * HeroUI submit button. While submitting it swaps the default spinner for ClaudeThinking and
 * shows a plain-English progress label. Both labels share one grid cell, so the width never moves.
 */
export function Submit({ pending, children, loadingLabel }: { pending: boolean; children: ReactNode; loadingLabel: string }) {
  return (
    <Button
      type="submit"
      isLoading={pending}
      spinner={<ClaudeThinking label={loadingLabel} showLabel={false} tone="inherit" />}
      radius="lg"
      aria-busy={pending || undefined}
      className="h-12 w-full rounded-xl bg-clay text-[15px] font-medium text-[#fbf7f0] data-[hover=true]:bg-clay-dark data-[hover=true]:opacity-100 data-[loading=true]:opacity-100 data-[disabled=true]:opacity-100"
    >
      <span className="grid">
        <span className={cn("col-start-1 row-start-1", pending && "invisible")}>{children}</span>
        <span aria-hidden="true" className={cn("cck-think-label col-start-1 row-start-1 text-[14px] font-normal text-[#fbf7f0]", !pending && "invisible")}>{loadingLabel}</span>
      </span>
    </Button>
  );
}

export function FormCard({ children }: { children: ReactNode }) {
  // The framed auth shell is the card. Forms sit directly on that surface, as in the reference.
  return <div>{children}</div>;
}

// Only a same-site relative callbackUrl is followed; anything else falls back to /dashboard.
const callback = () => (typeof window === "undefined" ? "/dashboard" : afterSignInPath(new URLSearchParams(window.location.search).get("callbackUrl"), window.location.origin));

export function LoginForm() {
  const router = useRouter();
  const [v, setV] = useState({ email: "", password: "", remember: true });
  const { errors, pending, run } = useFormSubmit<typeof v>(
    "login",
    (x): Record<string, string> => {
      const e: Record<string, string> = {};
      if (!isEmail(x.email)) e.email = "Enter the email you signed up with.";
      if (!x.password) e.password = "Enter your password.";
      return e;
    },
    async (x) => {
      await realSignIn(x.email, x.password);
      announceAuth("success");
      toast({ tone: "success", title: "Welcome back", text: "You are signed in." });
      await celebrationPause();
      router.push(callback());
    },
  );
  return (
    <FormCard><form noValidate onSubmit={(e) => { e.preventDefault(); run(v); }} className="space-y-5">
      <Field label="Email" name="email" type="email" autoComplete="email" value={v.email} onChange={(t) => setV({ ...v, email: t })} error={errors.email} />
      <PasswordField label="Password" name="password" autoComplete="current-password" value={v.password} onChange={(p) => setV({ ...v, password: p })} error={errors.password} />
      <div className="flex items-center justify-between text-sm">
        <Checkbox isSelected={v.remember} onValueChange={(c) => setV({ ...v, remember: c })} size="sm" classNames={{ label: "text-sm text-ink-muted", wrapper: "after:bg-clay before:border-sand-2" }}>Remember me</Checkbox>
        <HeroLink as={Link} href="/forgot-password" className="text-sm font-medium text-clay" underline="hover">Forgot your password?</HeroLink>
      </div>
      <Submit pending={pending} loadingLabel="Signing you in...">Log in</Submit>
    </form></FormCard>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [v, setV] = useState({ name: "", email: "", password: "", agree: false });
  const { errors, pending, run } = useFormSubmit<typeof v>(
    "signup",
    (x): Record<string, string> => {
      const e: Record<string, string> = {};
      if (!x.name.trim()) e.name = "Tell us what to call you.";
      if (!isEmail(x.email)) e.email = "Enter an email address like you@example.com.";
      if (x.password.length < 8) e.password = "Use at least 8 characters.";
      if (!x.agree) e.agree = "Tick the box to agree to the Code of Conduct.";
      return e;
    },
    async (x) => {
      await realSignUp(x);
      announceAuth("success");
      await celebrationPause();
      // The email stays out of the URL. The verify page shows a generic "check your inbox" message.
      router.push("/verify-email");
    },
  );
  return (
    <FormCard><form noValidate onSubmit={(e) => { e.preventDefault(); run(v); }} className="space-y-5">
      <Field label="Full name" name="name" autoComplete="name" value={v.name} onChange={(t) => setV({ ...v, name: t })} error={errors.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" value={v.email} onChange={(t) => setV({ ...v, email: t })} error={errors.email} />
      <PasswordField meter label="Password" name="password" autoComplete="new-password" value={v.password} onChange={(p) => setV({ ...v, password: p })} error={errors.password} />
      <div>
        <Checkbox isSelected={v.agree} onValueChange={(c) => setV({ ...v, agree: c })} isInvalid={Boolean(errors.agree)} size="sm" classNames={{ label: "text-sm text-ink-soft", wrapper: "after:bg-clay before:border-sand-2" }}>
          I agree to the <HeroLink as={Link} href="/code-of-conduct" className="text-sm font-medium text-clay" underline="always">Code of Conduct</HeroLink>.
        </Checkbox>
        {errors.agree && <p className="mt-1.5 text-[13px] font-medium text-error" role="alert">{errors.agree}</p>}
      </div>
      <Submit pending={pending} loadingLabel="Creating your account...">Create an account</Submit>
    </form></FormCard>
  );
}

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const { errors, pending, done, run } = useFormSubmit<{ email: string }>("forgot-password", (x): Record<string, string> => (isEmail(x.email) ? {} : { email: "Enter the email you signed up with." }), async (x) => { await realForgotPassword(x.email); });
  if (done) return <SuccessPanel title="Check your inbox.">If an account exists for <strong className="text-ink">{email}</strong>, a reset link is on its way. It works for one hour.</SuccessPanel>;
  return (
    <FormCard><form noValidate onSubmit={(e) => { e.preventDefault(); run({ email }); }} className="space-y-5">
      <Field label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(t) => setEmail(t)} error={errors.email} hint="We will send a link to reset your password." />
      <Submit pending={pending} loadingLabel="Sending your link...">Send reset link</Submit>
    </form></FormCard>
  );
}

export function ResetForm() {
  const [v, setV] = useState({ password: "", confirm: "" });
  const { errors, pending, done, run } = useFormSubmit<typeof v>("reset-password", (x): Record<string, string> => {
    const e: Record<string, string> = {};
    if (x.password.length < 8) e.password = "Use at least 8 characters.";
    if (x.confirm !== x.password) e.confirm = "The two passwords do not match.";
    return e;
  }, async (x) => { await realResetPassword(x.password); });
  if (done) return <SuccessPanel title="Password updated."><p>You can sign in with your new password now.</p><Link href="/login" className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-7 text-[13px] font-medium uppercase text-paper-card">Sign in</Link></SuccessPanel>;
  return (
    <FormCard><form noValidate onSubmit={(e) => { e.preventDefault(); run(v); }} className="space-y-5">
      <PasswordField meter label="New password" name="password" autoComplete="new-password" value={v.password} onChange={(p) => setV({ ...v, password: p })} error={errors.password} />
      <PasswordField label="Confirm new password" name="confirm" autoComplete="new-password" value={v.confirm} onChange={(p) => setV({ ...v, confirm: p })} error={errors.confirm} />
      <Submit pending={pending} loadingLabel="Updating your password...">Update password</Submit>
    </form></FormCard>
  );
}
