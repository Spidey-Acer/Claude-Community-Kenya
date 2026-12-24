"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck } from "lucide-react";
import styles from "./Home.module.css";

// Only a key per article lives on this device. Titles, links and images
// always come from the currently published selection, never local storage.
const changed = "cck-reading-change";
const key = (href: string) => "cck-read:" + href;
function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("storage", update);
  };
}
function saved(href: string) {
  try { return localStorage.getItem(key(href)) === "1"; }
  catch { return false; }
}

type Reading = { title: string; href: string };

export function SaveStory({ href, title }: Reading) {
  const active = useSyncExternalStore(subscribe, () => saved(href), () => false);
  const [error, setError] = useState(false);
  const text = error ? "Storage unavailable" : active ? "Saved" : "Save";
  function toggle() {
    try {
      if (active) localStorage.removeItem(key(href));
      else localStorage.setItem(key(href), "1");
      setError(false);
      window.dispatchEvent(new Event(changed));
    } catch { setError(true); }
  }
  return (
    <button type="button" className={styles.save} onClick={toggle}
      aria-pressed={active} aria-label={`${text} on this device: ${title}`}>
      {active ? <BookmarkCheck aria-hidden="true" size={19} /> : <Bookmark aria-hidden="true" size={19} />}
      <span role="status">{text}</span>
    </button>
  );
}

export function SavedStories({ stories }: { stories: Reading[] }) {
  const selection = useSyncExternalStore(subscribe,
    () => stories.map(item => saved(item.href) ? "1" : "0").join(""), () => "");
  const items = stories.filter((_, index) => selection[index] === "1");
  if (!items.length) return null;
  return (
    <details className={styles.shelf}>
      <summary>Saved on this device ({items.length})</summary>
      {items.map(item => <div key={item.href}>
        <Link href={item.href}>{item.title}</Link>
        <SaveStory {...item} />
      </div>)}
    </details>
  );
}
