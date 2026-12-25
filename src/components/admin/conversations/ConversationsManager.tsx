"use client"

import { useState } from "react"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Tabs } from "@/components/admin/ui/Tabs"
import { ConfigTab } from "./ConfigTab"
import { ModerationTab } from "./ModerationTab"
import { ResultTab } from "./ResultTab"
import { QaTab } from "./QaTab"
import type { ConversationsPageData, QuestionSessionData } from "./types"

/**
 * Tab shell for one event's Conversations Live admin surface. Holds the
 * ConversationsPage in state so Config/Result edits reflect immediately
 * without a full page reload — this is used from a phone at the venue.
 */
export function ConversationsManager({
  event,
  initialPage,
  initialSessions,
}: {
  event: { id: string; slug: string; title: string }
  initialPage: ConversationsPageData | null
  initialSessions: QuestionSessionData[]
}) {
  const [page, setPage] = useState<ConversationsPageData | null>(initialPage)

  return (
    <Tabs
      label="Conversation sections"
      initial={initialPage ? "moderation" : "config"}
      tabs={[
        { id: "config", label: "Config", keep: true, panel: <ConfigTab eventId={event.id} page={page} onPageChange={setPage} /> },
        { id: "moderation", label: "Moderate", panel: <ModerationTab eventId={event.id} /> },
        {
          id: "result",
          keep: true,
          label: "Result",
          panel: page ? (
            <ResultTab eventId={event.id} initialResult={page.result} />
          ) : (
            <EmptyState message="Attach a Conversations page in Config before publishing a result." />
          ),
        },
        { id: "qa", label: "Questions", panel: <QaTab eventId={event.id} eventSlug={event.slug} initialSessions={initialSessions} /> },
      ]}
    />
  )
}
