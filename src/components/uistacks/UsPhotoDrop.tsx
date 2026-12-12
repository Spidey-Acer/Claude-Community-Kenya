"use client";

import { useRef, useState } from "react";
import { usLabel } from "./field-classes";

/**
 * One-photo drop zone in the published UIStacks file-upload shape: a button
 * that opens a hidden file input, with drag-and-drop as the extra path.
 * The parent uploads the file and owns the preview URL.
 */
export function UsPhotoDrop({
  previewUrl,
  initials,
  busy,
  onFile,
}: {
  previewUrl: string;
  initials: string;
  busy: boolean;
  onFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function take(file: File | undefined) {
    if (!file || busy) return;
    onFile(file);
  }

  return (
    <div className="sm:col-span-2">
      <p id="profile-photo-label" className={usLabel}>
        Photo
      </p>
      <button
        type="button"
        aria-labelledby="profile-photo-label"
        aria-describedby="profile-photo-hint"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          take(event.dataTransfer.files?.[0]);
        }}
        className={
          over
            ? "flex w-full items-center gap-4 rounded-[16px] bg-subtle px-4 py-4 text-left shadow-[0_0_0_1px_var(--select)] disabled:opacity-50"
            : "flex w-full items-center gap-4 rounded-[16px] bg-surface px-4 py-4 text-left shadow-[var(--shadow-control)] transition-colors hover:bg-subtle disabled:opacity-50"
        }
      >
        {previewUrl ? (
          // Member photo, local preview or stored URL.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="" className="size-12 shrink-0 rounded-full object-cover shadow-[var(--shadow-control)]" />
        ) : (
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-subtle text-sm font-medium text-fg">
            {initials}
          </span>
        )}
        <span className="min-w-0">
          <span className="block text-sm font-medium leading-5 text-fg">
            {busy ? "Uploading your photo…" : "Drop a photo here"}
          </span>
          <span id="profile-photo-hint" className="mt-0.5 block text-[13px] leading-5 text-fg-muted">
            JPG, PNG or WEBP, up to 5 MB. You can also browse.
          </span>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          take(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </div>
  );
}
