"use client";

import { useEffect, useState, useTransition } from "react";
import { TextField } from "@/redesign/forms/Fields";
import { cn } from "@/redesign/lib/format";
import { Badge, btn, Panel, PanelHead } from "@/redesign/member/primitives";

interface ProfileEditorProps {
  initialFirstName: string;
  initialLastName: string;
  initialPhone: string | null;
  initialImageUrl: string | null;
  email: string;
  /** For example "December 2026". Shown in the read view only. */
  memberSince?: string;
}

export function ProfileEditor({
  initialFirstName,
  initialLastName,
  initialPhone,
  initialImageUrl,
  email,
  memberSince,
}: ProfileEditorProps) {
  const [editing, setEditing] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [imageUrl, setImageUrl] = useState(initialImageUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/csrf-token")
      .then((r) => r.json())
      .then((d) => setCsrfToken(d.csrfToken))
      .catch(() => {});
  }, []);

  function reset() {
    setFirstName(initialFirstName);
    setLastName(initialLastName);
    setPhone(initialPhone ?? "");
    setImageUrl(initialImageUrl ?? "");
    setError(null);
    setEditing(false);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!firstName.trim() || !lastName.trim()) {
      setError("First and last name are required.");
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
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error || "Failed to update profile.");
          return;
        }
        setSuccess(true);
        setEditing(false);
        // The server-rendered dashboard greeting does not update without a fresh load
        setTimeout(() => window.location.reload(), 800);
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  const initials = `${initialFirstName[0] ?? ""}${initialLastName[0] ?? ""}`.toUpperCase();

  return (
    <Panel aria-labelledby="profile-h" id="profile" className="scroll-mt-20">
      <PanelHead id="profile-h" title="Profile">
        {!editing && (
          <button type="button" onClick={() => { setSuccess(false); setEditing(true); }} className={cn(btn.base, btn.quiet)}>
            Edit profile
          </button>
        )}
      </PanelHead>

      {!editing ? (
        <div className="p-4">
          <div className="flex items-center gap-3">
            {initialImageUrl ? (
              // A member-supplied URL on any host, so a plain img rather than next/image.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={initialImageUrl} alt="" className="size-11 shrink-0 rounded-full object-cover ring-1 ring-[var(--dash-line)]" />
            ) : (
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--dash-bar)] text-[14px] font-medium text-ink">{initials}</span>
            )}
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium text-ink">{initialFirstName} {initialLastName}</p>
              <p className="truncate text-[12.5px] text-ink-muted">{email}</p>
            </div>
          </div>
          <dl className="mt-4 divide-y divide-[var(--dash-line)] rounded-[8px] border border-[var(--dash-line)] text-[13px]">
            <Row k="Phone" v={initialPhone || "Not added"} />
            {memberSince && <Row k="Member since" v={memberSince} />}
          </dl>
          {success && <p role="status" className="mt-3 text-[12.5px] text-ink-soft">Profile updated.</p>}
        </div>
      ) : (
        <form onSubmit={handleSave} noValidate className="space-y-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" name="profile-firstName" required maxLength={60} autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            <TextField label="Last name" name="profile-lastName" required maxLength={60} autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            <TextField label="Phone" name="profile-phone" type="tel" optional maxLength={20} autoComplete="tel" placeholder="+254 7XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <TextField label="Photo URL" name="profile-imageUrl" type="url" optional placeholder="https://..." value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
          </div>
          <p className="text-[12.5px] text-ink-muted">You cannot change your email here. Contact us if you need to update it.</p>
          {error && <p role="alert" className="text-[13px] font-medium text-error">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={isPending || !csrfToken} className={cn(btn.base, btn.strong, "disabled:opacity-50")}>
              {isPending ? "Saving" : "Save"}
            </button>
            <button type="button" onClick={reset} disabled={isPending} className={cn(btn.base, btn.ghost, "disabled:opacity-50")}>
              Cancel
            </button>
            {isPending && <Badge tone="muted">Saving your changes</Badge>}
          </div>
        </form>
      )}
    </Panel>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2">
      <dt className="text-ink-muted">{k}</dt>
      <dd className="truncate text-right text-ink">{v}</dd>
    </div>
  );
}
