import type { Metadata } from "next";
import { CtaBand, PageHero, PostCard } from "@/redesign/sections/Shared";
import { Container } from "@/redesign/ui/Primitives";
import { BeadRing } from "@/redesign/patterns/Patterns";
import { getPosts } from "@/redesign/lib/repository";

export const metadata: Metadata = { title: "Blog", description: "Guides, recaps and stories from the Claude Community Kenya." };

export default async function BlogPage() {
  const posts = await getPosts();
  const [lead, ...rest] = posts;
  return (
    <>
      <PageHero eyebrow="Blog" title={<>Notes from <em className="font-display text-clay">the room.</em></>} lead="Guides, event recaps and stories from builders across Kenya." />
      <section className="pb-24">
        <Container>
          {lead && (
            <div className="relative isolate overflow-hidden rounded-[var(--card-radius)]">
              <BeadRing size={460} className="pointer-events-none absolute -right-24 -top-24 -z-10 opacity-20" />
              <PostCard post={lead} large />
            </div>
          )}
          {!lead && (
            <p className="rounded-[var(--card-radius)] border border-dashed border-ink/15 px-6 py-16 text-center text-ink-soft">Blog posts will appear here soon.</p>
          )}
          <div className="mt-8 grid gap-6 empty:hidden md:grid-cols-2 lg:grid-cols-3">{rest.map((p) => <PostCard key={p.id} post={p} />)}</div>
        </Container>
      </section>
      <CtaBand title="Have a story to tell?" lead="Recaps, guides and build logs from members are welcome. Pitch it to us and we will help you shape it." />
    </>
  );
}
