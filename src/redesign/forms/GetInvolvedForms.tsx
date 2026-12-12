"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChoiceCards, FormCard, SelectField, SubmitButton, SuccessPanel, TextArea, TextField } from "./Fields";
import { isEmail, useFormSubmit } from "./useFormSubmit";
import { SignedInNote } from "./SignedInNote";
import { useMember } from "@/redesign/lib/session-client";
import { realIdeaSubmit, realSpeakerApply, realVolunteerApply } from "@/redesign/lib/real-api";
import { cn } from "@/redesign/lib/format";

const tabs = [
  { id: "speak", label: "Speak", blurb: "Give a talk, a demo or a lightning session." },
  { id: "volunteer", label: "Volunteer", blurb: "Host, set up, check people in, take photos." },
  { id: "idea", label: "Pitch an idea", blurb: "A project idea that needs a team." },
] as const;
type Tab = (typeof tabs)[number]["id"];

/** Options mirror the enums in prisma/schema.prisma (SpeakerCategory, VolunteerRole, ProjectStage). */
const CATEGORIES: Record<string, string> = { "Technical": "TECHNICAL", "Fintech": "FINTECH", "Career": "CAREER", "Live demo": "LIVE_DEMO", "Other": "OTHER" };
const SPEAKER_CITIES = ["Nairobi", "Mombasa", "Either"];
const ROLES = [
  { value: "EVENT_SUPPORT", label: "Event support", hint: "Set up, check-in and welcome" },
  { value: "EVENT_COORDINATOR", label: "Event coordinator", hint: "Plan and run events" },
  { value: "COMMUNITY_MANAGER", label: "Community manager", hint: "Look after WhatsApp and Discord" },
  { value: "MENTOR", label: "Mentor", hint: "Unblock beginners" },
  { value: "PHOTOGRAPHER", label: "Photos and video", hint: "Capture the room" },
  { value: "CONTENT_CREATOR", label: "Content creator", hint: "Write, record and explain" },
  { value: "SOCIAL_MEDIA_MANAGER", label: "Social media", hint: "Share what the community does" },
  { value: "DESIGNER", label: "Designer", hint: "Posters, slides and the website" },
  { value: "TECH_SUPPORT", label: "Tech support", hint: "Wi-Fi, screens and the website" },
  { value: "PARTNERSHIPS", label: "Partnerships", hint: "Venues, sponsors and universities" },
];
const STAGES: Record<string, string> = { "Just an idea": "IDEA", "Working prototype": "MVP", "Growing": "GROWING" };
const SEEKING = [
  { value: "COFOUNDER", label: "Co-founder" },
  { value: "DEVELOPER", label: "Developer" },
  { value: "DESIGNER", label: "Designer" },
  { value: "MENTOR", label: "Mentor" },
  { value: "FUNDER", label: "Funder" },
];

/** Accessible tabs (arrow keys) over three forms, each posting to the fork's real API route. */
export function GetInvolvedForms() {
  const m = useMember();
  const [tab, setTab] = useState<Tab>("speak");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const role = new URLSearchParams(window.location.search).get("role");
    // Deep link from /join (?role=volunteer). Runs once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (role === "volunteer" || role === "idea" || role === "speak") setTab(role);
  }, []);

  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const n = (i + d + tabs.length) % tabs.length;
    setTab(tabs[n].id);
    refs.current[n]?.focus();
  };

  const defaults = { name: m ? `${m.firstName} ${m.lastName}`.trim() : "", email: m?.email ?? "" };

  return (
    <div>
      <div role="tablist" aria-label="Ways to get involved" className="grid gap-3 sm:grid-cols-3">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el; }}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn("rounded-[1.25rem] border-[1.5px] p-5 text-left transition", tab === t.id ? "border-clay bg-paper-card shadow-[var(--shadow-card)]" : "border-sand-2 bg-paper hover:border-ink-faint")}
          >
            <span className={cn("font-body text-[11px] uppercase tracking-[0.2em]", tab === t.id ? "text-clay" : "text-ink-muted")}>0{i + 1}</span>
            <span className="mt-2 block font-serif text-2xl text-ink">{t.label}</span>
            <span className="mt-1 block text-sm text-ink-soft">{t.blurb}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-8">
        {tab === "speak" && <SpeakForm key={`speak-${defaults.email}`} defaults={defaults} />}
        {tab === "volunteer" && <VolunteerForm key={`vol-${defaults.email}`} defaults={defaults} />}
        {tab === "idea" && <IdeaForm key={`idea-${defaults.email}`} defaults={defaults} />}
      </div>
    </div>
  );
}

