/**
 * blog-markdown: pure tokenisers for the blog's small markdown subset, kept
 * out of the React component so they can be unit tested. Inline tokens cover
 * bold, italic, code, images and links; link and image targets pass through
 * `safe-link`, and an unsafe target degrades to plain text.
 */

import { safeImageSource, safeLinkTarget } from "./safe-link";

export type InlineToken =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "italic"; text: string }
  | { type: "code"; text: string }
  | { type: "link"; text: string; href: string }
  | { type: "image"; alt: string; src: string };

const PATTERNS = {
  bold: /\*\*(.+?)\*\*/,
  italic: /(?<![*\w])\*([^*\s][^*]*?)\*(?![*\w])/,
  code: /`([^`]+)`/,
  image: /!\[([^\]]*)\]\(([^)]+)\)/,
  link: /\[([^\]]+)\]\(([^)]+)\)/,
} as const;

type Kind = keyof typeof PATTERNS;
const KIND_ORDER: Kind[] = ["bold", "italic", "code", "image", "link"];

/** Finds the earliest inline construct in `text`; an image beats a link at the same index. */
function findFirst(text: string): { kind: Kind; match: RegExpMatchArray; index: number } | null {
  let best: { kind: Kind; match: RegExpMatchArray; index: number } | null = null;
  for (const kind of KIND_ORDER) {
    const match = text.match(PATTERNS[kind]);
    if (match && match.index !== undefined && (!best || match.index < best.index)) {
      best = { kind, match, index: match.index };
    }
  }
  return best;
}

/** Builds the token for one matched construct. */
function buildToken(kind: Kind, match: RegExpMatchArray): InlineToken {
  if (kind === "bold") return { type: "bold", text: match[1] };
  if (kind === "italic") return { type: "italic", text: match[1] };
  if (kind === "code") return { type: "code", text: match[1] };
  if (kind === "image") {
    const src = safeImageSource(match[2]);
    return src ? { type: "image", alt: match[1], src } : { type: "text", text: match[0] };
  }
  const href = safeLinkTarget(match[2], true);
  return href ? { type: "link", text: match[1], href } : { type: "text", text: match[1] };
}

/** Splits a line of markdown into inline tokens. */
export function tokenizeInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let remaining = text;
  while (remaining.length > 0) {
    const found = findFirst(remaining);
    if (!found) {
      tokens.push({ type: "text", text: remaining });
      break;
    }
    if (found.index > 0) tokens.push({ type: "text", text: remaining.slice(0, found.index) });
    tokens.push(buildToken(found.kind, found.match));
    remaining = remaining.slice(found.index + found.match[0].length);
  }
  return tokens;
}

/** True when every non-empty line of a block starts with `>`. */
export function isBlockquote(block: string): boolean {
  const lines = block.split("\n").filter((line) => line.trim());
  return lines.length > 0 && lines.every((line) => line.trim().startsWith(">"));
}

/** Removes the leading `>` marker from each line of a blockquote block. */
export function stripBlockquote(block: string): string {
  return block
    .split("\n")
    .map((line) => line.trim().replace(/^>\s?/, ""))
    .join(" ")
    .trim();
}

/** A block that is exactly one safe image, so it renders as a figure, not a paragraph. */
export function parseImageBlock(block: string): { alt: string; src: string } | null {
  const tokens = tokenizeInline(block.trim());
  if (tokens.length === 1 && tokens[0].type === "image") {
    return { alt: tokens[0].alt, src: tokens[0].src };
  }
  return null;
}

// ─── Block parsing ───────────────────────────────────────────────────────────

export type Block =
  | { type: "hr" }
  | { type: "heading"; level: 2 | 3; tokens: InlineToken[] }
  | { type: "image"; alt: string; src: string }
  | { type: "quote"; tokens: InlineToken[] }
  | { type: "code"; code: string; lang: string }
  | { type: "list"; ordered: boolean; items: InlineToken[][] }
  | { type: "table"; header: InlineToken[][]; rows: InlineToken[][][] }
  | { type: "paragraph"; tokens: InlineToken[] };

const FENCE = "```";
const ORDERED_ITEM = /^\d+\.\s+/;
const BULLET_ITEM = /^[-*]\s+/;
const TABLE_SEPARATOR = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/;
const FURTHER_READING = /^further reading:?$/i;

