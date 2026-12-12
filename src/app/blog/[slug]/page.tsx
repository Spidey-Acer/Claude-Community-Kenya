import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb, CtaBand, PostCard } from "@/redesign/sections/Shared";
import { Chip, Container } from "@/redesign/ui/Primitives";
import { KikoiRule } from "@/redesign/patterns/Patterns";
import { getPost, getPosts } from "@/redesign/lib/repository";
import { PostBody } from "@/redesign/sections/PostBody";
import { formatDate } from "@/redesign/lib/format";

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getPost((await params).slug);
  return p ? { title: p.title, description: p.excerpt } : { title: "Post not found" };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [post, all] = await Promise.all([getPost(slug), getPosts()]);
  if (!post) notFound();
  const more = all.filter((p) => p.slug !== slug).slice(0, 3);
  return (
    <>
      <article>
        <header className="relative isolate overflow-hidden bg-paper">
          <div aria-hidden="true" className="beads-field absolute inset-0 -z-10 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
          <Container size="md" className="pb-12 pt-10">
            <Breadcrumb items={[{ href: "/blog", label: "Blog" }, { label: post.title }]} />
            <div className="mt-10 flex flex-wrap gap-2">{post.tags.map((t) => <Chip key={t}>{t}</Chip>)}</div>
            <h1 className="mt-5 text-[2.6rem] leading-[1.03] tracking-[-0.02em] text-ink sm:text-6xl">{post.title}</h1>
            <p className="mt-5 text-xl leading-relaxed text-ink-soft">{post.excerpt}</p>
            <div className="mt-8 flex items-center gap-4 border-y border-sand-2 py-4">
              <span className="bead-ring grid size-12 place-items-center rounded-full p-[3px]"><span className="grid size-full place-items-center rounded-full bg-paper-card font-serif text-lg text-ink">{post.author.name[0]}</span></span>
              <div className="text-sm">
                <p className="font-semibold text-ink">{post.author.name}</p>
                <p className="text-ink-muted">{post.author.role} · {formatDate(post.publishedAt)} · {post.readingMinutes} min read</p>
              </div>
            </div>
          </Container>
        </header>
        <Container size="md" className="pb-20">
          <div className="prose-cck">
            <PostBody markdown={post.markdown} fallback={post.excerpt} author={post.author.name} />
          </div>
        </Container>
      </article>
      <KikoiRule />
      <section className="bg-paper-alt py-20">
        <Container>
          <h2 className="text-4xl text-ink">Keep reading</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">{more.map((p) => <PostCard key={p.id} post={p} />)}</div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
