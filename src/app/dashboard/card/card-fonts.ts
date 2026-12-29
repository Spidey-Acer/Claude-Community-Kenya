import { Fraunces, Inter } from "next/font/google"

// The card is a finished poster and keeps the faces it was drawn for, whatever
// the site around it wears. Loaded on this page only, when the card asks.
const display = Fraunces({
  preload: false,
  variable: "--font-card-display",
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
  display: "swap",
})
const body = Inter({ preload: false, variable: "--font-card-body", subsets: ["latin"], display: "swap" })

export const CARD_FONT_VARIABLES = `${display.variable} ${body.variable}`
