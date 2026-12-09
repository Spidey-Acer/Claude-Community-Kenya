"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ShowcaseCategory, ShowcasePost } from "@/redesign/data/types";
import { cn, formatDate } from "@/redesign/lib/format";
import { toneClass, toneFor } from "@/redesign/lib/tones";

const cats: ("All" | ShowcaseCategory)[] = ["All", "Projects", "Demos", "Tools", "Prompts", "Workflows", "MCP servers"];

/** Showcase posts from the server (their showcase query), filtered by category on the client. */
export function ShowcaseFeed({ initial }: { initial: ShowcasePost[] }) {
  const [cat, setCat] = useState<(typeof cats)[number]>("All");
  const list = useMemo(() => initial.filter((p) => cat === "All" || p.category === cat), [initial, cat]);

  return (
    <div>
      <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
        {cats.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cn("h-10 rounded-full border px-4 text-sm font-semibold transition-colors", cat === c ? "border-ink bg-ink text-paper-card" : "border-sand-2 bg-paper-card text-ink-soft hover:border-ink-faint hover:text-ink")}>{c}</button>
        ))}
      </div>
      <div className="mt-8" aria-live="polite">
        {list.length === 0 ? (
          <p className="rounded-[var(--card-radius)] border border-dashed border-[var(--tone-paper-edge)] p-10 text-center text-ink-soft">Nothing in {cat === "All" ? "the showcase" : cat} yet. Be the first to share one.</p>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <li key={p.id} className={cn("group relative flex flex-col cck-card cck-card-hover", toneClass(toneFor(p.category)))}>
                <div className="flex items-center justify-between">
                  <span className="cck-card-label">{p.category}</span>
                  <span className="cck-card-label">{formatDate(p.createdAt, { day: "numeric", month: "short" })}</span>
                </div>
                <h3 className="cck-card-title mt-10">
                  <Link href={`/showcase/${p.slug}`} className="after:absolute after:inset-0">{p.title}</Link>
                </h3>
                <p className="cck-card-body mt-2 flex-1">{p.summary}</p>
                {p.tags.length > 0 && <div className="mt-5 flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="cck-pill">{t}</span>)}</div>}
                <div className="mt-5 flex items-center justify-between border-t border-sand-2 pt-4 text-sm text-ink-muted">
                  <span>{p.author.name}</span>
                  <span>{p.reactions} upvotes · {p.comments} comments</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
