"use client";

import { useState } from "react";
import { FormCard, SelectField, SubmitButton, SuccessPanel, TextArea, TextField } from "./Fields";
import { isEmail, useFormSubmit } from "./useFormSubmit";
import { useMember } from "@/redesign/lib/session-client";
import { cn } from "@/redesign/lib/format";
import { realContactMessage } from "@/redesign/lib/real-api";

const faces = [
  { v: 1, label: "Not good", emoji: "😞" },
  { v: 2, label: "Could be better", emoji: "😕" },
  { v: 3, label: "Okay", emoji: "😐" },
  { v: 4, label: "Good", emoji: "🙂" },
  { v: 5, label: "Loved it", emoji: "😍" },
];

type V = { about: string; rating: number; good: string; better: string; email: string };

/** A light, quick feedback form, deliberately separate from "Pitch an idea". */
export function FeedbackForm() {
  const m = useMember();
  const [v, setV] = useState<V>({ about: "A recent event", rating: 0, good: "", better: "", email: m?.email ?? "" });
  const mName = m ? `${m.firstName} ${m.lastName}`.trim() : "";
  const { errors, pending, done, setDone, run } = useFormSubmit<V>("feedback", (x): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!x.rating) e.rating = "Pick how it felt, from 1 to 5.";
    if (!isEmail(x.email)) e.email = "Enter an email address like you@example.com so we can reply.";
    if (x.good.trim().length + x.better.trim().length < 10) e.better = "Write at least a sentence about what worked or what to change.";
    return e;
  }, (x) => realContactMessage({
    name: mName.length >= 2 ? mName : "Anonymous member",
    email: x.email.trim(),
    subject: `Feedback: ${x.about}`,
    message: [`Rating: ${x.rating} of 5`, x.good.trim() && `What worked: ${x.good.trim()}`, x.better.trim() && `What should change: ${x.better.trim()}`].filter(Boolean).join("\n\n"),
  }));
  if (done) return <SuccessPanel title="Thank you for the feedback." onReset={() => { setDone(false); setV({ ...v, rating: 0, good: "", better: "" }); }}>Every note is read by an organiser. It shapes the next event.</SuccessPanel>;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); run(v); }} className="space-y-6">
      <FormCard title="Quick feedback">
        <SelectField label="This is about" name="about" options={["A recent event", "The website", "The WhatsApp or Discord", "Something else"]} value={v.about} onChange={(e) => setV({ ...v, about: e.target.value })} />
        <fieldset>
          <legend className="mb-3 text-sm font-semibold text-ink">How did it feel?</legend>
          <div className="grid grid-cols-5 gap-2">
            {faces.map((f) => (
              <label key={f.v} className={cn("flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-[1.5px] p-3 text-center transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-clay/25", v.rating === f.v ? "border-clay bg-clay/[0.07]" : "border-sand-2 bg-paper hover:border-ink-faint")}>
                <input type="radio" name="rating" value={f.v} checked={v.rating === f.v} onChange={() => setV({ ...v, rating: f.v })} className="sr-only" />
                <span aria-hidden="true" className="text-3xl">{f.emoji}</span>
                <span className="text-[11px] font-semibold leading-tight text-ink-soft">{f.label}</span>
              </label>
            ))}
          </div>
          {errors.rating && <p className="mt-2 text-sm font-medium text-error">{errors.rating}</p>}
        </fieldset>
        <TextArea label="What worked?" name="good" optional rows={3} value={v.good} onChange={(e) => setV({ ...v, good: e.target.value })} />
        <TextArea label="What should we change?" name="better" optional rows={3} value={v.better} onChange={(e) => setV({ ...v, better: e.target.value })} />
        <TextField label="Email, so we can reply" name="email" type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} error={errors.email} />
      </FormCard>
      <SubmitButton pending={pending}>Send feedback</SubmitButton>
    </form>
  );
}
