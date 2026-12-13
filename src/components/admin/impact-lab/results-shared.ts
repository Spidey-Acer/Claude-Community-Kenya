import type { TeamStanding } from "@/lib/impact-lab/judging/judging"
import { apiGet } from "./api"

export interface PublishTeam {
  teamId: string
  teamName: string
  track: string
  memberCount: number
  submission: { projectName: string } | null
}

export interface JudgingData {
  finalRunId: string | null
  teams: PublishTeam[]
  standings: TeamStanding[]
}

export interface EventTrack {
  key: string
  label: string
}

export interface AnnouncementSelection {
  mode: "podium" | "tracks" | "champion"
  announcedTeamIds: string[]
  announcedTrackWinnerIds: string[]
  confirmPodium: boolean
}

export interface AnnouncementView {
  announcementMode: "podium" | "tracks" | "champion"
  overall: { rank: number; teamId: string; projectName: string }[]
  trackWinners: { track: string; teamId: string; projectName: string; basis: string }[]
}

export interface PreviewEmailData {
  html: string
  subject: string
  teamName: string
  projectName: string
  recipientCount: number
  published: boolean
  headline: string
}

export function teamOptionLabel(t: PublishTeam): string {
  return t.submission ? `${t.teamName} — ${t.submission.projectName}` : t.teamName
}

export async function loadEventTracks(cohort: string): Promise<EventTrack[]> {
  const data = await apiGet<{ events: { cohort: string; tracks?: EventTrack[] }[] }>(
    "/api/admin/impact-lab/events"
  )
  return data.events.find((e) => e.cohort === cohort)?.tracks ?? []
}
