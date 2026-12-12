"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@/redesign/lib/format";
import { toneClass, type Tone } from "@/redesign/lib/tones";
import { filterLabel, kindLabel, levels, type Resource, type ResourceKind, type ResourceLevel } from "@/redesign/data/resources";
import { Mascot } from "./Mascot";

const kinds: ResourceKind[] = ["guide", "official", "community", "tool"];
const norm = (s: string) => s.toLowerCase().normalize("NFKD");

/** Search, filter chips, a featured row, and one grid grouped Start / Build / Ship. */
export function ResourcesLibrary({ items }: { items: Resource[] }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<ResourceKind | "all">("all");
  const [level, setLevel] = useState<ResourceLevel | null>(null);

  const query = norm(q.trim());
  const matches = useMemo(
    () => items.filter((r) => (kind === "all" || r.kind === kind) && (!level || r.level === level) && (!query || norm(`${r.title} ${r.reason} ${kindLabel[r.kind]} ${r.meta}`).includes(query))),
    [items, kind, level, query],
  );
  const filtering = kind !== "all" || level !== null || query !== "";
  const featured = items.filter((r) => r.featured);
  const countOf = (k: ResourceKind | "all") => (k === "all" ? items.length : items.filter((r) => r.kind === k).length);
  // While nothing is filtered, the "Start here" row holds the featured items, so the grid below skips them.
  const grid = filtering ? matches : matches.filter((r) => !r.featured);
  const reset = () => { setQ(""); setKind("all"); setLevel(null); };

  return (
    <div>
      <div role="search" className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative lg:w-[360px]">
          <label htmlFor="lib-search" className="sr-only">Search guides, docs, tools and community links</label>
          <svg viewBox="0 0 16 16" aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M7.2 12.2a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM14 14l-3.2-3.2" /></svg>
          <input
            id="lib-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search guides, docs and tools"
            autoComplete="off"
            className="h-11 w-full rounded-full border border-[var(--tone-paper-edge)] bg-paper-card pl-10 pr-4 text-[15px] text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay"
          />
        </div>
        <div role="group" aria-label="Filter by type" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:pb-0">
          <Chip active={kind === "all"} onClick={() => setKind("all")} count={countOf("all")}>All</Chip>
          {kinds.map((k) => <Chip key={k} active={kind === k} onClick={() => setKind(kind === k ? "all" : k)} count={countOf(k)}>{filterLabel[k]}</Chip>)}
        </div>
      </div>
      <div role="group" aria-label="Filter by level" className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[13px] text-ink-muted">Level</span>
        {levels.map((l) => <Chip key={l.id} active={level === l.id} onClick={() => setLevel(level === l.id ? null : l.id)} subtle>{l.label}</Chip>)}
        {filtering && <button type="button" onClick={reset} className="ml-1 rounded-[8px] px-2 py-1 text-[13px] text-ink-muted underline underline-offset-4 hover:text-ink">Clear filters</button>}
      </div>

      <p role="status" aria-live="polite" className="mt-6 text-[13px] text-ink-muted">
        {matches.length === 0 ? "No resources match." : filtering ? `${matches.length} of ${items.length} resources` : `${items.length} resources: ${countOf("guide")} guides and ${items.length - countOf("guide")} curated links`}
      </p>

      {!filtering && (
        <section aria-labelledby="featured-h" className="mt-4">
          <h2 id="featured-h" className="text-[13px] font-medium text-ink-muted">Start here</h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-3">
            {featured.map((r, i) => <li key={r.id}><Card r={r} large index={i} /></li>)}
          </ul>
        </section>
      )}

      {matches.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-[var(--card-radius)] border border-dashed border-[var(--tone-paper-edge)] px-6 py-14 text-center">
          <Mascot className="h-9 w-auto text-ink-muted" />
          <p className="cck-lib-title mt-5 text-[1.35rem] text-ink">Claude could not find that.</p>
          <p className="mt-1.5 max-w-sm text-[15px] text-ink-muted">Nothing matches {query ? <>&ldquo;{q.trim()}&rdquo;</> : "those filters"}. Try a shorter word, or clear the filters.</p>
          <button type="button" onClick={reset} className="mt-5 inline-flex h-10 items-center rounded-full bg-ink px-5 text-[14px] font-medium text-paper hover:opacity-90">Clear search and filters</button>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {levels.map((l) => {
            const group = grid.filter((r) => r.level === l.id);
            if (!group.length) return null;
            return (
              <section key={l.id} aria-labelledby={`lvl-${l.id}`}>
                <div className="flex items-baseline justify-between gap-4 border-b border-sand-2 pb-2.5">
                  <h2 id={`lvl-${l.id}`} className="cck-lib-title text-[1.35rem] text-ink">{l.label}<span className="ml-2 text-[13px] font-normal text-ink-muted">{group.length}</span></h2>
                  <p className="hidden text-[13px] text-ink-muted sm:block">{l.blurb}</p>
                </div>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map((r) => <li key={r.id}><Card r={r} /></li>)}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Chip({ children, active, onClick, count, subtle }: { children: React.ReactNode; active: boolean; onClick: () => void; count?: number; subtle?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay",
        active ? "border-ink bg-ink text-paper" : "border-[var(--tone-paper-edge)] bg-transparent text-ink-soft hover:bg-paper-card hover:text-ink",
        subtle && "h-8 px-3.5",
      )}
    >
      {children}
      {count !== undefined && <span className={cn("text-[12px] font-normal", active ? "text-paper/70" : "text-ink-muted")}>{count}</span>}
    </button>
  );
}

const kindTone: Record<ResourceKind, Tone> = { guide: "oat", official: "lavender", community: "sage", tool: "blush" };
const featuredTone: Tone[] = ["ink", "clay", "lavender"];

function Card({ r, large, index = 0 }: { r: Resource; large?: boolean; index?: number }) {
  const tone = large ? featuredTone[index % featuredTone.length] : kindTone[r.kind];
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="cck-card-label">{kindLabel[r.kind]}</span>
        <span className="cck-card-label">{r.meta}</span>
      </span>
      <span className={cn("cck-card-foot block", large ? "pt-10" : "pt-6")}>
        <span className={cn("cck-card-title flex items-start justify-between gap-2", large ? "text-[1.6rem]" : "text-[1.25rem]")}>
          <span>{r.title}</span>
          <span aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--t-soft)] transition-transform group-hover:translate-x-0.5">{r.external ? "↗" : "→"}</span>
        </span>
        <span className="cck-card-body mt-2 block">{r.reason}</span>
      </span>
      {r.external && <span className="sr-only"> (opens in a new tab)</span>}
    </>
  );
  const cls = cn("cck-card cck-card-hover group flex h-full flex-col", toneClass(tone), large ? "min-h-[230px]" : "min-h-[180px] cck-card-dense");
  return r.external ? <a href={r.href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a> : <Link href={r.href} className={cls}>{body}</Link>;
}
