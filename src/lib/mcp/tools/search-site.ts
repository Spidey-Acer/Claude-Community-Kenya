import { z } from "zod"
import { faqs } from "@/data/faq"
import { resources } from "@/data/resources"
import { eventSummary } from "./events"
import { resourceItem } from "./list-resources"
import { showcaseProjects } from "./projects"
import { MAX_PROJECTS, readArticles, readCancelledSlugs, readEvents, readGuides } from "./readers"
import { articleSummary, guideSummary } from "./reading"
import { clean, defineTool, limitInput, page } from "./shared"

const KINDS = ["event", "article", "guide", "resource", "project", "question"] as const
type Kind = (typeof KINDS)[number]

interface Match {
  kind: Kind
  title: string
  summary: string
  page: string
}

const EVENT_NOTE: Partial<Record<string, string>> = { cancelled: "Cancelled. ", "sold-out": "Sold out. " }

const NO_MATCH_HINT =
  "Nothing on the site contains all of these words. For what is on next, or past events, call list_events; otherwise try fewer words."

const SOURCES: Record<Kind, () => Promise<Match[]>> = {
  event: async () => {
    const [events, cancelled] = await Promise.all([readEvents(), readCancelledSlugs()])
    return events.map((e) => {
      const item = eventSummary(e, cancelled)
      const note = EVENT_NOTE[item.status] ?? ""
      return { kind: "event", title: item.title, summary: `${note}${item.date}, ${item.venue}, ${item.city}. ${e.description}`, page: item.page }
    })
  },
  article: async () =>
    (await readArticles()).map(articleSummary).map((a) => ({ kind: "article", title: a.title, summary: a.summary, page: a.page })),
  guide: async () =>
    (await readGuides()).map(guideSummary).map((g) => ({ kind: "guide", title: g.title, summary: g.summary, page: g.page })),
  resource: async () =>
    resources.map(resourceItem).map((r) => ({ kind: "resource", title: r.title, summary: r.about, page: r.link })),
  project: async () =>
    (await showcaseProjects(MAX_PROJECTS)).map((p) => ({ kind: "project", title: p.title, summary: p.summary, page: p.page })),
  question: async () => faqs.map((f) => ({ kind: "question", title: f.question, summary: f.answer, page: page("/faq") })),
}

const oneLine = (text: string) => {
  const line = text.replace(/\s+/g, " ").trim()
  return line.length > 200 ? `${line.slice(0, 197)}...` : line
}

export const searchSite = defineTool({
  name: "search_site",
  title: "Search the site",
  description: "Use first when you do not know whether the answer is an event, article, guide, resource, project or question.",
  schema: z.strictObject({
    query: z.string().trim().min(2).max(100),
    kinds: z.array(z.enum(KINDS)).min(1).max(KINDS.length).optional(),
    limit: limitInput(20).default(8),
  }),
  async run({ query, kinds, limit }) {
    const words = query.toLowerCase().split(/\s+/)
    const has = (text: string) => words.every((w) => text.toLowerCase().includes(w))
    // Any source failing fails the search: a partial list would look like the whole answer.
    // Redacted before matching and shortening: half an address must not get out, nor be searchable.
    const found = clean((await Promise.all([...new Set(kinds ?? KINDS)].map((k) => SOURCES[k]()))).flat())
    const matches = found
      .filter((m) => has(`${m.title} ${m.summary}`))
      .sort((a, b) => Number(has(b.title)) - Number(has(a.title)))
      .slice(0, limit)
      .map((m) => ({ ...m, summary: oneLine(m.summary) }))
    return matches.length > 0 ? { matches } : { matches, hint: NO_MATCH_HINT }
  },
})
