/** A solo night never promises a team: every word a member or judge reads on it. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));

import { ResultsView, type ResultsViewProps } from "@/app/dashboard/impact-lab/ResultsView";
import { decidedByNote, didNotSubmitLine, resultsSubtitle } from "@/app/dashboard/impact-lab/resultsViewCopy";
import { judgeWords } from "@/app/judge/judge-words";
import { TeamDetail } from "@/app/judge/TeamDetail";
import { timerTone } from "@/app/judge/timer-tone";
import { formatForCohort, SEASON_FINALE_COHORT as FINALE } from "@/lib/impact-lab/event-format";
import { serializeRubric } from "@/lib/impact-lab/judging";
import { IMPACT_LAB_RUBRIC } from "@/lib/impact-lab/judging-rubrics";
import { soloCopy, type SoloStage } from "../solo-event-copy";

const BANNED = /\bteams?\b|teammate|matching/i;
const TEAM_COHORT = "impact-lab-2026-07";
const text = (html: string) => html.replace(/<[^>]*>/g, " ");

describe("the member's card and panel for a solo event", () => {
  const states = (["before", "open", "closed", "published"] as SoloStage[]).flatMap((stage) =>
    [
      { registered: false, entered: false },
      { registered: true, entered: false },
      { registered: true, entered: true },
    ].map((who) => ({ cohort: FINALE, stage, ...who })),
  );

  it("never mentions a team or matching", () => {
    for (const state of states) expect(JSON.stringify(soloCopy(state))).not.toMatch(BANNED);
  });
  it("links to the entry page only while entries are open, and to the results once published", () => {
    for (const state of states) {
      const href = soloCopy(state).action?.href ?? null;
      const wanted = { before: null, closed: null, open: `/enter/${FINALE}`, published: `/dashboard/impact-lab?cohort=${FINALE}` };
      expect(href).toBe(wanted[state.stage]);
    }
  });
  it("says it is solo, what to bring, and when the entry is in", () => {
    const before = soloCopy({ cohort: FINALE, stage: "before", registered: true, entered: false });
    expect(before.title).toMatch(/solo/i);
    expect(before.description).toMatch(/laptop/i);
    expect(soloCopy({ cohort: FINALE, stage: "open", registered: true, entered: true }).title).toBe("Your entry is in");
  });
});

describe("published results", () => {
  const results: ResultsViewProps["results"] = {
    publishedAt: "2027-01-01T03:00:00.000Z",
    announcementMode: "podium",
    overall: [{ rank: 1, teamId: "a", projectName: "Gleam" }],
    trackWinners: [],
    ranking: [{ rank: 1, teamId: "a", projectName: "Gleam", track: "Solo builds", basis: "demo", trackPosition: 1, trackOf: 1 }],
    unranked: [],
  };
  const page = (cohort: string) =>
    text(
      renderToStaticMarkup(
        createElement(ResultsView, { results, cohort, viewerHadTeam: true, rubric: serializeRubric(IMPACT_LAB_RUBRIC) }),
      ),
    );

  it("speaks of entries on a solo night and of teams otherwise", () => {
    expect(page(FINALE)).not.toMatch(BANNED);
    expect(page(FINALE)).toContain("You did not send an entry");
    expect(page(TEAM_COHORT)).toContain("Your team did not submit");
  });
  it("words the closing notes and subtitle for a solo night", () => {
    for (const note of [decidedByNote(true, false, "podium", true), decidedByNote(false, true, "podium", true), decidedByNote(false, false, "podium", true)]) {
      expect(note).not.toMatch(BANNED);
    }
    expect(didNotSubmitLine(true, true)).not.toMatch(BANNED);
    expect(resultsSubtitle({ cohortActive: true, published: false, projectName: null, solo: true })).not.toMatch(BANNED);
    expect(resultsSubtitle({ cohortActive: true, published: false, projectName: null })).toContain("your team");
  });
});

describe("the judges' words", () => {
  it("counts entries on a solo night and teams otherwise", () => {
    const solo = judgeWords(FINALE);
    expect(solo.count(1)).toBe("1 entry");
    expect(solo.count(3)).toBe("3 entries");
    expect([solo.loading, solo.loadError, solo.none, solo.search, solo.noMatch, solo.noSubmission, solo.feedback].join(" ")).not.toMatch(BANNED);
    const team = judgeWords(TEAM_COHORT);
    expect(team.count(2)).toBe("2 teams");
    expect(team.feedback).toContain("this team");
  });
  it("opens an entry with no written form without calling it a team", () => {
    const detail = (cohort: string) =>
      text(
        renderToStaticMarkup(
          createElement(TeamDetail, {
            team: { teamId: "a", teamName: "Amani", table: null, trackKey: null, trackLabel: "Solo builds", memberCount: 1, members: [], submission: null, track: "", leaderName: null },
            rubric: { ...IMPACT_LAB_RUBRIC, criteria: [{ ...IMPACT_LAB_RUBRIC.criteria[0], guidance: "Does it help?" }] }, format: formatForCohort(cohort), isOnStage: false, sheet: {}, feedback: "",
            savedAtLabel: null, dirty: false, saving: false, error: null, assistError: null, assist: undefined, assisting: false,
            onScore() {}, onFeedback() {}, onSave() {}, onAskClaude() {},
          }),
        ),
      );
    expect(detail(FINALE)).not.toMatch(BANNED);
    expect(detail(TEAM_COHORT)).toContain("This team did not file the form");
  });
});

describe("the pitch timer", () => {
  it("gives the last minute a look of its own", () => {
    const tones = [timerTone(61), timerTone(60), timerTone(10)];
    expect(new Set(tones).size).toBe(3);
    expect(tones[1]).toContain("bg-band-bg");
  });
});

describe("a member whose address is not confirmed", () => {
  const read = (stage: SoloStage) => soloCopy({ cohort: FINALE, stage, registered: false, entered: false, unverified: true });

  it("is asked to confirm it, never told there is no entry", () => {
    for (const stage of ["before", "open", "closed", "published"] as SoloStage[]) {
      expect(read(stage).title).toBe("Confirm your email first");
      expect(JSON.stringify(read(stage))).not.toMatch(/no entry/i);
    }
  });
  it("is offered the entry page while it is open, and no link back to results", () => {
    expect(read("open").action?.href).toBe(`/enter/${FINALE}`);
    expect(read("closed").action).toBeNull();
    expect(read("published").action).toBeNull();
  });
});
