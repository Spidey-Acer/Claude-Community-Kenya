"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Save, X } from "lucide-react";
import type {
  MemberProfile,
  MemberProfileInput,
} from "@/lib/impact-lab/member";
import { TrackRadioGroup } from "./TrackRadioGroup";
import { resolveOwnTrack } from "./useOwnTrack";

/** The subset of an event's `Track` a member ever sees — the identity fields
 * plus the participant-facing guide copy rendered by `TrackGuide`. Mirrors
 * src/lib/impact-lab/tracks.ts's `Track` structurally; every guide field is
 * optional because a track may predate the guide or be half-written. */
export interface MatchProfileTrack {
  key: string;
  label: string;
  description?: string;
  /** Registration-answer tokens that mean this track. Needed so a saved
   * `interests` value like "family-kids-community" still resolves here. */
  aliases?: string[];
  /** English name/translation, shown under the Kiswahili label. */
  englishName?: string;
  /** Who this track helps, as a real role. */
  beneficiary?: string;
  /** The full problem statement. */
  problem?: string;
  /** Constraints fixed by the organisers. */
  rules?: string[];
  /** What one working answer looks like — an illustration, not the answer. */
  build?: string;
  /** The question judges put to every team in this track. */
  judgesAsk?: string;
}

interface MatchProfileFormProps {
  profile: MemberProfile;
  onSaved: (profile: MemberProfile) => void;
  /** Present only when re-editing an already-complete profile. */
  onCancel?: () => void;
  /**
   * True for a member with no participant row yet: POSTs to create instead
   * of PUTting an edit. `profile` is still required in this mode — pass a
   * blank one (see ImpactLabClient) so the form has somewhere to write.
   */
  isNew?: boolean;
  /**
   * The event to edit into, appended as `?cohort=` on the PUT. Self-
   * registration (POST) ignores this — it always targets whichever event is
   * currently open for registration, resolved server-side.
   */
  cohort?: string;
  /**
   * The active event's declared tracks. When non-empty, the free-text
   * "Interests" field is replaced with an "Any track" + one-per-track select,
   * and the choice is saved as `interests: [key]` (or `[]` for "Any") —
   * matching resolves it back via resolveTrack. Undefined/[] keeps the
   * original free-text field for events with no tracks.
   */
  tracks?: MatchProfileTrack[];
}

/** Same multi-value convention as the admin participants form: split on ; or , */
const splitMulti = (v: string): string[] =>
  v.split(/[;,]/).map((s) => s.trim()).filter(Boolean);

const inputClass =
  "w-full bg-paper-card border border-sand rounded-ctl px-3 py-2.5 text-body sm:text-small font-inter text-ink focus:outline-none focus:border-clay";
const labelClass = "block text-caption font-inter text-ink-muted mb-1.5";

