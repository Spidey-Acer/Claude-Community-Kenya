/**
 * Section: a titled page section. The heading alone opens it (no label above),
 * then an optional lead and the children, revealed once on scroll.
 * `aria-labelledby` ties the region to its heading.
 */

import type { ReactNode } from "react";
import { Reveal } from "@/components/karibu/motion/Reveal";
import { SectionHeading } from "./SectionHeading";
import { LEAD, WRAP } from "./tokens";

interface SectionProps {
  id?: string;
  title: string;
  lead?: string;
  children: ReactNode;
}

export function Section({ id, title, lead, children }: SectionProps) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={`${WRAP} py-10 sm:py-12`}>
      <Reveal>
        <div className="max-w-[680px]">
          <SectionHeading id={headingId} title={title} />
          {lead && <p className={`${LEAD} mb-4`}>{lead}</p>}
        </div>
        {children}
      </Reveal>
    </section>
  );
}
