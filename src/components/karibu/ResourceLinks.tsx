/**
 * ResourceLinks: the "#links" section of /resources, the curated link
 * directory from src/data/resources.ts grouped by category. Each group shows
 * its first three links; the rest sit behind a native `<details>` "Show all",
 * so the page stays short on a phone and still works with no JavaScript. Link
 * text is the resource name, never the raw URL. Server component.
 */

import { Reveal } from "@/components/karibu/motion/Reveal";
import { LEAD, NewTabNote, SectionHeading, WRAP } from "@/components/karibu/kit";
import { toneClass, toneFor } from "@/lib/tones";
import { getResourceCategories, getResourcesByCategory } from "@/data/resources";
import type { Resource } from "@/data/resources";

const VISIBLE_LINKS = 3;
const LINK_ROW =
  "flex min-h-11 items-center break-words py-2 font-inter text-body text-ink transition-colors hover:text-clay active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay";

/** Renders one resource as a single tappable link row. */
function LinkRow({ resource }: { resource: Resource }) {
  return (
    <li id={resource.id} className="scroll-mt-24">
      <a href={resource.url} target="_blank" rel="noopener noreferrer" className={LINK_ROW}>
        <span className="min-w-0">{resource.title}</span>
        <NewTabNote />
      </a>
    </li>
  );
}

/** Renders one resource category: its heading and the links in it, with the overflow behind a toggle. */
function LinkGroup({ category }: { category: string }) {
  const resources = getResourcesByCategory(category);
  const shown = resources.slice(0, VISIBLE_LINKS);
  const rest = resources.slice(VISIBLE_LINKS);
  return (
    <div className={`cck-card cck-card-dense h-full !gap-1 ${toneClass(toneFor(category))}`}>
      <p className="cck-card-label">{resources.length} {resources.length === 1 ? "link" : "links"}</p>
      <h3 className="cck-card-title mb-1 !text-subtitle">{category}</h3>
      <ul className="divide-y divide-sand border-y border-sand">
        {shown.map((resource) => (
          <LinkRow key={resource.id} resource={resource} />
        ))}
      </ul>
      {rest.length > 0 && (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center font-inter text-body font-semibold text-clay hover:text-clay-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay [&::-webkit-details-marker]:hidden">
            Show all<span className="sr-only">{` ${category} links`}</span>
          </summary>
          <ul className="divide-y divide-sand border-b border-sand">
            {rest.map((resource) => (
              <LinkRow key={resource.id} resource={resource} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function ResourceLinks() {
  const categories = getResourceCategories();
  return (
    <section id="links" aria-labelledby="links-heading" className={`${WRAP} scroll-mt-24 py-10 sm:py-12`}>
      <SectionHeading id="links-heading" title="Curated links" />
      <p className={`${LEAD} mb-6 max-w-[640px]`}>
        Tools, docs and communities worth bookmarking, picked for Kenyan developers.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {categories.map((category, index) => (
          <Reveal key={category} index={index % 6} className="min-w-0 [&>*]:h-full">
            <LinkGroup category={category} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