export function MatchProfileForm({ profile, onSaved, onCancel, isNew, cohort, tracks }: MatchProfileFormProps) {
  const hasTracks = Boolean(tracks && tracks.length > 0);
  const [csrfToken, setCsrfToken] = useState("");
  const [fullName, setFullName] = useState(profile.fullName);
  const [experienceLevel, setExperienceLevel] = useState(profile.experienceLevel);
  const [primaryRole, setPrimaryRole] = useState(profile.primaryRole);
  const [secondaryRoles, setSecondaryRoles] = useState(profile.secondaryRoles.join(", "));
  const [technicalSkills, setTechnicalSkills] = useState(profile.technicalSkills.join(", "));
  const [interests, setInterests] = useState(profile.interests.join(", "));
  // Only meaningful when `hasTracks` — "" means "Any track". Seeded through
  // the shared alias-aware resolver, so a registration answer ("farming")
  // seeds the track it means (kilimo) rather than reading as "not chosen".
  const [selectedTrack, setSelectedTrack] = useState(() =>
    resolveOwnTrack(tracks ?? [], profile.interests)
  );
  const [availability, setAvailability] = useState(profile.availability.join(", "));
  const [projectIdeas, setProjectIdeas] = useState(profile.projectIdeas ?? "");
  const [preferredTeammates, setPreferredTeammates] = useState(profile.preferredTeammates.join(", "));
  const [blockedTeammates, setBlockedTeammates] = useState(profile.blockedTeammates.join(", "));
  const [consentToMatch, setConsentToMatch] = useState(profile.consentToMatch);
  const [consentToShareContact, setConsentToShareContact] = useState(profile.consentToShareContact);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => setCsrfToken(d.csrfToken))
      .catch(() => {});
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !primaryRole.trim()) {
      setError("Full name and primary role are required.");
      return;
    }

    if (hasTracks && !selectedTrack) {
      setError("Pick a track before saving.");
      return;
    }

    const body: MemberProfileInput = {
      fullName: fullName.trim(),
      experienceLevel,
      primaryRole: primaryRole.trim(),
      secondaryRoles: splitMulti(secondaryRoles),
      technicalSkills: splitMulti(technicalSkills),
      interests: hasTracks ? (selectedTrack ? [selectedTrack] : []) : splitMulti(interests),
      availability: splitMulti(availability),
      projectIdeas: projectIdeas.trim() || null,
      preferredTeammates: splitMulti(preferredTeammates),
      blockedTeammates: splitMulti(blockedTeammates),
      consentToMatch,
      consentToShareContact,
    };

    startTransition(async () => {
      try {
        // Self-registration (POST) always targets the event currently open
        // for registration, resolved server-side — no cohort to pass.
        const url =
          isNew || !cohort
            ? "/api/impact-lab/profile"
            : `/api/impact-lab/profile?cohort=${encodeURIComponent(cohort)}`;
        const res = await fetch(url, {
          method: isNew ? "POST" : "PUT",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify(body),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error || "Failed to save your profile.");
          return;
        }
        onSaved(json.profile as MemberProfile);
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-card border border-clay bg-paper-card p-5"
    >
      <p className="font-inter text-caption text-clay mb-1">
        {isNew ? "Register" : "Edit your profile"}
      </p>
      <p className="mb-1 text-caption text-ink-soft">
        Two minutes. Every field here feeds the matcher that builds your team.
        The more accurate, the better the fit.
      </p>
      <p className="mb-5 text-caption font-inter text-ink-muted">
        {isNew
          ? "Registering as " + profile.email + ". Once you're in, your team leader adds you to the team, no separate step."
          : "We pre-filled what you told us on Luma. Check it over and fix anything that's changed."}
      </p>

      <SectionHeading eyebrow="01" title="About you" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="il-fullName" className={labelClass}>
            Full name
          </label>
          <input
            id="il-fullName"
            type="text"
            required
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="il-experienceLevel" className={labelClass}>
            Experience level
          </label>
          <select
            id="il-experienceLevel"
            value={experienceLevel}
            onChange={(e) =>
              setExperienceLevel(e.target.value as MemberProfile["experienceLevel"])
            }
            className={inputClass}
          >
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="il-availability" className={labelClass}>
            Availability (comma-separated)
          </label>
          <input
            id="il-availability"
            type="text"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className={inputClass}
            placeholder="e.g. All day, or afternoon only"
          />
        </div>
      </div>

      <SectionHeading
        eyebrow="02"
        title="Your skills & track"
        helper="This is the core matching signal. Role, skills, and what you want to build decide who you're paired with."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="il-primaryRole" className={labelClass}>
            Primary role
          </label>
          <input
            id="il-primaryRole"
            type="text"
            required
            maxLength={60}
            value={primaryRole}
            onChange={(e) => setPrimaryRole(e.target.value)}
            className={inputClass}
            list="il-role-options"
            placeholder="e.g. Builder"
          />
          <datalist id="il-role-options">
            <option value="Builder" />
            <option value="Designer" />
            <option value="Presenter" />
            <option value="Data" />
            <option value="Product" />
          </datalist>
        </div>
        <div>
          <label htmlFor="il-secondaryRoles" className={labelClass}>
            Secondary roles (comma-separated, optional)
          </label>
          <input
            id="il-secondaryRoles"
            type="text"
            value={secondaryRoles}
            onChange={(e) => setSecondaryRoles(e.target.value)}
            className={inputClass}
            placeholder="e.g. Designer, Presenter"
          />
        </div>
        <div>
          <label htmlFor="il-technicalSkills" className={labelClass}>
            Technical skills (comma-separated)
          </label>
          <input
            id="il-technicalSkills"
            type="text"
            value={technicalSkills}
            onChange={(e) => setTechnicalSkills(e.target.value)}
            className={inputClass}
            placeholder="e.g. TypeScript, Python, Figma"
          />
        </div>
        <div className={hasTracks ? "sm:col-span-2" : undefined}>
          {hasTracks ? (
            <>
              <span className={labelClass}>Track</span>
              <TrackRadioGroup
                name="match-profile-track"
                tracks={tracks!}
                value={selectedTrack}
                onChange={setSelectedTrack}
              />
            </>
          ) : (
            <>
              <label htmlFor="il-interests" className={labelClass}>
                Interests (comma-separated)
              </label>
              <input
                id="il-interests"
                type="text"
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                className={inputClass}
                placeholder="e.g. agriculture, health, fintech"
              />
            </>
          )}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="il-projectIdeas" className={labelClass}>
            Project ideas (optional)
          </label>
          <textarea
            id="il-projectIdeas"
            rows={3}
            maxLength={2000}
            value={projectIdeas}
            onChange={(e) => setProjectIdeas(e.target.value)}
            className={inputClass}
            placeholder="Anything you'd love to build at this event"
          />
        </div>
      </div>

      <SectionHeading
        eyebrow="03"
        title="Teammates"
        helper="Optional. If you already know who you want to build with, tell us. The matcher tries to honor both lists."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="il-preferredTeammates" className={labelClass}>
            Teammates you&apos;d like (their emails, optional)
          </label>
          <input
            id="il-preferredTeammates"
            type="text"
            inputMode="email"
            value={preferredTeammates}
            onChange={(e) => setPreferredTeammates(e.target.value)}
            className={inputClass}
            placeholder="e.g. friend@example.com"
          />
        </div>
        <div>
          <label htmlFor="il-blockedTeammates" className={labelClass}>
            Teammates to avoid (their emails, optional)
          </label>
          <input
            id="il-blockedTeammates"
            type="text"
            inputMode="email"
            value={blockedTeammates}
            onChange={(e) => setBlockedTeammates(e.target.value)}
            className={inputClass}
          />
          <p className="mt-1 text-caption font-inter text-ink-muted">
            Private. Only organizers ever see this.
          </p>
        </div>
      </div>

      <fieldset className="mt-5 space-y-2 rounded-ctl border border-sand bg-paper-card p-4">
        <legend className="px-1 font-inter text-caption text-ink-muted">
          Consent
        </legend>
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={consentToMatch}
            onChange={(e) => setConsentToMatch(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-clay cursor-pointer"
          />
          <span className="text-caption text-ink-soft">
            <span className="font-inter font-semibold text-ink">
              Place me on a team.
            </span>{" "}
            Untick if you&apos;d rather choose your own team.
          </span>
        </label>
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={consentToShareContact}
            onChange={(e) => setConsentToShareContact(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-clay cursor-pointer"
          />
          <span className="text-caption text-ink-soft">
            <span className="font-inter font-semibold text-ink">
              Share my email with my teammates
            </span>{" "}
            once teams are revealed.
          </span>
        </label>
      </fieldset>

      {!isNew && (
        <p className="mt-3 text-caption font-inter text-ink-muted">
          Registered as {profile.email}
          {profile.institution ? ` · ${profile.institution}` : ""}. Contact
          the organizers to change this.
        </p>
      )}

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-ctl border border-error bg-paper-card p-2 text-caption font-inter text-error">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {!consentToMatch && (
        <div className="mt-3 flex items-center gap-2 rounded-ctl border border-clay bg-paper-alt p-2 text-caption font-inter text-clay">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          You&apos;ll choose your own team: ask to join one once teams are out.
        </div>
      )}

      <div className="mt-4 flex flex-col items-center gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="submit"
          disabled={isPending || !csrfToken}
          className="min-h-11 inline-flex w-full items-center justify-center gap-1.5 rounded-ctl border border-band-bg bg-band-bg px-4 py-2.5 text-small font-inter font-semibold text-on-band transition-colors hover:bg-band-bg-hover disabled:opacity-50 sm:w-auto"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Save className="h-3 w-3" />
          )}
          {isPending ? (isNew ? "Registering..." : "Saving...") : isNew ? "Register" : "Save profile"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="min-h-11 inline-flex w-full items-center justify-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-4 py-2.5 text-small font-inter text-ink-soft transition-colors hover:border-error hover:text-error disabled:opacity-50 sm:w-auto"
          >
            <X className="h-3 w-3" />
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

/** Numbered section divider inside the matching-profile form. */
function SectionHeading({
  eyebrow,
  title,
  helper,
}: {
  eyebrow: string;
  title: string;
  helper?: string;
}) {
  return (
    <div className="mt-6 mb-3 border-t border-sand pt-5">
      <h3 className="flex items-baseline gap-2 font-inter text-caption font-semibold text-ink">
        <span className="text-clay">{eyebrow}</span>
        {title}
      </h3>
      {helper && (
        <p className="mt-1 text-caption text-ink-muted leading-relaxed">{helper}</p>
      )}
    </div>
  );
}
