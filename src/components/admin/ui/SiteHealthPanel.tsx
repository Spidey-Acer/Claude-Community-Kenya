import type { SiteHealth } from "@/lib/ops/site-health"
import { healthView, type Lamp } from "./health-view"
import { Panel } from "./Panel"

const TONE: Record<Lamp, string | undefined> = { fine: "go", look: "wait", down: "fail", none: undefined }

/** A lit dot, never without its word. */
function Light({ lamp, word }: { lamp: Lamp; word: string }) {
  return (
    <span data-tone={TONE[lamp]} className="inline-flex items-center gap-2 whitespace-nowrap font-mono text-[13px]">
      <span
        aria-hidden="true"
        className={
          lamp === "none"
            ? "size-2.5 rounded-full border border-current"
            : "size-2.5 rounded-full bg-current shadow-[0_0_8px_currentColor] motion-reduce:shadow-none"
        }
      />
      {word}
    </span>
  )
}

/** One lamp per check, then each scheduled job's last run. */
export function SiteHealthPanel({ health }: { health: SiteHealth }) {
  const view = healthView(health)
  return (
    <Panel title="Site health">
      <div className="grid gap-4">
        <ul className="grid gap-3 sm:grid-cols-3">
          {view.checks.map((c) => (
            <li key={c.name} className="grid content-start gap-1">
              <p className="flex flex-wrap items-center justify-between gap-2">
                <span className="adm-row-title">{c.name}</span>
                <Light lamp={c.lamp} word={c.word} />
              </p>
              <p className="adm-row-sub">{c.detail}</p>
            </li>
          ))}
        </ul>
        {view.note && <p className="adm-row-sub">{view.note}</p>}
        {view.jobs.length > 0 && (
          <ul className="grid gap-3" aria-label="Scheduled jobs">
            {view.jobs.map((j) => (
              <li key={j.job} className="grid gap-1">
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <span className="adm-row-title break-all">{j.job}</span>
                  <Light lamp={j.lamp} word={j.word} />
                </p>
                <p className="adm-row-sub">{[j.last, j.result, j.length].filter(Boolean).join(" · ")}</p>
                <span className="adm-bar-track" aria-hidden="true">
                  {j.share > 0 && <span style={{ width: `${j.share * 100}%` }} />}
                </span>
              </li>
            ))}
          </ul>
        )}
        {view.commit && <p className="adm-row-sub">Running version {view.commit}</p>}
      </div>
    </Panel>
  )
}
