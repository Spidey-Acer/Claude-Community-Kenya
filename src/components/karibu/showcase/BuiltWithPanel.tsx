import type { BuiltWith } from "@/lib/showcase/queries"

interface BuiltWithPanelProps {
  builtWith: BuiltWith | null
}

/**
 * "Built with" spec panel — models, skills, MCPs and an optional
 * tokens-per-run figure.
 *
 * A group with no entries is omitted outright rather than rendered as an
 * empty heading, and the whole panel disappears if nothing was submitted.
 * Uses the fixed `--panel-dark` / `--on-panel-dark` pair (never `bg-ink`) so
 * this stays a dark card in both the light and dark Karibu themes, matching
 * the CTA panels in KaribuAbout/Faq/Home/Learn.
 */
export function BuiltWithPanel({ builtWith }: BuiltWithPanelProps) {
  if (!builtWith) return null

  const groups: Array<{ label: string; items: string[] }> = [
    { label: "Models", items: builtWith.models },
    { label: "Skills", items: builtWith.skills },
    { label: "MCPs", items: builtWith.mcps },
  ].filter((group) => group.items.length > 0)

  if (groups.length === 0 && builtWith.tokensPerRun == null) return null

  return (
    <div className="rounded-panel bg-panel-dark p-5 text-on-panel-dark sm:p-7">
      <h2 className="mb-4 font-display text-subtitle font-medium text-on-panel-dark">
        Built with
      </h2>
      <div className="space-y-4">
        {groups.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 font-inter text-caption font-semibold text-on-panel-dark-muted">
              {group.label}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {group.items.map((item) => (
                <span
                  key={item}
                  className="max-w-full rounded-full border border-footer-border px-3 py-1 font-inter text-small text-on-panel-dark wrap-anywhere"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        ))}
        {builtWith.tokensPerRun != null && (
          <div>
            <div className="mb-1.5 font-inter text-caption font-semibold text-on-panel-dark-muted">
              Tokens per run
            </div>
            <p className="font-inter text-small tabular-nums text-on-panel-dark">
              {builtWith.tokensPerRun.toLocaleString("en-KE")}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
