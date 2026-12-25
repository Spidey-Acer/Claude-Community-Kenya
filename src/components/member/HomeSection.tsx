/** A section of the member home: serif heading, an optional link beside it, and the quiet failed line. */
import Link from "next/link";
import type { ReactNode } from "react";
import { H2, LINK, META } from "@/components/karibu/kit/tokens";

export const PANEL = "rounded-card border border-sand bg-paper-card p-4 sm:p-5";

export function HomeSection({ id, title, aside, className = "", children }: {
  id?: string;
  title: string;
  aside?: { label: string; href: string };
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-label={title} className={`min-w-0 scroll-mt-20 ${className}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
        <h2 className={H2}>{title}</h2>
        {aside && <Link href={aside.href} className={`${LINK} !text-small`}>{aside.label}</Link>}
      </div>
      {children}
    </section>
  );
}

export function CouldNotLoad({ what }: { what: string }) {
  return <p role="status" className={`${PANEL} ${META}`}>We could not load {what}. Refresh to try again.</p>;
}
