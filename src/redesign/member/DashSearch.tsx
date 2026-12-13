"use client";

/**
 * Dashboard feature search. Same ⌘K gesture as the public site, a different index:
 * it answers "where is my team" or "add my LinkedIn" by opening that page.
 * Styled with the member shell tokens, so it does not look like the public palette.
 */
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useScrollLock } from "@/redesign/hooks/useScrollLock";
import { DASH_SEARCH_GROUPS, dashboardSearchItems } from "./dashboard-search";
import { DashIcon } from "./DashIcons";

export function DashSearch({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const items = dashboardSearchItems(role);
  useScrollLock(open);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen((current) => !current);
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
      label="Search the dashboard"
      overlayClassName="fixed inset-0 z-[300] bg-black/40"
      contentClassName="us cck-dash fixed inset-x-0 top-[12vh] z-[301] mx-auto w-[min(94vw,36rem)] overflow-hidden rounded-[16px] bg-surface! text-fg shadow-[var(--shadow-overlay)]"
    >
      <div className="flex items-center gap-3 border-b border-[var(--border)] px-4">
        <DashIcon name="search" className="size-4 shrink-0 text-fg-subtle" />
        <Command.Input
          placeholder="Find a feature, or ask where it is"
          className="h-12 w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle focus:outline-none focus-visible:outline-none!"
        />
        <kbd className="hidden rounded-md bg-subtle px-1.5 py-0.5 text-[12px] text-fg-subtle sm:block">Esc</kbd>
      </div>
      <Command.List className="max-h-[min(56vh,28rem)] overflow-y-auto overscroll-contain p-2">
        <Command.Empty className="px-4 py-10 text-center">
          <span className="block text-sm font-medium text-fg">Nothing matches that.</span>
          <span className="mt-1 block text-[13px] leading-5 text-fg-muted">Try profile, events, Impact Lab, or “where is my team”.</span>
        </Command.Empty>
        {DASH_SEARCH_GROUPS.map((group) => {
          const rows = items.filter((item) => item.group === group);
          if (rows.length === 0) return null;
          return (
            <Command.Group
              key={group}
              heading={group}
              className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[13px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-fg-subtle"
            >
              {rows.map((item) => (
                <Command.Item
                  key={item.href}
                  value={`${item.label} ${item.hint} ${item.keywords}`}
                  onSelect={() => go(item.href)}
                  className="flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2 text-sm text-fg data-[selected=true]:bg-subtle"
                >
                  <DashIcon name={item.icon} className="size-4 shrink-0 text-fg-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{item.label}</span>
                    <span className="block truncate text-[13px] leading-5 text-fg-muted">{item.hint}</span>
                  </span>
                  <span aria-hidden="true" className="text-fg-subtle">↵</span>
                </Command.Item>
              ))}
            </Command.Group>
          );
        })}
      </Command.List>
      <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-2.5 text-[13px] text-fg-subtle">
        <span>↑ ↓ to move · ↵ to open</span>
        <span>Esc to close</span>
      </div>
    </Command.Dialog>
  );
}
