import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { checkApiPermission } from "@/lib/rbac";
import { validCohort } from "@/lib/impact-lab/event-lifecycle";
import { getEventByCohort } from "@/lib/impact-lab/event-store";
import { extractFinals } from "@/lib/impact-lab/finals";
import { readJudgeSession } from "@/lib/impact-lab/judge-access";
import { extractFrozenTeams } from "@/lib/impact-lab/member";
import { resolveRubric } from "@/lib/impact-lab/rubric-store";
import { PrintButton } from "./PrintButton";

/**
 * Paper score sheet, for when the venue's internet gives up. Print one per
 * judge once entries close; before that it prints blank rows. Scores written
 * here are typed into the judging screen when the connection is back, which is
 * why the columns follow the live rubric. Black on white whatever the theme,
 * because it is meant for a printer.
 */
export const metadata: Metadata = {
  title: "Score sheet | Claude Community Kenya",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Blank rows after the entries, for people whose entry never arrived. */
const SPARE_ROWS = 10;
/** Rows on an all-blank sheet, printed before anyone has entered. */
const BLANK_ROWS = 40;

/** White and black whatever the theme: this page goes to a printer. */
const PAPER = { background: "#fff", color: "#000" } as const;

const CELL = "border border-black px-2 py-2 text-left align-top";

export default async function ScoreSheetPage({ searchParams }: { searchParams: Promise<{ cohort?: string }> }) {
  const cohort = validCohort((await searchParams).cohort);
  const allowed = (await readJudgeSession()) || (await checkApiPermission("impact-lab", "view")).authorized;
  const event = cohort && allowed ? await getEventByCohort(cohort) : null;
  if (!event) {
    return (
      <main className="karibu min-h-screen p-8" style={PAPER}>
        <p>{allowed ? "There is no event at this address." : "Sign in at /judge or /admin first, then reload."}</p>
      </main>
    );
  }

  const [rubric, run] = await Promise.all([
    resolveRubric(event.cohort),
    prisma.impactLabMatchRun.findFirst({
      where: { cohort: event.cohort, isFinal: true },
      orderBy: { createdAt: "desc" },
      select: { id: true, result: true },
    }),
  ]);
  const submissions = await prisma.impactLabSubmission.findMany({
    where: { runId: run?.id ?? "" },
    select: { teamId: true, projectName: true },
  });
  const projectByTeam = new Map(submissions.map((s) => [s.teamId, s.projectName]));
  const entries = (extractFrozenTeams(run?.result) ?? [])
    .filter((team) => projectByTeam.has(team.id))
    .map((team) => ({ id: team.id, name: team.name, projectName: projectByTeam.get(team.id) ?? "" }));
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const finalists = (extractFinals(run?.result)?.order ?? []).flatMap((id) => byId.get(id) ?? []);

  const table = (rows: { id: string; name: string; projectName: string }[], spare: number) => (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr>
          <th className={`${CELL} w-10`}>No.</th>
          <th className={CELL}>Name and build</th>
          {rubric.criteria.map((criterion) => (
            <th key={criterion.key} className={`${CELL} w-20`}>
              {criterion.label}
              <span className="block font-normal">
                {criterion.min} to {criterion.max}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.id} className="break-inside-avoid">
            <td className={CELL}>{index + 1}</td>
            <td className={CELL}>
              <strong>{row.name}</strong>
              <span className="block">{row.projectName}</span>
            </td>
            {rubric.criteria.map((criterion) => (
              <td key={criterion.key} className={CELL} />
            ))}
          </tr>
        ))}
        {Array.from({ length: spare }, (_, index) => (
          <tr key={`spare-${index}`} className="break-inside-avoid">
            <td className={`${CELL} h-12`}>{rows.length + index + 1}</td>
            <td className={CELL} />
            {rubric.criteria.map((criterion) => (
              <td key={criterion.key} className={CELL} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <main className="karibu min-h-screen p-6 font-inter print:p-0" style={PAPER}>
      <div className="mb-4 flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold">
            {event.titleLead} {event.titleAccent}: score sheet
          </h1>
          <p className="mt-1">Judge: ______________________________</p>
        </div>
        <PrintButton />
      </div>
      <ul className="mb-4 text-sm">
        {rubric.criteria.map((criterion) => (
          <li key={criterion.key}>
            <strong>
              {criterion.label} ({criterion.weight})
            </strong>{" "}
            {criterion.guidance}
          </li>
        ))}
      </ul>
      {finalists.length > 0 && (
        <section className="mb-8 break-after-page">
          <h2 className="mb-2 text-xl font-bold">Finalists, in pitch order</h2>
          {table(finalists, 0)}
        </section>
      )}
      <h2 className="mb-2 text-xl font-bold">All entries</h2>
      {table(entries, entries.length > 0 ? SPARE_ROWS : BLANK_ROWS)}
    </main>
  );
}
