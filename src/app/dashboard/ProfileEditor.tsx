"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { Github, Globe, Linkedin, Mail, Phone } from "lucide-react";
import { UsPhotoDrop } from "@/components/uistacks/UsPhotoDrop";
import { usBody, usCard, usHint, usInput, usLabel, usTitle } from "@/components/uistacks/field-classes";
import { normalizeProfileLink, profileLinkLabel, type ProfileLinkKind } from "@/lib/profile-links";

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

interface ProfileEditorProps {
  initialFirstName: string;
  initialLastName: string;
  initialPhone: string | null;
  initialImageUrl: string | null;
  initialLinkedIn: string | null;
  initialGithub: string | null;
  initialWebsite: string | null;
  email: string;
  /** For example "December 2026". */
  memberSince: string;
}

export function ProfileEditor({
  initialFirstName,
  initialLastName,
  initialPhone,
  initialImageUrl,
  initialLinkedIn,
  initialGithub,
  initialWebsite,
  email,
  memberSince,
}: ProfileEditorProps) {
  const [csrfToken, setCsrfToken] = useState("");
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [linkedIn, setLinkedIn] = useState(initialLinkedIn ?? "");
  const [github, setGithub] = useState(initialGithub ?? "");
  const [website, setWebsite] = useState(initialWebsite ?? "");
  const [imageUrl, setImageUrl] = useState(initialImageUrl ?? "");
  const [previewUrl, setPreviewUrl] = useState(initialImageUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => setCsrfToken(d.csrfToken))
      .catch(() => {});
  }, []);

  const initials = `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase() || "•";
  const displayName = `${firstName.trim() || "Your"} ${lastName.trim() || "name"}`.trim();

  function reset() {
    setFirstName(initialFirstName);
    setLastName(initialLastName);
    setPhone(initialPhone ?? "");
    setLinkedIn(initialLinkedIn ?? "");
    setGithub(initialGithub ?? "");
    setWebsite(initialWebsite ?? "");
    setImageUrl(initialImageUrl ?? "");
    setPreviewUrl(initialImageUrl ?? "");
    setError(null);
    setSuccess(false);
  }

  async function onPhoto(file: File) {
    setError(null);
    setSuccess(false);
    if (!PHOTO_TYPES.has(file.type)) {
      setError("Use a JPG, PNG or WEBP photo.");
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      setError("That photo is over 5 MB.");
      return;
    }
    const local = URL.createObjectURL(file);
    setPreviewUrl(local);
    setUploading(true);
    try {
      const presign = await fetch("/api/showcase/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify({ files: [{ fileName: file.name, contentType: file.type, size: file.size }] }),
      });
      const started = await presign.json();
      if (!presign.ok || !started.success) throw new Error(started.error || "Could not start the upload.");
      const target = started.data.uploads[0] as { uploadUrl: string; key: string };
      const put = await fetch(target.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error("The upload did not finish.");
      const done = await fetch("/api/showcase/media/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify({ key: target.key }),
      });
      const finalized = await done.json();
      if (!done.ok || !finalized.success) throw new Error(finalized.error || "Could not process that photo.");
      setImageUrl(finalized.data.media.url as string);
      setPreviewUrl(finalized.data.media.url as string);
    } catch (err) {
      setPreviewUrl(imageUrl);
      setError(err instanceof Error ? err.message : "Could not upload that photo.");
    } finally {
      URL.revokeObjectURL(local);
      setUploading(false);
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!firstName.trim() || !lastName.trim()) {
      setError("First and last name are required.");
      return;
    }
    const links = [
      normalizeProfileLink(linkedIn, "linkedin"),
      normalizeProfileLink(github, "github"),
      normalizeProfileLink(website, "website"),
    ];
    const invalid = links.find((link) => !link.ok);
    if (invalid && !invalid.ok) {
      setError(invalid.error);
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch("/api/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phone: phone.trim() || undefined,
            imageUrl: imageUrl.trim() || undefined,
            linkedIn,
            github,
            website,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error || "Failed to update profile.");
          return;
        }
        setSuccess(true);
        // The sidebar name is server-rendered, so a fresh load picks it up.
        setTimeout(() => window.location.reload(), 800);
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  const dirty =
    firstName !== initialFirstName ||
    lastName !== initialLastName ||
    phone !== (initialPhone ?? "") ||
    linkedIn !== (initialLinkedIn ?? "") ||
    github !== (initialGithub ?? "") ||
    website !== (initialWebsite ?? "") ||
    imageUrl !== (initialImageUrl ?? "");

  return (
    <form onSubmit={handleSave} noValidate className="grid items-start gap-5 lg:grid-cols-[minmax(260px,300px)_minmax(0,1fr)]">
      <aside className={`${usCard} lg:sticky lg:top-0`} aria-label="Profile preview">
        <div className="flex items-center gap-3">
          {previewUrl ? (
            // Member photo, local preview or stored URL.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="" className="size-12 shrink-0 rounded-full object-cover shadow-[var(--shadow-control)]" />
          ) : (
            <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-subtle text-sm font-medium text-fg">
              {initials}
            </span>
          )}
          <div className="min-w-0">
            <p className={usTitle}>{displayName}</p>
            <p className="mt-0.5 text-[13px] leading-5 text-fg-muted">Member since {memberSince}</p>
          </div>
        </div>

        <div className="mt-4 space-y-0.5">
          <IdentityRow icon={<Mail className="size-4" />} label="Email" value={email} href={`mailto:${email}`} />
          <IdentityRow icon={<Phone className="size-4" />} label="Phone" value={phone.trim()} href={phone.trim() ? `tel:${phone.trim()}` : undefined} empty="Add a phone number" />
        </div>

        <p className="mb-1 mt-5 text-[13px] font-medium leading-5 text-fg-subtle">Links</p>
        <div className="space-y-0.5">
          <LinkRow kind="linkedin" label="LinkedIn" value={linkedIn} icon={<Linkedin className="size-4" />} empty="Add LinkedIn" />
          <LinkRow kind="github" label="GitHub" value={github} icon={<Github className="size-4" />} empty="Add GitHub" />
          <LinkRow kind="website" label="Website" value={website} icon={<Globe className="size-4" />} empty="Add a website" />
        </div>
      </aside>

      <div className="space-y-5">
        <section className={usCard} aria-labelledby="profile-details-h">
          <h2 id="profile-details-h" className={usTitle}>Your details</h2>
          <p className={`mt-1 ${usBody}`}>Name, phone, and photo. Email stays with the account you sign in with.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="First name">
              <input className={usInput} name="profile-firstName" required maxLength={60} autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </Field>
            <Field label="Last name">
              <input className={usInput} name="profile-lastName" required maxLength={60} autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </Field>
            <Field label="Phone" hint="Optional. Include the country code.">
              <input className={usInput} name="profile-phone" type="tel" maxLength={20} autoComplete="tel" placeholder="+254 7XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Field label="Email" hint="You sign in with this address. It cannot be changed here.">
              <input className={`${usInput} bg-subtle`} name="profile-email" value={email} readOnly aria-readonly="true" />
            </Field>
          </div>
          <div className="mt-4">
            <UsPhotoDrop previewUrl={previewUrl} initials={initials} busy={uploading || !csrfToken} onFile={(file) => void onPhoto(file)} />
          </div>
        </section>

        <section className={usCard} aria-labelledby="profile-links-h">
          <h2 id="profile-links-h" className={usTitle}>Links</h2>
          <p className={`mt-1 ${usBody}`}>Paste the address as you have it. linkedin.com/in/your-name is enough.</p>
          <div className="mt-4 grid gap-4">
            <Field label="LinkedIn" hint="linkedin.com/in/your-name">
              <input className={usInput} name="profile-linkedin" inputMode="url" autoComplete="url" spellCheck={false} placeholder="linkedin.com/in/your-name" maxLength={300} value={linkedIn} onChange={(e) => setLinkedIn(e.target.value)} />
            </Field>
            <Field label="GitHub" hint="github.com/your-name">
              <input className={usInput} name="profile-github" inputMode="url" autoComplete="url" spellCheck={false} placeholder="github.com/your-name" maxLength={300} value={github} onChange={(e) => setGithub(e.target.value)} />
            </Field>
            <Field label="Website" hint="A portfolio or personal site.">
              <input className={usInput} name="profile-website" inputMode="url" autoComplete="url" spellCheck={false} placeholder="yoursite.com" maxLength={300} value={website} onChange={(e) => setWebsite(e.target.value)} />
            </Field>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={isPending || uploading || !csrfToken || !dirty} className="us-btn us-btn-primary disabled:opacity-50">
            {isPending ? "Saving" : "Save profile"}
          </button>
          <button type="button" onClick={reset} disabled={isPending || !dirty} className="us-btn us-btn-secondary disabled:opacity-50">
            Cancel
          </button>
          {error && <p role="alert" className="text-[13px] font-medium text-[var(--danger-text)]">{error}</p>}
          {success && <p role="status" className="text-[13px] font-medium text-[var(--success-text)]">Profile updated.</p>}
        </div>
      </div>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className={usLabel}>{label}</span>
      {children}
      {hint && <span className={`${usHint} block`}>{hint}</span>}
    </label>
  );
}

function IdentityRow({ icon, label, value, href, empty }: { icon: ReactNode; label: string; value: string; href?: string; empty?: string }) {
  const filled = value.trim().length > 0;
  const className = "flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-sm";
  const body = (
    <>
      <span className="shrink-0 text-fg-muted" aria-hidden="true">{icon}</span>
      <span className="truncate">{filled ? value : empty}</span>
    </>
  );
  if (!filled || !href) {
    return <div className={`${className} text-fg-subtle`}>{body}</div>;
  }
  return (
    <a href={href} className={`${className} text-fg hover:bg-subtle`}>
      <span className="sr-only">{label}: </span>
      {body}
    </a>
  );
}

function LinkRow({ kind, label, value, icon, empty }: { kind: ProfileLinkKind; label: string; value: string; icon: ReactNode; empty: string }) {
  const normalized = value.trim() ? normalizeProfileLink(value, kind) : null;
  const href = normalized?.ok ? normalized.url : null;
  const text = href ? profileLinkLabel(href) : value.trim();
  const className = "flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-sm";
  if (!text) {
    return (
      <div className={`${className} text-fg-subtle`}>
        <span className="shrink-0" aria-hidden="true">{icon}</span>
        <span>{empty}</span>
      </div>
    );
  }
  if (!href) {
    return (
      <div className={`${className} text-fg-muted`}>
        <span className="shrink-0" aria-hidden="true">{icon}</span>
        <span className="truncate">{text}</span>
      </div>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${className} text-fg hover:bg-subtle`}>
      <span className="shrink-0 text-fg-muted" aria-hidden="true">{icon}</span>
      <span className="truncate">{text}</span>
      <span className="sr-only"> ({label}, opens in a new tab)</span>
    </a>
  );
}
