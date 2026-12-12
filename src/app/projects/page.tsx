import type { Metadata } from "next";
import { toneClass, toneCycle } from "@/redesign/lib/tones";
import { CtaBand, PageHero } from "@/redesign/sections/Shared";
import { Chip, Container } from "@/redesign/ui/Primitives";
import { ButtonLink } from "@/redesign/ui/Button";
import { getProjects } from "@/redesign/lib/repository";
import { projects as staticProjects } from "@/redesign/data/projects";
import { cn } from "@/redesign/lib/format";

export const metadata: Metadata = { title: "Projects", description: "Open-source projects and build-day winners from the Claude Community Kenya." };

export default async function ProjectsPage() {
  const fromDb = await getProjects();
  // Their Project table first; our original list only when it is empty.
  const projects = fromDb.length ? fromDb : staticProjects;
  return (
    <>
      <PageHero eyebrow="Projects" title={<>Built here, <em className="font-display text-clay">in the open.</em></>} lead="Community tools and the winners from our build days. Want to contribute? Pick one and say hello.">
        <ButtonLink href="/showcase/submit" arrow>Submit your project</ButtonLink>
      </PageHero>
      <section className="pb-24">
        <Container>
          <ul className="grid gap-5 md:grid-cols-2">
            {projects.map((p, i) => (
              <li key={p.id} className={cn("cck-card cck-card-hover group relative overflow-hidden sm:p-8", i === 0 ? "tone-ink md:col-span-2 md:grid md:grid-cols-[1fr_auto] md:items-end md:gap-10" : toneClass(toneCycle(i - 1)))}>
                <div>
                  <div className="flex items-center gap-3">
                    <Chip tone={p.status === "Live" ? "clay" : i === 0 ? "ink" : "outline"}>{p.status}</Chip>
                    <span className={cn("font-body text-xs", i === 0 ? "text-on-dark-muted" : "text-ink-muted")}>{p.owner}</span>
                  </div>
                  <h2 className={cn("cck-card-title mt-8 text-4xl", i === 0 && "sm:text-5xl")}>{p.name}</h2>
                  <p className={cn("mt-3 max-w-2xl leading-relaxed", i === 0 ? "text-on-dark-soft" : "text-ink-soft")}>{p.description}</p>
                  <ul className="mt-5 flex flex-wrap gap-2">{p.stack.map((s) => <li key={s} className={cn("rounded-full px-3 py-1 font-body text-xs", "bg-paper-alt text-ink-soft")}>{s}</li>)}</ul>
                </div>
                <div className="mt-6 flex gap-4 text-sm font-semibold">
                  {p.demoUrl && <a href={p.demoUrl} className={i === 0 ? "text-clay-light hover:underline" : "text-clay hover:underline"}>See it live →</a>}
                  {p.codeUrl && <a href={p.codeUrl} className={i === 0 ? "text-on-dark hover:underline" : "text-ink hover:underline"}>Code</a>}
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <CtaBand title="Ship something with us." />
    </>
  );
}
