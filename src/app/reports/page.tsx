import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, PageHero } from "@/redesign/sections/Shared";
import { Container } from "@/redesign/ui/Primitives";
import { BeadRing } from "@/redesign/patterns/Patterns";
import { getReports } from "@/redesign/lib/repository";
import { formatDate } from "@/redesign/lib/format";
import { toneClass, toneCycle } from "@/redesign/lib/tones";

export const metadata: Metadata = { title: "Reports", description: "Impact Lab results and Claude Conversations write-ups." };

export default async function ReportsPage() {
  const reports = await getReports();
  return (
    <>
      <PageHero eyebrow="Reports" title={<>What happened, <em className="font-display text-clay">in numbers.</em></>} lead="Impact Lab results, build-day winners and the published write-ups from Claude Conversations." />
      <section className="pb-24">
        <Container>
          {reports.length === 0 && (
            <p className="rounded-[var(--card-radius)] border border-dashed border-ink/15 px-6 py-16 text-center text-ink-soft">Reports will appear here soon.</p>
          )}
          <ol className="grid gap-5 empty:hidden md:grid-cols-2">
            {reports.map((r, i) => {
              const inner = (
                <>
                  {i === 0 && <BeadRing size={380} className="pointer-events-none absolute -right-20 -top-20 opacity-25" />}
                  <p className="cck-card-label relative">{r.kind} · {formatDate(r.date)}</p>
                  <div className="cck-card-foot relative pt-12">
                    <h2 className={`cck-card-title ${i === 0 ? "text-[2.2rem] sm:text-[2.6rem]" : "text-[1.75rem]"}`}>{r.title}</h2>
                    <p className="cck-card-body mt-3">{r.summary}</p>
                    <p className="cck-card-next mt-6">{r.external ? "Open the PDF" : "Read the report"} →{r.external && <span className="sr-only"> (opens in a new tab)</span>}</p>
                  </div>
                </>
              );
              const cls = `cck-card cck-card-hover group relative flex h-full min-h-[240px] flex-col overflow-hidden ${toneClass(i === 0 ? "clay" : toneCycle(i - 1))}`;
              return (
                <li key={r.id} className={i === 0 ? "md:col-span-2" : ""}>
                  {r.external ? <a href={r.href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a> : <Link href={r.href} className={cls}>{inner}</Link>}
                </li>
              );
            })}
          </ol>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
