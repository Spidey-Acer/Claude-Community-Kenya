"use client"

import { AlertTriangle, CheckCircle2 } from "lucide-react"
import type { CardPreview, ReadinessAck, ReadinessIssue } from "@/lib/impact-lab/publish-readiness"

/**
 * Section: publish results. A one-way door — see the route's own header
 * comment for why the snapshot it writes is never recomputed afterwards.
 *
 * The ranking preview reuses `buildRanking`/`buildTrackWinners` from
 * `@/lib/impact-lab/results` directly (that module is pure and dependency-free
 * for exactly this reason) so what an organiser previews here is produced by
 * the same code that computes the stored snapshot, not a second
 * reimplementation that could quietly drift from it.
 */
/** What the publish route's dry run returns. */
export interface ReadinessView {
  ready: boolean
  issues: ReadinessIssue[]
  cards: CardPreview[]
  recipients: number
}

const ACK_LABELS: Record<ReadinessAck, string> = {
  confirmNoWinners: "No winners were announced. Publish without any.",
  acknowledgeUnderJudged: "Publish these teams ranked on fewer judges.",
  acknowledgeTies: "Keep this tie order (set by team id).",
}

/**
 * Every pre-publish check the server runs, and what each card will print.
 * The server is the source of truth: this renders its dry run and never
 * re-derives a check, so the screen cannot say "ready" when the route
 * would refuse.
 */
export function ReadinessPanel({
  readiness,
  checking,
  error,
  acks,
  onAck,
}: {
  readiness: ReadinessView | null
  checking: boolean
  error: string | null
  acks: Record<ReadinessAck, boolean>
  onAck: (ack: ReadinessAck, value: boolean) => void
}) {
  if (error) {
    return (
      <div role="alert" className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
        Could not run the pre-publish checks: {error}
      </div>
    )
  }
  if (!readiness) {
    return (
      <p className="text-[13px] font-mono text-[var(--adm-muted)]">
        {checking ? "Running pre-publish checks…" : "Pre-publish checks have not run yet."}
      </p>
    )
  }

  const blocks = readiness.issues.filter((i) => i.level === "block")
  const warns = readiness.issues.filter((i) => i.level === "warn")

  return (
    <div className="space-y-3 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-4">
      <div className="flex items-center gap-2">
        {readiness.ready ? (
          <CheckCircle2 className="h-4 w-4 text-[var(--adm-go)]" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-[var(--adm-fail)]" />
        )}
        <p className="text-[13px] font-mono font-semibold text-[var(--adm-text)]">
          {readiness.ready
            ? "Pre-publish checks pass"
            : `${blocks.filter((b) => !b.acknowledged).length} check${
                blocks.filter((b) => !b.acknowledged).length === 1 ? "" : "s"
              } block publishing`}
          {checking && <span className="ml-2 font-normal text-[var(--adm-muted)]">rechecking…</span>}
        </p>
      </div>

      {[...blocks, ...warns].map((issue, i) => (
        <div
          key={`${issue.code}-${i}`}
          className={`rounded border p-2 text-[13px] font-mono ${
            issue.level === "warn" || issue.acknowledged
              ? "border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] text-[var(--adm-wait)]"
              : "border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] text-[var(--adm-fail)]"
          }`}
        >
          <p>{issue.message}</p>
          {issue.ack && (
            <label className="mt-2 flex items-start gap-2 text-[var(--adm-text-2)]">
              <input
                type="checkbox"
                checked={acks[issue.ack]}
                onChange={(e) => onAck(issue.ack as ReadinessAck, e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--adm-wait)]"
              />
              <span>{ACK_LABELS[issue.ack]}</span>
            </label>
          )}
        </div>
      ))}

      <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
        <span className="font-semibold text-[var(--adm-go)]">{readiness.recipients}</span> recipient
        {readiness.recipients === 1 ? "" : "s"} will be queued for the results email (counted by
        the server, the same way publishing queues them).
      </p>

      {readiness.cards.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[13px] font-mono text-[var(--adm-muted)]">
            What each card and certificate will print ({readiness.cards.length})
          </summary>
          <div className="mt-2 overflow-x-auto rounded border border-[var(--adm-line)]">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--adm-line)]">
                  {["Team", "Project", "Track", "Title", "Judges", "Headline"].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-3 py-2 text-left text-[13px] font-mono font-semibold text-[var(--adm-muted)]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--adm-line)]">
                {readiness.cards.map((c) => (
                  <tr key={c.teamId}>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-text-2)]">
                      {c.teamName} <span className="text-[var(--adm-muted)]">({c.teamId})</span>
                    </td>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-text)]">{c.projectName}</td>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-text-2)]">{c.track}</td>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-text-2)]">
                      {c.title}
                      {c.overallRank !== null ? ` · #${c.overallRank}` : ""}
                    </td>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-text-2)]">{c.judgeCount ?? "-"}</td>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-text)]">{c.headlines.join(" / ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}
