"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, CheckCircle2, Loader2, Mail, Send, Users, XCircle } from "lucide-react"
import { apiGet, apiSend } from "./api"
import { MAX_BODY_LENGTH, MAX_SUBJECT_LENGTH } from "@/lib/impact-lab/team-email"

/**
 * Tab: email one team.
 *
 * Exists because the results send reached 93 people and one team needed a
 * correction. Every affordance on this screen is shaped by the requirement
 * that it must not be able to mail anyone else:
 *
 * - The picker is a single `<select>`. There is no "all teams" option and no
 *   multi-select, so there is no gesture that expresses "more than one team".
 * - Choosing a team fetches and shows the actual addresses, not just a count.
 *   The admin confirms against the real list before typing anything.
 * - The send button stays disabled until the team name has been typed back
 *   exactly. That gate is enforced on the server too — this is the second
 *   lock, not the only one.
 *
 * The server refuses independently of all of it; nothing here is load-bearing
 * for safety. It is here so the correct action is also the easy one.
 */

interface TeamOption {
  teamId: string
  teamName: string
  projectName: string | null
  recipientCount: number
}

interface Recipient {
  participantId: string
  fullName: string
  email: string
}

interface TeamDetail {
  team: { teamId: string; teamName: string; projectName: string | null }
  recipients: Recipient[]
  recipientCount: number
  missingMemberIds: string[]
}

interface SendResultRow {
  participantId: string
  fullName: string
  email: string
  ok: boolean
  error: string | null
}

interface SendResult {
  teamId: string
  teamName: string
  subject: string
  sent: number
  failed: number
  missingMemberIds: string[]
  results: SendResultRow[]
}

