"use client";

/**
 * ⌘K search, built on cmdk (MIT) in the shadcn Command style, restyled to CCK tokens.
 * Open with ⌘K, Ctrl+K, "/" or the search button in the header (it fires "cck:open-search").
 */
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { SearchItem } from "@/redesign/lib/search-index";
import { useScrollLock } from "@/redesign/hooks/useScrollLock";

const GROUPS: SearchItem["group"][] = ["Pages", "Events", "Learn", "Blog"];

export function openSearch() {
  window.dispatchEvent(new Event("cck:open-search"));
}

export function SearchPalette({ items }: { items: SearchItem[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  // The page behind stays put while the palette is open; the results list scrolls on its own.
  useScrollLock(open);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("cck:open-search", onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("cck:open-search", onOpen);
    };
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Search Claude Community Kenya"
      overlayClassName="fixed inset-0 z-[300] bg-night/45 backdrop-blur-[2px]"
      contentClassName="fixed left-1/2 top-[12vh] z-[301] w-[min(94vw,40rem)] -translate-x-1/2 overflow-hidden rounded-[1.5rem] border border-sand-2 bg-paper-card shadow-[0_40px_80px_-30px_rgba(35,32,27,0.6)] animate-rise"
    >
      <div className="kikoi h-1.5" aria-hidden="true" />
      <div className="flex items-center gap-3 border-b border-sand-2 px-5">
        <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-ink-muted" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <Command.Input
          placeholder="Search events in Nairobi, Claude Code guides, blog posts…"
          className="h-14 w-full bg-transparent text-[16px] text-ink placeholder:text-ink-faint focus:outline-none"
        />
        <kbd className="hidden rounded-md border border-sand-2 bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink-muted sm:block">Esc</kbd>
      </div>
      <Command.List data-lenis-prevent className="max-h-[min(56vh,32rem)] overflow-y-auto overscroll-contain p-2 [-webkit-overflow-scrolling:touch]">
        <Command.Empty className="px-4 py-10 text-center text-ink-soft">
          <span className="block font-display text-2xl text-ink">Nothing found.</span>
          Nothing matches that yet. Try a city, a guide, or an event name.
        </Command.Empty>
        {GROUPS.map((g) => (
          <Command.Group key={g} heading={g} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.2em] [&_[cmdk-group-heading]]:text-clay">
            {items.filter((i) => i.group === g).map((i) => (
              <Command.Item
                key={i.href}
                value={`${i.label} ${i.keywords ?? ""} ${i.hint ?? ""}`}
                onSelect={() => go(i.href)}
                className="flex cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-[15px] text-ink data-[selected=true]:bg-paper-alt"
              >
                <span className="min-w-0">
                  <span className="block truncate">{i.label}</span>
                  {i.hint && <span className="block truncate text-[13px] text-ink-muted">{i.hint}</span>}
                </span>
                <span aria-hidden="true" className="text-ink-faint">↵</span>
              </Command.Item>
            ))}
          </Command.Group>
        ))}
      </Command.List>
      <div className="flex items-center justify-between border-t border-sand-2 bg-paper px-5 py-2.5 font-mono text-[11px] text-ink-muted">
        <span>↑ ↓ to move · ↵ to open</span>
        <span>Esc to close</span>
      </div>
    </Command.Dialog>
  );
}
