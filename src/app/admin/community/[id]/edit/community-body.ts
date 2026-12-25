export interface CommunityValues {
  title: string
  shortDescription: string
  fullDescription: string
  url: string
  repoUrl: string
  installInstructions: string
  tags: string
  status: string
  reviewNotes: string
}

/**
 * Only what was changed, so untouched text is not rewritten. An emptied link,
 * description or note is sent as cleared.
 */
export function communityBody(values: CommunityValues, initial: CommunityValues): Record<string, unknown> {
  const body: Record<string, unknown> = {}
  for (const key of Object.keys(values) as (keyof CommunityValues)[]) {
    if (values[key] === initial[key]) continue
    const value = values[key].trim()
    if (key === "tags") body.tags = value.split(",").map((t) => t.trim()).filter(Boolean)
    else if (key === "url" || key === "repoUrl" || key === "installInstructions" || key === "fullDescription") body[key] = value || null
    else body[key] = value
  }
  return body
}