type Defaults = { name: string; email: string };
const needs = (v: string, n: number) => v.trim().length >= n;

function Details({ v, set, errors }: { v: Defaults; set: (k: "name" | "email", x: string) => void; errors: Record<string, string> }) {
  return (
    <FormCard title="Your details" step="1">
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Name" name="name" value={v.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" error={errors.name} />
        <TextField label="Email" name="email" type="email" value={v.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" error={errors.email} />
      </div>
    </FormCard>
  );
}

function checkDetails(x: Defaults, e: Record<string, string>) {
  if (!needs(x.name, 2)) e.name = "Enter your name.";
  if (!isEmail(x.email)) e.email = "Enter an email address like you@example.com.";
}

type SpeakV = Defaults & { topic: string; category: string; city: string; abstract: string; bio: string };
function SpeakForm({ defaults }: { defaults: Defaults }) {
  const [v, setV] = useState<SpeakV>({ ...defaults, topic: "", category: "Technical", city: "Nairobi", abstract: "", bio: "" });
  const { errors, pending, done, setDone, run } = useFormSubmit<SpeakV>(
    "speak",
    (x) => {
      const e: Record<string, string> = {};
      checkDetails(x, e);
      if (!needs(x.topic, 5)) e.topic = "Give your talk a title of at least 5 characters.";
      if (!needs(x.abstract, 50)) e.abstract = "Describe the talk in at least 50 characters.";
      if (!needs(x.bio, 30)) e.bio = "Tell us about yourself in at least 30 characters.";
      return e;
    },
    (x) => realSpeakerApply({ name: x.name.trim(), email: x.email.trim(), topic: x.topic.trim(), abstract: x.abstract.trim(), bio: x.bio.trim(), category: CATEGORIES[x.category] ?? "OTHER", preferredCity: x.city }),
  );
  if (done) return <SuccessPanel title="Thank you for offering to speak." onReset={() => setDone(false)}>Your application reached the organisers. They will reply by email.</SuccessPanel>;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); run(v); }} className="space-y-6">
      <SignedInNote />
      <Details v={v} set={(k, x) => setV({ ...v, [k]: x })} errors={errors} />
      <FormCard title="Your talk" step="2">
        <TextField label="Talk title" name="topic" value={v.topic} onChange={(e) => setV({ ...v, topic: e.target.value })} placeholder="For example: Shipping an M-Pesa bot with Claude Code" error={errors.topic} />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Category" name="category" options={Object.keys(CATEGORIES)} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} />
          <SelectField label="City" name="city" options={SPEAKER_CITIES} value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} />
        </div>
        <TextArea label="What is the talk about?" name="abstract" rows={4} value={v.abstract} onChange={(e) => setV({ ...v, abstract: e.target.value })} error={errors.abstract} hint="At least 50 characters. What will people leave with?" />
        <TextArea label="A short bio" name="bio" rows={3} value={v.bio} onChange={(e) => setV({ ...v, bio: e.target.value })} error={errors.bio} hint="At least 30 characters." />
      </FormCard>
      <SubmitButton pending={pending}>Send my talk idea</SubmitButton>
    </form>
  );
}

