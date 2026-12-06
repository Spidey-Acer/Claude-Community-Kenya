/**
 * blog-tags: one place that turns a stored blog tag into a stable URL key
 * (`normalizeTag`) and a display label (`tagLabel`). The posts store tags in
 * mixed forms ("Claude Code", "claude-code"); both map to one key and one
 * label so the filter chips never split a topic in two.
 */

/** Lower-cases a tag and joins its words with single hyphens. */
export function normalizeTag(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Drops tags that normalise to the same key ("Claude Code" and "claude-code"), keeping the first of each. */
export function dedupeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  return tags.filter((tag) => {
    const key = normalizeTag(tag);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Display labels keyed by normalised tag. Anything missing falls back to title case. */
const TAG_LABELS: Record<string, string> = {
  "ai": "AI",
  "ai-in-africa": "AI in Africa",
  "ai-in-kenya": "AI in Kenya",
  "ai-safety": "AI safety",
  "ai-policy": "AI policy",
  "ai-governance": "AI governance",
  "claude-ai": "Claude AI",
  "claude-api": "Claude API",
  "claude-code": "Claude Code",
  "mcp": "MCP",
  "impact-lab": "Impact Lab",
  "ai-mashinani": "AI Mashinani",
  "developer-tools": "Developer tools",
  "developer-tips": "Developer tips",
  "developer-community": "Developer community",
  "getting-started": "Getting started",
  "cost-optimization": "Cost optimisation",
  "prompt-caching": "Prompt caching",
  "tech-ecosystem": "Tech ecosystem",
  "ai-infrastructure": "AI infrastructure",
  "data-centres": "Data centres",
  "opus-5-5": "Opus 5.5",
  "fable-5-1": "Fable 5.1",
  "mythos-5-1": "Mythos 5.1",
};

/** The label to show for a tag, from the map or a title-cased fallback. */
export function tagLabel(tag: string): string {
  const key = normalizeTag(tag);
  const mapped = TAG_LABELS[key];
  if (mapped) return mapped;
  return key
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
