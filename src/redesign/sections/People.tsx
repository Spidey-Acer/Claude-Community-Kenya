import Image from "next/image";
import Link from "next/link";
import type { TeamMember } from "@/redesign/data/types";
import { Container } from "@/redesign/ui/Primitives";
import { CITIES, KENYA_MAINLAND } from "@/redesign/patterns/kenya-paths";
import { cn } from "@/redesign/lib/format";

/**
 * The organisers block: a large headline with an outlined pill at the top right, a small group
 * label, square grayscale portraits with rounded corners, the role, the name in a large size, and
 * small underlined city and LinkedIn links. One dashed open-role card closes the row.
 * Built on the page tokens, so it reads in dark (the default) and in light.
 * People and sources live in src/data/team.ts.
 */
export function People({
  team,
  id = "people-title",
  action = { href: "/team", label: "Meet the team" },
  className,
  surface = "bg-paper",
}: {
  team: TeamMember[];
  id?: string;
  action?: { href: string; label: string };
  className?: string;
  /** Section background; the home page passes the partners band surface so the two read as one. */
  surface?: string;
}) {
  const people = team.filter((t) => !t.placeholder);
  const openCity = CITIES.find((c) => c.name === "Mombasa")!;
  return (
    <section aria-labelledby={id} className={cn(surface, "py-24 text-ink sm:py-32", className)}>
      <Container>
        <div data-reveal className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6 pb-10">
          <h2 id={id} className="m-0 flex-[999_1_560px] text-balance text-[clamp(40px,5vw,68px)] font-normal leading-none text-ink">
            Run by people from your community.
          </h2>
          <Link href={action.href} className="inline-flex min-h-12 items-center justify-center rounded-full border border-ink/30 px-6 text-[15px] font-medium text-ink transition-colors hover:border-ink/60 hover:bg-ink/5">
            {action.label}
          </Link>
        </div>

        <p className="pb-3.5 text-sm font-medium text-ink-muted">Organisers</p>
        <ul className="grid max-w-[1360px] grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
          {people.map((m) => {
            const linkedIn = m.links.find((l) => l.label === "LinkedIn");
            return (
              <li key={m.id} data-reveal className="group flex flex-col gap-3.5">
                <div className="relative aspect-square w-full overflow-hidden rounded-[var(--card-radius)] bg-paper-alt">
                  {m.photo.src && (
                    <Image src={m.photo.src} alt={m.photo.alt} fill sizes="(min-width: 768px) 340px, 50vw" className="object-cover object-[center_20%] grayscale transition-transform duration-700 [transition-timing-function:var(--ease-reveal)] group-hover:scale-[1.03]" />
                  )}
                </div>
                <div>
                  <p className="text-[13px] font-medium text-ink-muted">{m.role}</p>
                  <h3 className="m-0 mt-1 text-[24px] font-normal leading-[1.05] text-ink sm:text-[32px]">{m.name}</h3>
                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
                    <Link href="/events" className="text-clay underline underline-offset-4 hover:text-clay-dark">{m.city}</Link>
                    {linkedIn && (
                      <a href={linkedIn.href} target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-4 hover:text-clay">
                        LinkedIn<span className="sr-only"> profile of {m.name} (opens in a new tab)</span>
                      </a>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
          <li data-reveal className="col-span-2 lg:col-span-1">
            {/* <Link
              href="/get-involved?role=host"
              className="flex aspect-[2/1] w-full flex-col items-center justify-center gap-2 rounded-[var(--card-radius)] border border-dashed border-ink/35 p-6 text-center text-ink transition-colors hover:border-clay hover:bg-ink/[.03] lg:aspect-square"
            > */}
              {/* <svg viewBox="-20 -10 540 650" aria-hidden="true" className="h-14 w-auto shrink-0 sm:h-16">
                <path d={KENYA_MAINLAND} fill="none" stroke="currentColor" strokeWidth="1.3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                <circle cx={openCity.x} cy={openCity.y} r="30" fill="var(--clay)" />
              </svg>
              <span className="text-[32px] font-normal leading-none sm:text-[40px]">{openCity.name}</span> */}
              {/* <span className="text-sm font-medium text-ink-soft">Open role: put your hand up.</span> */}
            {/* </Link> */}
          </li>
        </ul>
      </Container>
    </section>
  );
}
