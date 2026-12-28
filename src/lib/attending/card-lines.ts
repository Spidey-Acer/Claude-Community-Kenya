export const CARD_LINES = {
  Professional: ["Crossing while building", "Building my way into 2027", "Spending New Year’s Eve building"],
  "In between": ["Navuka mwaka nikijenga", "Mwaka mpya, project mpya", "31st tunajenga"],
  Street: ["Niko ndakas", "Form ni kubuild", "2027 ni kuomoka"],
} as const

export type CardLine = (typeof CARD_LINES)[keyof typeof CARD_LINES][number]
