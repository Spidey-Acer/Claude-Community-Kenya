/** Profile links as a member types them ("github.com/name") or as a full URL. */

export type ProfileLinkKind = "linkedin" | "github" | "website";

export type ProfileLinkResult =
  | { ok: true; url: string | null }
  | { ok: false; error: string };

const LINK_HELP: Record<ProfileLinkKind, string> = {
  linkedin: "Use a LinkedIn link, like linkedin.com/in/your-name.",
  github: "Use a GitHub link, like github.com/your-name.",
  website: "Use a site link, like yoursite.com.",
};

function hostAllowed(hostname: string, roots: readonly string[]) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return roots.some((root) => host === root || host.endsWith(`.${root}`));
}

function allowed(kind: ProfileLinkKind, hostname: string): boolean {
  switch (kind) {
    case "website":
      return true;
    case "linkedin":
      return hostAllowed(hostname, ["linkedin.com", "lnkd.in"]);
    case "github":
      return hostAllowed(hostname, ["github.com"]);
    default: {
      const neverKind: never = kind;
      return neverKind;
    }
  }
}

/** Empty input clears the link. Anything else must be an http(s) URL on the right site. */
export function normalizeProfileLink(raw: string, kind: ProfileLinkKind): ProfileLinkResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, url: null };
  if (trimmed.length > 300) return { ok: false, error: "That link is too long." };
  if (/^(javascript|data|file|vbscript|about):/i.test(trimmed)) {
    return { ok: false, error: LINK_HELP[kind] };
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    return { ok: false, error: LINK_HELP[kind] };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: LINK_HELP[kind] };
  }
  if (!parsed.hostname || !allowed(kind, parsed.hostname)) {
    return { ok: false, error: LINK_HELP[kind] };
  }
  return { ok: true, url: parsed.toString() };
}

/** Short label for a stored profile URL, for example "github.com/your-name". */
export function profileLinkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/$/, "");
    return `${parsed.host.replace(/^www\./, "")}${path}`;
  } catch {
    return url.replace(/^https?:\/\//i, "");
  }
}
