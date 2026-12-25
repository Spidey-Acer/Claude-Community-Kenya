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
      <div role="alert" className="rounded border border-[#ff3333]/30 bg-[#ff3333]/10 p-2 text-[11px] font-mono text-[#ff3333]">
        Could not run the pre-publish checks: {error}
      </div>
    )
  }
  if (!readiness) {
    return (
      <p className="text-[11px] font-mono text-[#555]">
        {checking ? "Running pre-publish checks…" : "Pre-publish checks have not run yet."}
      </p>
    )
  }

  const blocks = readiness.issues.filter((i) => i.level === "block")
  const warns = readiness.issues.filter((i) => i.level === "warn")

  return (
    <div className="space-y-3 rounded-lg border border-[#1e1e1e] bg-[#0d0d0d] p-4">
      <div className="flex items-center gap-2">
        {readiness.ready ? (
          <CheckCircle2 className="h-4 w-4 text-[#00ff41]" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-[#ff3333]" />
        )}
        <p className="text-[11px] font-mono font-semibold text-[#e0e0e0]">
          {readiness.ready
            ? "Pre-publish checks pass"
            : `${blocks.filter((b) => !b.acknowledged).length} check${
                blocks.filter((b) => !b.acknowledged).length === 1 ? "" : "s"
              } block publishing`}
          {checking && <span className="ml-2 font-normal text-[#555]">rechecking…</span>}
        </p>
      </div>

      {[...blocks, ...warns].map((issue, i) => (
        <div
          key={`${issue.code}-${i}`}
          className={`rounded border p-2 text-[11px] font-mono ${
            issue.level === "warn" || issue.acknowledged
              ? "border-[#ffb000]/30 bg-[#ffb000]/10 text-[#ffb000]"
              : "border-[#ff3333]/30 bg-[#ff3333]/10 text-[#ff3333]"
          }`}
        >
          <p>{issue.message}</p>
          {issue.ack && (
            <label className="mt-2 flex items-start gap-2 text-[#888]">
              <input
                type="checkbox"
                checked={acks[issue.ack]}
                onChange={(e) => onAck(issue.ack as ReadinessAck, e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#ffb000]"
              />
              <span>{ACK_LABELS[issue.ack]}</span>
            </label>
          )}
        </div>
      ))}

      <p className="text-[11px] font-mono text-[#888]">
        <span className="font-semibold text-[#00ff41]">{readiness.recipients}</span> recipient
        {readiness.recipients === 1 ? "" : "s"} will be queued for the results email (counted by
        the server, the same way publishing queues them).
      </p>

      {readiness.cards.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[10px] font-mono uppercase tracking-wider text-[#555]">
            What each card and certificate will print ({readiness.cards.length})
          </summary>
          <div className="mt-2 overflow-x-auto rounded border border-[#1e1e1e]">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#1e1e1e]">
                  {["Team", "Project", "Track", "Title", "Judges", "Headline"].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-3 py-2 text-left text-[10px] font-mono font-semibold uppercase tracking-wider text-[#555]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#141414]">
                {readiness.cards.map((c) => (
                  <tr key={c.teamId}>
                    <td className="px-3 py-2 text-[11px] font-mono text-[#888]">
                      {c.teamName} <span className="text-[#555]">({c.teamId})</span>
                    </td>
                    <td className="px-3 py-2 text-[11px] font-mono text-[#e0e0e0]">{c.projectName}</td>
                    <td className="px-3 py-2 text-[11px] font-mono text-[#888]">{c.track}</td>
                    <td className="px-3 py-2 text-[11px] font-mono text-[#888]">
                      {c.title}
                      {c.overallRank !== null ? ` · #${c.overallRank}` : ""}
                    </td>
                    <td className="px-3 py-2 text-[11px] font-mono text-[#888]">{c.judgeCount ?? "-"}</td>
                    <td className="px-3 py-2 text-[11px] font-mono text-[#e0e0e0]">{c.headlines.join(" / ")}</td>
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
