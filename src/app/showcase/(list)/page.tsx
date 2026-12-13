import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/redesign/sections/Shared";
import { ShowcaseFeed } from "@/redesign/showcase/ShowcaseFeed";
import { Container } from "@/redesign/ui/Primitives";
import { ButtonLink } from "@/redesign/ui/Button";
import { getShowcase } from "@/redesign/lib/repository";

export const metadata: Metadata = { title: "Showcase", description: "Projects, demos, tools, prompts and MCP servers built by the Claude Community Kenya." };

export default async function ShowcasePage() {
  const posts = await getShowcase();
  return (
    <>
      <PageHero eyebrow="Showcase" title={<>Look what <em className="font-display text-clay">Kenya built.</em></>} lead="Projects, demos, tools, prompts, workflows and MCP servers from members. Share yours and it could be featured next.">
        <div className="flex flex-wrap items-center gap-4">
          <ButtonLink href="/showcase/submit" arrow>Share your work</ButtonLink>
          <p className="text-sm text-ink-muted">Sample posts for this preview.</p>
        </div>
      </PageHero>
      <section className="pb-24">
        <Container><ShowcaseFeed initial={posts} /></Container>
      </section>
      <CtaBand />
    </>
  );
}
