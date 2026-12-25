import { formatForCohort } from "@/lib/impact-lab/event-format";

/** What the judge screens call the things being scored: entries on a solo night. */
export function judgeWords(cohort: string) {
  const solo = Boolean(formatForCohort(cohort).shortEntry);
  const many = solo ? "entries" : "teams";
  return {
    solo,
    count: (n: number) => `${n} ${n === 1 ? (solo ? "entry" : "team") : many}`,
    loading: `Loading ${many}…`,
    loadError: `Could not load the ${many}.`,
    none: `No ${many} are published yet.`,
    search: solo ? "Name or project" : "Table, team, project or member",
    noMatch: solo ? "No entry matches that." : "No team matches that.",
    pick: solo ? "Pick an entry from the list to score it." : "Pick a team from the list to score it.",
    noSubmission: solo
      ? "No written entry came in. Score the live demo on what you see and hear: a missing form is not itself a mark against them."
      : "This team did not file the form. Score the live demo on what you see and hear — a missing form is not itself a mark against them.",
    feedback: solo ? "What should this builder hear? (optional)" : "What should this team hear? (optional)",
  };
}
