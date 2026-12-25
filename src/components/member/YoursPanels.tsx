/** What sits under each of the member's tabs, with an honest empty state and its own button. */
import Link from "next/link";
import { BADGE, BTN_OUTLINE, LINK, META } from "@/components/karibu/kit/tokens";
import type { LabEntry } from "@/lib/member/labs";
import type { MyApplication, MyProject, Plain } from "@/lib/member/yours";
import { PANEL } from "./HomeSection";
import { dayLabel } from "./dates";

const TONE: Record<Plain, string> = {
  "We are reading it": "bg-paper-alt text-clay",
  Accepted: "bg-paper-alt text-success",
  Published: "bg-paper-alt text-success",
  "Not this time": "bg-paper-alt text-ink-muted",
};
const NAME = "break-words font-inter text-body font-semibold text-ink";
const ROW = "border-t border-sand py-3 first:border-t-0 first:pt-0 last:pb-0";
const Status = ({ value }: { value: Plain }) => <span className={`${BADGE} shrink-0 ${TONE[value]}`}>{value}</span>;

function Empty({ text, label, href }: { text: string; label: string; href: string }) {
  return (
    <div className={PANEL}>
      <p className="mb-4 font-inter text-body text-ink-soft">{text}</p>
      <Link href={href} className={`w-full sm:w-auto ${BTN_OUTLINE}`}>{label}</Link>
    </div>
  );
}

export function ProjectsPanel({ projects }: { projects: MyProject[] }) {
  if (projects.length === 0) return <Empty text="You have not posted a project yet." label="Share a project" href="/showcase/submit" />;
  return (
    <ul className={PANEL}>
      {projects.map((p) => (
        <li key={p.slug} className={ROW}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            {p.status === "Published" ? (
              <Link href={`/showcase/${p.slug}`} className={`-my-2 inline-flex min-h-11 items-center ${NAME} hover:text-clay`}>{p.title}</Link>
            ) : (
              <p className={NAME}>{p.title}</p>
            )}
            <Status value={p.status} />
          </div>
          <p className={`mt-1 ${META}`}>
            {[
              p.reactions > 0 && `${p.reactions} ${p.reactions === 1 ? "reaction" : "reactions"}`,
              p.comments > 0 && `${p.comments} ${p.comments === 1 ? "comment" : "comments"}`,
              dayLabel(new Date(p.createdAt)),
            ].filter(Boolean).join(", ")}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function LabsPanel({ labs, unconfirmed }: { labs: LabEntry[]; unconfirmed: boolean }) {
  if (unconfirmed) return <p className={`${PANEL} font-inter text-body text-ink-soft`}>Confirm your email address to see your labs.</p>;
  if (labs.length === 0) return <Empty text="No Impact Lab under this account yet." label="See events" href="/events" />;
  return (
    <ul className={PANEL}>
      {labs.map((l) => (
        <li key={l.cohort} className={ROW}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className={NAME}>{l.eventName}</p>
            {l.result && <span className={`${BADGE} shrink-0 bg-paper-alt text-clay`}>{l.result}</span>}
          </div>
          <p className="mt-1 font-inter text-small text-ink-soft">
            {l.solo
              ? (l.projectName ? `Your entry: ${l.projectName}` : "Solo build, no entry from you")
              : l.teamName ? `${l.teamName}${l.projectName ? `, ${l.projectName}` : ""}` : "Not on a team yet"}
          </p>
          <p className="flex flex-wrap gap-x-5">
            <Link href={`/dashboard/impact-lab?cohort=${encodeURIComponent(l.cohort)}`} className={`${LINK} !text-small`}>Open</Link>
            {l.cardPath && <Link href={l.cardPath} className={`${LINK} !text-small`}>Share card</Link>}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function ApplicationsPanel({ applications }: { applications: MyApplication[] }) {
  if (applications.length === 0) return <Empty text="Nothing sent in yet. Talks, ideas and volunteering all start here." label="Get involved" href="/get-involved" />;
  return (
    <ul className={PANEL}>
      {applications.map((a) => (
        <li key={`${a.kind}-${a.id}`} className={ROW}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className={`min-w-0 ${NAME}`}>{a.title}</p>
            <Status value={a.status} />
          </div>
          <p className={`mt-1 ${META}`}>{a.kind}, sent {dayLabel(new Date(a.createdAt))}</p>
        </li>
      ))}
    </ul>
  );
}
