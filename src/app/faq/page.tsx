import type { Metadata } from "next";
import { CtaBand, FaqList, PageHero } from "@/redesign/sections/Shared";
import { Container } from "@/redesign/ui/Primitives";
import { getFaqs } from "@/redesign/lib/repository";
import { site } from "@/redesign/data/site";

export const metadata: Metadata = { title: "FAQ", description: "Answers to common questions about Claude Community Kenya, events and Claude." };

export default async function FaqPage() {
  const faqs = await getFaqs();
  const groups = (["General", "Events", "Technical"] as const).map((c) => ({ c, items: faqs.filter((f) => f.category === c) }));
  return (
    <>
      <PageHero eyebrow="FAQ" title={<>Questions? <em className="font-display text-clay">Ask away.</em></>} lead="The questions people ask us most. If yours is not here, ask in the WhatsApp group and someone will answer." />
      <section className="pb-24">
        <Container className="grid gap-12 lg:grid-cols-[240px_minmax(0,1fr)]">
          <nav aria-label="FAQ sections" className="lg:sticky lg:top-24 lg:self-start">
            <ul className="flex gap-2 lg:flex-col">
              {groups.map((g) => <li key={g.c}><a href={`#${g.c.toLowerCase()}`} className="flex items-center justify-between gap-3 rounded-full border border-sand-2 bg-paper-card px-4 py-2 text-sm font-semibold text-ink hover:border-clay hover:text-clay-dark lg:rounded-xl">{g.c}<span className="text-xs text-ink-muted">{g.items.length}</span></a></li>)}
            </ul>
          </nav>
          <div className="space-y-14">
            {groups.map((g) => (
              <section key={g.c} id={g.c.toLowerCase()} className="scroll-mt-24">
                <h2 className="mb-5 text-4xl text-ink">{g.c}</h2>
                <FaqList items={g.items} />
              </section>
            ))}
            <p className="cck-card tone-oat text-ink-soft">Still stuck? Email <a className="font-semibold text-clay underline underline-offset-4" href={`mailto:${site.email}`}>{site.email}</a> or ask in the WhatsApp group.</p>
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
