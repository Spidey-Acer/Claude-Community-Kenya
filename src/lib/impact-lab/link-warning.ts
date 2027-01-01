/**
 * Links that open for the person who made them and for nobody else: the usual
 * way a build looks broken to everyone who votes on it. Read from the address
 * alone. Nothing is fetched, so this cannot tell whether one was shared since.
 */

const PRIVATE_NETWORK = /^(localhost|0\.0\.0\.0|\[::1\]|(127|10)(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2})$|\.local$/

const PRIVATE_UNTIL_SHARED: readonly { host: RegExp; name: string }[] = [
  { host: /^(drive|docs)\.google\.com$/, name: "Google Drive" },
  { host: /^photos\.(google\.com|app\.goo\.gl)$/, name: "Google Photos" },
  { host: /^(onedrive\.live\.com|1drv\.ms)$|\.sharepoint\.com$/, name: "OneDrive" },
  { host: /(^|\.)icloud\.com$/, name: "iCloud" },
  { host: /(^|\.)notion\.so$/, name: "Notion" },
  { host: /(^|\.)figma\.com$/, name: "Figma" },
]

/** What the builder should check about this link, or null when nothing stands out. */
export function linkWarning(value: string | null | undefined): string | null {
  const typed = value?.trim()
  if (!typed) return null
  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase()
  if (PRIVATE_NETWORK.test(host)) return "This address works only on your own computer or Wi-Fi, so nobody else can open it."
  if (host === "studio.youtube.com") return "This is your YouTube editing page, which only you can open. Use the video's own link."
  if (host === "claude.ai" && !url.pathname.startsWith("/public/")) {
    return "This Claude link is private until you share or publish it. Open it in a private window to check."
  }
  const found = PRIVATE_UNTIL_SHARED.find((service) => service.host.test(host))
  return found
    ? `${found.name} links are private until you let anyone with the link open them. Open yours in a private window to check.`
    : null
}