export function TeamEmailTab({ cohort }: { cohort: string }) {
  const [teams, setTeams] = useState<TeamOption[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selectedTeamId, setSelectedTeamId] = useState("")
  const [detail, setDetail] = useState<TeamDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [confirmText, setConfirmText] = useState("")

  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [result, setResult] = useState<SendResult | null>(null)

  useEffect(() => {
    let cancelled = false
    apiGet<{ teams: TeamOption[] }>(`/api/admin/impact-lab/teams/email?cohort=${cohort}`)
      .then((data) => {
        if (!cancelled) {
          setTeams(data.teams)
          setLoadError(null)
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : "Failed to load teams")
        }
      })
    return () => {
      cancelled = true
    }
  }, [cohort])

  /**
   * Choosing a team resets the confirmation and the last send. Carrying a
   * typed confirmation across a change of team is the one UI slip that could
   * let a send land somewhere the admin did not just look at.
   */
  const pickTeam = useCallback(
    async (teamId: string) => {
      setSelectedTeamId(teamId)
      setDetail(null)
      setDetailError(null)
      setConfirmText("")
      setResult(null)
      setSendError(null)
      if (teamId === "") return

      setLoadingDetail(true)
      try {
        const data = await apiGet<TeamDetail>(
          `/api/admin/impact-lab/teams/email?cohort=${cohort}&teamId=${encodeURIComponent(teamId)}`
        )
        setDetail(data)
      } catch (e) {
        setDetailError(e instanceof Error ? e.message : "Could not load that team's recipients.")
      } finally {
        setLoadingDetail(false)
      }
    },
    [cohort]
  )

  async function send() {
    if (!detail) return
    setSending(true)
    setSendError(null)
    setResult(null)
    try {
      const data = await apiSend<SendResult>("/api/admin/impact-lab/teams/email", "POST", {
        cohort,
        teamId: detail.team.teamId,
        subject,
        body,
        confirmTeamName: confirmText,
      })
      setResult(data)
      setConfirmText("")
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "Could not send.")
    } finally {
      setSending(false)
    }
  }

  const nameMatches =
    detail !== null && confirmText.trim() === detail.team.teamName.trim()
  const messageReady = subject.trim() !== "" && body.trim() !== ""
  const canSend = detail !== null && nameMatches && messageReady && !sending

  const disabledReason = !detail
    ? "Pick a team first."
    : !messageReady
      ? "Write a subject and a message."
      : !nameMatches
        ? "Type the team name exactly to confirm."
        : null

  if (loadError) {
    return (
      <div className="rounded border border-[#ff3333]/30 bg-[#ff3333]/10 p-2 text-[11px] font-mono text-[#ff3333]">
        {loadError}
      </div>
    )
  }

  if (teams === null) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#333]" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-mono font-semibold text-[#e0e0e0]">Email one team</h2>
        <p className="mt-1 text-[11px] font-mono text-[#888]">
          Sends a message you write to the members of a single team — a correction, a
          follow-up, anything that concerns one table and nobody else. One team per send,
          by design: there is no way from this screen to reach the whole cohort.
        </p>
      </div>

      <label className="block max-w-lg">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#555]">Team</span>
        <select
          value={selectedTeamId}
          onChange={(e) => void pickTeam(e.target.value)}
          className="mt-1 w-full rounded border border-[#1e1e1e] bg-[#111] px-2 py-1.5 text-[11px] font-mono text-[#e0e0e0] focus:border-[#00ff41] focus:outline-none"
        >
          <option value="">— pick a team —</option>
          {teams.map((t) => (
            <option key={t.teamId} value={t.teamId}>
              {t.teamName}
              {t.projectName ? ` — ${t.projectName}` : ""} ({t.recipientCount})
            </option>
          ))}
        </select>
      </label>

      {loadingDetail && (
        <div className="p-8 text-center">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#333]" />
        </div>
      )}

      {detailError && (
        <div
          role="alert"
          className="rounded border border-[#ff3333]/30 bg-[#ff3333]/10 p-2 text-[11px] font-mono text-[#ff3333]"
        >
          {detailError}
        </div>
      )}

      {detail && (
        <>
          <div className="space-y-3 rounded-lg border border-[#1e1e1e] bg-[#0d0d0d] p-4">
            <div className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 shrink-0 text-[#00ff41]" aria-hidden />
              <p className="text-[11px] font-mono text-[#888]">
                <span className="font-semibold text-[#00ff41]">{detail.recipientCount}</span>{" "}
                recipient{detail.recipientCount === 1 ? "" : "s"} on{" "}
                <span className="text-[#e0e0e0]">{detail.team.teamName}</span>
                {detail.team.projectName ? ` — ${detail.team.projectName}` : ""}. Exactly these
                people, and nobody else:
              </p>
            </div>

            <ul className="space-y-1">
              {detail.recipients.map((r) => (
                <li
                  key={r.participantId}
                  className="flex flex-wrap items-baseline gap-2 rounded border border-[#1e1e1e] bg-[#111] px-3 py-2 text-[11px] font-mono"
                >
                  <span className="text-[#e0e0e0]">{r.fullName}</span>
                  <span className="text-[#00d4ff]">{r.email}</span>
                </li>
              ))}
            </ul>

            {detail.missingMemberIds.length > 0 && (
              <p
                role="alert"
                className="flex items-start gap-2 text-[11px] font-mono text-[#ffb000]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>
                  {detail.missingMemberIds.length} member
                  {detail.missingMemberIds.length === 1 ? " has" : "s have"} no participant
                  record and will not be reached ({detail.missingMemberIds.join(", ")}).
                </span>
              </p>
            )}
          </div>

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#555]">
              Subject
            </span>
            <input
              type="text"
              value={subject}
              maxLength={MAX_SUBJECT_LENGTH}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="A correction to your Impact Lab results"
              className="mt-1 w-full rounded border border-[#1e1e1e] bg-[#111] px-2 py-1.5 text-[11px] font-mono text-[#e0e0e0] focus:border-[#00ff41] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#555]">
              Message
            </span>
            <textarea
              value={body}
              rows={10}
              maxLength={MAX_BODY_LENGTH}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Plain text. Line breaks are kept; each person is greeted by name."
              className="mt-1 w-full rounded border border-[#1e1e1e] bg-[#111] px-3 py-2 text-[12px] font-mono leading-relaxed text-[#e0e0e0] focus:border-[#00ff41] focus:outline-none"
            />
            <span className="mt-1 block text-[10px] font-mono text-[#555]">
              {body.length}/{MAX_BODY_LENGTH}
            </span>
          </label>

          <label className="block max-w-lg">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#555]">
              Type the team name exactly to confirm
            </span>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={detail.team.teamName}
              aria-invalid={confirmText !== "" && !nameMatches}
              className="mt-1 w-full rounded border border-[#1e1e1e] bg-[#111] px-2 py-1.5 text-[11px] font-mono text-[#e0e0e0] focus:border-[#ff3333] focus:outline-none"
            />
            <span className="mt-1 block text-[10px] font-mono text-[#555]">
              {detail.team.teamName}
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void send()}
              disabled={!canSend}
              className="flex items-center gap-2 rounded border border-[#ff3333]/40 bg-[#ff3333]/10 px-4 py-2 text-[11px] font-mono uppercase tracking-wider text-[#ff3333] transition-colors hover:bg-[#ff3333]/20 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              {sending
                ? "Sending…"
                : `Send to ${detail.recipientCount} on ${detail.team.teamName}`}
            </button>
            {disabledReason && (
              <span className="text-[11px] font-mono text-[#888]">{disabledReason}</span>
            )}
            {sendError && (
              <span role="alert" className="text-[11px] font-mono text-[#ff3333]">
                {sendError}
              </span>
            )}
          </div>
        </>
      )}

      {result && (
        <div
          role="status"
          className="space-y-3 rounded-lg border border-[#1e1e1e] bg-[#0d0d0d] p-4"
        >
          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 shrink-0 text-[#00d4ff]" aria-hidden />
            <p className="text-[11px] font-mono text-[#888]">
              <span className="text-[#e0e0e0]">{result.teamName}</span> · &ldquo;
              {result.subject}&rdquo; —{" "}
              <span className="text-[#00ff41]">{result.sent} sent</span>
              {result.failed > 0 && (
                <>
                  , <span className="text-[#ff3333]">{result.failed} failed</span>
                </>
              )}
            </p>
          </div>

          <ul className="space-y-1">
            {result.results.map((r) => (
              <li
                key={r.participantId}
                className="flex flex-wrap items-baseline gap-2 rounded border border-[#1e1e1e] bg-[#111] px-3 py-2 text-[11px] font-mono"
              >
                {r.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 self-center text-[#00ff41]" aria-hidden />
                ) : (
                  <XCircle className="h-3.5 w-3.5 shrink-0 self-center text-[#ff3333]" aria-hidden />
                )}
                <span className="text-[#e0e0e0]">{r.fullName}</span>
                <span className="text-[#00d4ff]">{r.email}</span>
                {!r.ok && r.error && <span className="text-[#ff3333]">{r.error}</span>}
              </li>
            ))}
          </ul>

          {result.failed > 0 && (
            <p className="flex items-start gap-2 text-[11px] font-mono text-[#ffb000]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>
                A rejected send is reported for the whole batch it was in, so a transport
                failure marks everyone on the team failed even if some mail got through.
                Check the inbox before resending — pressing send again mails everyone listed
                above a second time.
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