/** Splits a post body into raw blocks on blank lines; a fenced block keeps its blank lines. */
function splitRawBlocks(content: string): string[] {
  const blocks: string[] = [];
  let current: string[] = [];
  let inFence = false;
  const flush = () => {
    const text = current.join("\n").trim();
    if (text) blocks.push(text);
    current = [];
  };
  for (const line of content.replace(/\r\n?/g, "\n").split("\n")) {
    const isFenceLine = line.trim().startsWith(FENCE);
    if (!inFence && isFenceLine && current.length > 0) flush();
    if (isFenceLine) inFence = !inFence;
    if (!inFence && !isFenceLine && line.trim() === "") flush();
    else current.push(line);
    if (!inFence && isFenceLine) flush();
  }
  flush();
  return blocks;
}

/** Splits one table line into its cells, dropping the outer pipes. */
function splitTableRow(line: string): string[] {
  const inner = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner.split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, "|").trim());
}

/** A header line, a separator line, then any body lines. Alignment colons are ignored. */
function parseTable(lines: string[]): Block | null {
  if (lines.length < 2 || !lines[0].includes("|") || !TABLE_SEPARATOR.test(lines[1].trim())) return null;
  const cellTokens = (line: string) => splitTableRow(line).map(tokenizeInline);
  return {
    type: "table",
    header: cellTokens(lines[0]),
    rows: lines.slice(2).filter((line) => line.trim()).map(cellTokens),
  };
}

/** Builds a list block from lines, stripping each marker; `ordered` picks the marker pattern. */
function buildList(lines: string[], ordered: boolean): Block {
  const marker = ordered ? ORDERED_ITEM : BULLET_ITEM;
  const items = lines.filter((line) => line.trim()).map((line) => tokenizeInline(line.trim().replace(marker, "")));
  return { type: "list", ordered, items };
}

/** Classifies one raw block. `afterFurtherReading` turns bare link lines into list items. */
function parseBlock(raw: string, afterFurtherReading: boolean): Block {
  if (raw === "---") return { type: "hr" };
  if (raw.startsWith("## ")) return { type: "heading", level: 2, tokens: tokenizeInline(raw.slice(3).trim()) };
  if (raw.startsWith("### ")) return { type: "heading", level: 3, tokens: tokenizeInline(raw.slice(4).trim()) };
  if (raw.startsWith(FENCE)) {
    const lines = raw.split("\n");
    const closed = lines.length > 1 && lines[lines.length - 1].trim().startsWith(FENCE);
    const body = lines.slice(1, closed ? -1 : undefined);
    return { type: "code", code: body.join("\n"), lang: lines[0].slice(FENCE.length).trim() };
  }
  const image = parseImageBlock(raw);
  if (image) return { type: "image", ...image };
  if (isBlockquote(raw)) return { type: "quote", tokens: tokenizeInline(stripBlockquote(raw)) };

  const lines = raw.split("\n");
  const table = parseTable(lines);
  if (table) return table;
  if (lines.every((line) => ORDERED_ITEM.test(line.trim()) || !line.trim())) return buildList(lines, true);
  if (lines.every((line) => BULLET_ITEM.test(line.trim()) || !line.trim())) return buildList(lines, false);
  if (afterFurtherReading) {
    const bare = lines.map((line) => line.trim().replace(BULLET_ITEM, ""));
    return { type: "list", ordered: false, items: bare.filter(Boolean).map(tokenizeInline) };
  }
  return { type: "paragraph", tokens: tokenizeInline(raw) };
}

/** Parses a post body into typed blocks. Pure: the component only maps blocks to elements. */
export function parseBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  let afterFurtherReading = false;
  for (const raw of splitRawBlocks(content)) {
    const block = parseBlock(raw, afterFurtherReading);
    blocks.push(block);
    afterFurtherReading =
      block.type === "heading" && FURTHER_READING.test(block.tokens.map((t) => ("text" in t ? t.text : "")).join("").trim());
  }
  return blocks;
}