type VolV = Defaults & { role: string; city: string; experience: string; availability: string; motivation: string };
function VolunteerForm({ defaults }: { defaults: Defaults }) {
  const [v, setV] = useState<VolV>({ ...defaults, role: "", city: "Nairobi", experience: "", availability: "", motivation: "" });
  const { errors, pending, done, setDone, run } = useFormSubmit<VolV>(
    "volunteer",
    (x) => {
      const e: Record<string, string> = {};
      checkDetails(x, e);
      if (!x.role) e.role = "Pick the way you would most like to help.";
      if (!needs(x.experience, 20)) e.experience = "Tell us about relevant experience in at least 20 characters.";
      if (!needs(x.availability, 2)) e.availability = "Tell us when you are free.";
      if (!needs(x.motivation, 20)) e.motivation = "Tell us why in at least 20 characters.";
      return e;
    },
    (x) => realVolunteerApply({ name: x.name.trim(), email: x.email.trim(), role: x.role, city: x.city, experience: x.experience.trim(), availability: x.availability.trim(), motivation: x.motivation.trim() }),
  );
  if (done) return <SuccessPanel title="Thank you for volunteering." onReset={() => setDone(false)}>Your application reached the organisers. They will reply by email.</SuccessPanel>;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); run(v); }} className="space-y-6">
      <SignedInNote />
      <Details v={v} set={(k, x) => setV({ ...v, [k]: x })} errors={errors} />
      <FormCard title="How you would like to help" step="2">
        <ChoiceCards columns={2} legend="Pick one role" name="role" value={v.role} onChange={(x) => setV({ ...v, role: x as string })} error={errors.role} options={ROLES} />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="City" name="city" options={["Nairobi", "Mombasa", "Kisumu", "Remote"]} value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} />
          <TextField label="When are you free?" name="availability" value={v.availability} onChange={(e) => setV({ ...v, availability: e.target.value })} placeholder="For example: weekends" error={errors.availability} />
        </div>
        <TextArea label="Relevant experience" name="experience" rows={3} value={v.experience} onChange={(e) => setV({ ...v, experience: e.target.value })} error={errors.experience} hint="At least 20 characters." />
        <TextArea label="Why do you want to help?" name="motivation" rows={3} value={v.motivation} onChange={(e) => setV({ ...v, motivation: e.target.value })} error={errors.motivation} hint="At least 20 characters." />
      </FormCard>
      <SubmitButton pending={pending}>Count me in</SubmitButton>
    </form>
  );
}

type IdeaV = Defaults & { title: string; description: string; stage: string; seeking: string[]; timeline: string };
function IdeaForm({ defaults }: { defaults: Defaults }) {
  const [v, setV] = useState<IdeaV>({ ...defaults, title: "", description: "", stage: "Just an idea", seeking: [], timeline: "" });
  const { errors, pending, done, setDone, run } = useFormSubmit<IdeaV>(
    "idea",
    (x) => {
      const e: Record<string, string> = {};
      checkDetails(x, e);
      if (!needs(x.title, 3)) e.title = "Give your idea a short name.";
      if (!needs(x.description, 50)) e.description = "Describe the idea in at least 50 characters.";
      if (x.seeking.length === 0) e.seeking = "Pick at least one kind of help.";
      return e;
    },
    (x) => realIdeaSubmit({ title: x.title.trim(), description: x.description.trim(), stage: STAGES[x.stage] ?? "IDEA", seekingRoles: x.seeking, timeline: x.timeline.trim() || undefined, contactName: x.name.trim(), contactEmail: x.email.trim() }),
  );
  if (done) return <SuccessPanel title="We love a good idea." onReset={() => setDone(false)}>Your idea reached the organisers. They will reply by email.</SuccessPanel>;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); run(v); }} className="space-y-6">
      <SignedInNote />
      <Details v={v} set={(k, x) => setV({ ...v, [k]: x })} errors={errors} />
      <FormCard title="Your idea" step="2">
        <TextField label="Idea name" name="title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="For example: Crop advice over SMS" error={errors.title} />
        <TextArea label="Tell us about it" name="description" rows={5} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} error={errors.description} hint="At least 50 characters. Who is it for and what does it do?" />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Stage" name="stage" options={Object.keys(STAGES)} value={v.stage} onChange={(e) => setV({ ...v, stage: e.target.value })} />
          <TextField label="Timeline" name="timeline" optional value={v.timeline} onChange={(e) => setV({ ...v, timeline: e.target.value })} placeholder="For example: three months" />
        </div>
        <ChoiceCards multiple columns={2} legend="Who are you looking for?" name="seeking" value={v.seeking} onChange={(x) => setV({ ...v, seeking: x as string[] })} error={errors.seeking} options={SEEKING} />
      </FormCard>
      <SubmitButton pending={pending}>Pitch my idea</SubmitButton>
    </form>
  );
}
