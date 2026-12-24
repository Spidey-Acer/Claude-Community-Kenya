import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const PAPER = "#FAF9F5"
const INK = "#141413"
const CLAY = "#D97757"

// Use the same local display faces as the result cards. A missing optional
// font should still produce a PNG using the renderer's bundled sans face.
async function cardFonts() {
  try {
    const [display, body] = await Promise.all([
      readFile(join(process.cwd(), "public/fonts/AnthropicSerifDisplay-Light-Static.otf")),
      readFile(join(process.cwd(), "public/fonts/AnthropicSansDisplay-Semibold-Static.otf")),
    ])
    return [{ name: "Display", data: display }, { name: "Body", data: body }]
  } catch {
    return []
  }
}

function shorten(value: string, limit: number) {
  const text = value.trim().replace(/\s+/g, " ")
  const chars = Array.from(text)
  return chars.length > limit ? chars.slice(0, limit - 1).join("").trimEnd() + "…" : text
}

/** Social previews never embed a removable photo or fetch member-supplied URLs. */
export async function socialCard(title: string, section: string, artwork?: React.ReactNode) {
  const fonts = await cardFonts()
  const heading = shorten(title.replace(/&#x27;/gi, "’"), 125)
  const fontSize = heading.length > 85 ? 50 : heading.length > 54 ? 60 : heading.length > 30 ? 74 : 90
  const flip = heading.length % 2 === 0
  return new ImageResponse(
    <div style={{
      ...size, display: "flex", overflow: "hidden", background: PAPER, color: INK,
      fontFamily: fonts.length ? "Body" : "sans-serif",
    }}>
      <div style={{ width: 858, padding: "54px 56px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontSize: 34, alignItems: "center", letterSpacing: -1 }}>
          Claude Community Kenya
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
          <div style={{ fontSize: 23, marginBottom: 18, letterSpacing: 2, textTransform: "uppercase" }}>
            {shorten(section, 48)}
          </div>
          <div style={{
            fontSize, lineHeight: 1.06, letterSpacing: -1.5, wordBreak: "break-word",
            fontFamily: fonts.length ? "Display" : "sans-serif",
          }}>{heading}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", fontSize: 24 }}>
          <div style={{ width: 56, height: 6, background: CLAY, marginRight: 16 }} />
          claudekenya.org
        </div>
      </div>
      {artwork ?? <svg width="342" height="630" viewBox="0 0 342 630">
        <rect width="342" height="630" fill={INK} />
        <path d="M0 0h342v180H180A180 180 0 0 1 0 0Z" fill={flip ? CLAY : PAPER} />
        <path d="M0 180h171v171H0Z" fill={PAPER} />
        <circle cx="85.5" cy="265.5" r="70" fill={CLAY} />
        <path d="M171 351a171 171 0 0 1 171-171v171Z" fill={flip ? PAPER : CLAY} />
        <path d="M0 351h342v279H0Z" fill={CLAY} />
        <path d="M0 630V522a171 171 0 0 1 342 0v108h-57V522a114 114 0 0 0-228 0v108Z" fill={INK} />
        <path d="M114 630V522a57 57 0 0 1 114 0v108Z" fill={PAPER} />
      </svg>}
    </div>,
    { ...size, fonts: fonts.length ? fonts : undefined },
  )
}
