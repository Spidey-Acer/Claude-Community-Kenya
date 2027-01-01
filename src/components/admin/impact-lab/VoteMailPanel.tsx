"use client"

/**
 * Emailing the builders about the vote. Each email can be read in full and
 * tried on yourself first, and none goes out without its own confirmation.
 */

import { useState } from "react"
import type { VoteMailPreview } from "@/app/api/admin/impact-lab/vote/mail/route"
import type { VoteAdminData } from "@/app/api/admin/impact-lab/vote/route"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Field } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import type { VoteMailKind as Kind } from "@/lib/impact-lab/peer-vote"
import { apiGet, apiSend } from "./api"

const builders = (n: number) => `${n} ${n === 1 ? "builder" : "builders"}`

export function VoteMailPanel({ cohort, data, onSent }: { cohort: string; data: VoteAdminData; onSent: () => void }) {
  const [replyTo, setReplyTo] = useState(data.replyTo)
  const [preview, setPreview] = useState<VoteMailPreview[]>([])
  const [asking, setAsking] = useState<Kind | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const url = `/api/admin/impact-lab/vote/mail?cohort=${encodeURIComponent(cohort)}`

  async function act(work: () => Promise<void>) {
    setBusy(true)
    setNote(null)
    setError(null)
    try {
      await work()
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work")
    } finally {
      setBusy(false)
      setAsking(null)
    }
  }

  const read = (kind: Kind) =>
    act(async () => setPreview(await apiGet<VoteMailPreview[]>(`${url}&kind=${kind}`)))

  const send = (kind: Kind, to: "me" | "builders") =>
    act(async () => {
      const { sent, failed } = await apiSend<{ sent: number; failed: number }>(url, "POST", { kind, to, replyTo })
      setNote(
        to === "me"
          ? `Sent to your own address${sent > 1 ? `, all ${sent} versions` : ""}. Its button opens the page signed in as nobody.`
          : `Sent to ${sent}.${failed > 0 ? ` ${failed} did not go; press again to send only those.` : ""}`
      )
      if (to === "builders") onSent()
    })

  const rows: { kind: Kind; title: string; about: string; count: number; label: string }[] = [
    {
      kind: "finish",
      title: "Add to your entry",
      about: "While entries are open again. To everyone who sent one, once, with their own link.",
      count: data.phase === "before" ? data.toFinish : 0,
      label: data.toFinish === 0 ? "All sent" : `Email ${builders(data.toFinish)}`,
    },
    {
      kind: "nudge",
      title: "What is still missing",
      about:
        "Once, before voting opens, to builders who haven't said whether voters can see their entry, or have no video or link. Each gets the version that fits. Three hours after \"Add to your entry\" at least.",
      count: data.phase === "before" ? data.toNudge : 0,
      label: data.toNudge === 0 ? "Nobody due" : `Email ${builders(data.toNudge)}`,
    },
    {
      kind: "invite",
      title: "Voting is open",
      about: "To everyone in the vote, once, with their own link.",
      count: data.phase === "open" ? data.toInvite : 0,
      label: data.toInvite === 0 ? "All sent" : `Email ${builders(data.toInvite)}`,
    },
    {
      kind: "reminder",
      title: "Reminder",
      about: "Only to builders who have not voted, three hours apart at least.",
      count: data.phase === "open" ? data.toRemind : 0,
      label: data.toRemind === 0 ? "Nobody to remind" : `Remind ${builders(data.toRemind)}`,
    },
  ]

  return (
    <Panel title="Emails to the builders">
      <Field
        label="Replies go to"
        type="email"
        value={replyTo}
        onChange={(e) => setReplyTo(e.target.value)}
        help="Use an inbox you read. The sender itself cannot receive mail."
      />
      {error && <p role="alert" className="lab-warn mt-3">{error}</p>}
      <p role="status" className="lab-note mt-3">{note}</p>
      <ul className="adm-rows">
        {rows.map((row) => (
          <li key={row.kind} className="lab-row">
            <div className="min-w-0 basis-full lg:flex-1 lg:basis-0">
              <p className="font-medium">{row.title}</p>
              <p className="lab-note">{row.about}</p>
            </div>
            <button type="button" className="adm-btn" disabled={busy} onClick={() => void read(row.kind)}>
              Read it
            </button>
            <button type="button" className="adm-btn" disabled={busy || !replyTo} onClick={() => void send(row.kind, "me")}>
              Send me a test
            </button>
            <button
              type="button"
              className="adm-btn"
              data-variant="primary"
              disabled={busy || !replyTo || row.count === 0}
              onClick={() => setAsking(row.kind)}
            >
              {row.label}
            </button>
          </li>
        ))}
      </ul>
      {preview.map(({ who, subject, html }) => (
        <div key={subject + who} className="mt-3 space-y-2">
          {preview.length > 1 && <p className="font-medium">{who}</p>}
          <p className="lab-note">Subject: {subject}</p>
          {/* No scripts and no navigation from a preview. */}
          <iframe title={`${subject} (${who})`} sandbox="" srcDoc={html} className="h-[720px] w-full border-0" />
        </div>
      ))}
      <ConfirmDialog
        open={asking !== null}
        title={`${rows.find((row) => row.kind === asking)?.label ?? ""}?`}
        description={`It goes out now and cannot be taken back. Replies go to ${replyTo}.`}
        confirmLabel="Send"
        busy={busy}
        onConfirm={() => asking && void send(asking, "builders")}
        onCancel={() => setAsking(null)}
      />
    </Panel>
  )
}
