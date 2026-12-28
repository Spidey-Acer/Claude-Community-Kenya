import { CARD_COLOURS } from "./card-layout"

export const { coral: clay, ink, cream: ivory } = CARD_COLOURS
export const oat = "#E3DACB"
type Ground = typeof clay | typeof oat | typeof ivory
export type Dye = Ground | typeof ink
export type Dyes = readonly [Dye, Dye, Dye]

function pair(background: Dye) {
  return { background, text: background === ink ? ivory : ink }
}

function mix(label: string, field: Ground, name: Dye, saying: Ground, event: Dye, dyes: Dyes) {
  return {
    label, dyes,
    pairs: { field: pair(field), name: pair(name), saying: pair(saying), event: pair(event), initials: pair(ink) },
  }
}

export const CLOTH_MIXES = {
  kanga: [
    mix("Red earth", clay, ink, ivory, clay, [ink, clay, ivory]),
    mix("Sisal", oat, ink, ivory, oat, [clay, ink, oat]),
    mix("Porcelain", ivory, ink, ivory, clay, [ink, ivory, clay]),
    mix("Ember", clay, ink, ivory, ink, [ivory, ink, clay]),
  ],
  "name-cloth": [
    mix("Letterpress", ivory, ivory, clay, ink, [ink, clay, ivory]),
    mix("Midnight", oat, ink, oat, ink, [ink, oat, clay]),
    mix("Terracotta", clay, clay, ivory, ivory, [clay, ivory, ink]),
    mix("Linen", oat, oat, ivory, clay, [oat, ink, clay]),
  ],
} as const

export type ClothDesign = keyof typeof CLOTH_MIXES
export type ClothMix = (typeof CLOTH_MIXES)[ClothDesign][number]
