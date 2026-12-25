"use client"

import { useRouter } from "next/navigation"
import { EmptyState } from "./EmptyState"

export function DashboardFailed({ what }: { what: string }) {
  const router = useRouter()
  return <EmptyState kind="failed" message={`${what} could not load.`} onRetry={() => router.refresh()} />
}
