"use client";

import { useEffect, useState, useTransition } from "react";
import { TextField } from "@/redesign/forms/Fields";
import { Badge, Panel, PanelHead } from "@/redesign/member/primitives";
import { UsPhotoDrop } from "@/components/uistacks/UsPhotoDrop";

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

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

  function reset() {
    setFirstName(initialFirstName);
    setLastName(initialLastName);
    setPhone(initialPhone ?? "");
    setImageUrl(initialImageUrl ?? "");
    setPreviewUrl(initialImageUrl ?? "");
    setError(null);
    setEditing(false);
  }

  async function onPhoto(file: File) {
    setError(null);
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
          <button type="button" onClick={() => { setSuccess(false); setEditing(true); }} className="us-btn us-btn-secondary">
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
            <UsPhotoDrop previewUrl={previewUrl} initials={initials} busy={uploading || !csrfToken} onFile={(file) => void onPhoto(file)} />
          </div>
          <p className="text-[12.5px] text-ink-muted">You cannot change your email here. Contact us if you need to update it.</p>
          {error && <p role="alert" className="text-[13px] font-medium text-error">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={isPending || uploading || !csrfToken} className="us-btn us-btn-primary disabled:opacity-50">
              {isPending ? "Saving" : "Save"}
            </button>
            <button type="button" onClick={reset} disabled={isPending} className="us-btn us-btn-secondary disabled:opacity-50">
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
