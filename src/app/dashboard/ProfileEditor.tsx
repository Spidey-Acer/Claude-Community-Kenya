"use client";

import { useEffect, useState, useTransition } from "react";
import { Pencil, Save, X, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";

interface ProfileEditorProps {
  initialFirstName: string;
  initialLastName: string;
  initialPhone: string | null;
  initialImageUrl: string | null;
  email: string;
}

export function ProfileEditor({
  initialFirstName,
  initialLastName,
  initialPhone,
  initialImageUrl,
  email,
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
        // Server-rendered dashboard greeting won't update without a fresh load
        setTimeout(() => window.location.reload(), 800);
      } catch {
        setError("Network error. Please try again.");
      }
    });
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-start gap-4 rounded-card border border-sand bg-paper-card p-5">
        <div className="flex-1 min-w-0">
          <p className="font-inter text-caption text-ink-muted mb-2">
            Your profile
          </p>
          <p className="font-inter text-small text-ink">
            {initialFirstName} {initialLastName}
          </p>
          <p className="mt-1 font-inter text-caption text-ink-muted">{email}</p>
          {initialPhone && (
            <p className="mt-1 font-inter text-caption text-ink-muted">{initialPhone}</p>
          )}
        </div>
        <button
          onClick={() => setEditing(true)}
          className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-3 py-1.5 text-small font-inter text-ink-soft hover:border-clay hover:text-clay transition-colors"
        >
          <Pencil className="h-3 w-3" />
          Edit profile
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-card border border-clay bg-paper-card p-5"
    >
      <p className="font-inter text-caption text-clay mb-4">
        Edit your profile
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="profile-firstName"
            className="block text-caption font-inter text-ink-muted mb-1.5"
          >
            First name
          </label>
          <input
            id="profile-firstName"
            type="text"
            required
            maxLength={60}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="w-full bg-paper-card border border-sand rounded-ctl px-3 py-2 text-body sm:text-small font-inter text-ink focus:outline-none focus:border-clay"
          />
        </div>
        <div>
          <label
            htmlFor="profile-lastName"
            className="block text-caption font-inter text-ink-muted mb-1.5"
          >
            Last name
          </label>
          <input
            id="profile-lastName"
            type="text"
            required
            maxLength={60}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="w-full bg-paper-card border border-sand rounded-ctl px-3 py-2 text-body sm:text-small font-inter text-ink focus:outline-none focus:border-clay"
          />
        </div>
        <div>
          <label
            htmlFor="profile-phone"
            className="block text-caption font-inter text-ink-muted mb-1.5"
          >
            Phone (optional)
          </label>
          <input
            id="profile-phone"
            type="tel"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full bg-paper-card border border-sand rounded-ctl px-3 py-2 text-body sm:text-small font-inter text-ink focus:outline-none focus:border-clay"
            placeholder="+254 7XX XXX XXX"
          />
        </div>
        <div>
          <label
            htmlFor="profile-imageUrl"
            className="block text-caption font-inter text-ink-muted mb-1.5"
          >
            Avatar URL (optional)
          </label>
          <input
            id="profile-imageUrl"
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="w-full bg-paper-card border border-sand rounded-ctl px-3 py-2 text-body sm:text-small font-inter text-ink focus:outline-none focus:border-clay"
            placeholder="https://..."
          />
        </div>
      </div>

      <p className="mt-3 text-caption font-inter text-ink-muted">
        Email cannot be changed here. Contact us if you need to update it.
      </p>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-ctl border border-error bg-paper-card p-2 text-caption font-inter text-error">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="mt-3 flex items-center gap-2 rounded-ctl border border-clay bg-paper-alt p-2 text-caption font-inter text-clay">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Profile updated.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={isPending || !csrfToken}
          className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-band-bg bg-band-bg px-4 py-1.5 text-small font-inter font-semibold text-on-band hover:bg-band-bg-hover transition-colors disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Save className="h-3 w-3" />
          )}
          {isPending ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={isPending}
          className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-4 py-1.5 text-small font-inter text-ink-soft hover:border-error hover:text-error transition-colors disabled:opacity-50"
        >
          <X className="h-3 w-3" />
          Cancel
        </button>
      </div>
    </form>
  );
}
