/**
 * ArticleLayout: the one reading layout for the Learn guides. In order: the
 * back link to Learn, the page's h1, the lead, an optional meta line (only
 * where a real date exists), optional sticky jump links, then one unboxed
 * reading column (`max-w-prose`, 24px between blocks). `ArticleSection` is a
 * titled, linkable section inside that column; `ArticleTip` is a plain aside
 * with a clay rule. Server components, no state.
 */

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { H1, H2, LEAD, META, SUBHEAD, WRAP } from "./kit/tokens";
import { titleStep } from "@/components/karibu/kit/title-step";

export interface JumpLink {
  /** The id of an `ArticleSection` on the same page. */
  id: string;
  label: string;
}

interface ArticleLayoutProps {
  title: string;
  lead?: string;
  /** A real fact such as a publish date. Never an invented reading time. */
  meta?: string;
  /** One chip per section that exists on the page. Hidden below two links. */
  jumpLinks?: JumpLink[];
  /** The back link above the title. Defaults to "Back to Learn". */
  back?: { href: string; label: string };
  children: ReactNode;
}

/** Inline link inside article prose (exempt from the 44px target rule: it sits in a sentence). */
export const ARTICLE_LINK = "font-semibold text-clay underline underline-offset-2 hover:text-clay-dark";
/** Inline `code` inside article prose. Mono stays on code elements only. */
export const ARTICLE_CODE = "font-mono text-small text-ink";

const MIN_JUMP_LINKS = 2;
const DEFAULT_BACK = { href: "/resources", label: "Back to Learn" };
/** Clears the sticky site header (56px) and the sticky jump row (44px + padding). */
const SECTION_SCROLL_OFFSET = "scroll-mt-32";

export function ArticleLayout({ title, lead, meta, jumpLinks = [], back = DEFAULT_BACK, children }: ArticleLayoutProps) {
  return (
    <article className="pb-16">
      <div className={`${WRAP} pt-4`}>
        <Link
          href={back.href}
          className="inline-flex min-h-11 items-center gap-2 font-inter text-small font-semibold text-ink-soft transition-colors hover:text-clay"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
        <header className="mt-2 max-w-prose space-y-3">
          <h1 data-title={titleStep(title)} className={H1}>{title}</h1>
          {lead ? <p className={LEAD}>{lead}</p> : null}
          {meta ? <p className={META}>{meta}</p> : null}
        </header>
      </div>

      {jumpLinks.length >= MIN_JUMP_LINKS ? (
        <nav
          aria-label="On this page"
          className="sticky top-header z-10 mt-6 border-y border-sand bg-paper"
        >
          <ul className={`${WRAP} flex gap-2 overflow-x-auto py-2`}>
            {jumpLinks.map((link) => (
              <li key={link.id} className="shrink-0">
                <a
                  href={`#${link.id}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-sand bg-paper-card px-4 font-inter text-small font-semibold text-ink transition-colors hover:border-clay hover:text-clay"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <div className={`${WRAP} mt-8`}>
        <div className="max-w-prose space-y-6 font-inter text-body text-ink-soft">{children}</div>
      </div>
    </article>
  );
}

interface ArticleSectionProps {
  id: string;
  title: string;
  children: ReactNode;
}

export function ArticleSection({ id, title, children }: ArticleSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={`${SECTION_SCROLL_OFFSET} space-y-6 pt-6`}>
      <h2 id={`${id}-heading`} className={H2}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function ArticleTip({ children }: { children: ReactNode }) {
  return <aside className="border-l-4 border-clay bg-paper-card py-3 pl-4 pr-3 text-body sm:text-small text-ink-soft">{children}</aside>;
}

export interface ArticleLinkCard {
  href: string;
  title: string;
  description: string;
}

/** A stack of whole-card links, used for "Next steps" at the end of a guide. */
export function ArticleLinkCards({ items }: { items: ArticleLinkCard[] }) {
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            className="group block space-y-1 rounded-card border border-sand bg-paper-card p-5 transition-colors hover:border-clay"
          >
            <span className={`${SUBHEAD} block text-clay group-hover:underline`}>{item.title}</span>
            <span className="block text-body sm:text-small text-ink-soft">{item.description}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
