"use client";

/** Projects, Impact Labs and Applications, one at a time. */
import { useState, type KeyboardEvent, type ReactNode } from "react";

export function YoursTabs({ tabs }: { tabs: { key: string; label: string; count: number | null; panel: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0].key);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = tabs[(tabs.findIndex((t) => t.key === active) + step + tabs.length) % tabs.length].key;
    setActive(next);
    document.getElementById(`yours-tab-${next}`)?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label="Yours" onKeyDown={onKeyDown} className="mb-3 flex gap-1 overflow-x-auto rounded-card bg-paper-alt p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`yours-tab-${t.key}`}
            aria-selected={active === t.key}
            aria-controls={`yours-panel-${t.key}`}
            tabIndex={active === t.key ? 0 : -1}
            onClick={() => setActive(t.key)}
            className={`min-h-11 shrink-0 grow whitespace-nowrap rounded-ctl px-1.5 font-inter text-small font-semibold transition-colors ${
              active === t.key ? "bg-paper-card text-ink shadow-sm" : "text-ink-muted hover:text-ink"
            }`}
          >
            {t.label}
            {t.count ? <span className="ml-1 tabular-nums text-clay">{t.count}</span> : null}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.key} role="tabpanel" id={`yours-panel-${t.key}`} aria-labelledby={`yours-tab-${t.key}`} hidden={active !== t.key}>
          {t.panel}
        </div>
      ))}
    </>
  );
}
