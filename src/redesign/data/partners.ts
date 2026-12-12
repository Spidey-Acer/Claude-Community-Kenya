/**
 * Partners listed under "Supported by" on www.claudekenya.org, with their official logos.
 * Each file in public/partners was downloaded on 30 November 2026 from the organisation's own site:
 * - Anthropic: the wordmark SVG in the header of https://www.anthropic.com
 * - Hackhouse Africa: https://www.hackhouse.africa/hackhouse-full.png (site header logo)
 * - Blockchain Centre (Nairobi): https://storage.2lovelaces.com/blockchaincentre/2026/05/blockchain-centre-wide-logo.svg
 *   (the logo served by https://www.blockchaincentrenbo.com)
 * - Zone01 Kisumu: the header logo embedded in https://www.zone01kisumu.ke/assets/index-na8eP_Gs.js
 * - Technical University of Mombasa: the crest at https://workflow.tum.ac.ke/assets/img/logo.png
 *   (on the university's own domain; dark lines kept as the tint so the crest reads in one colour)
 * Logos are shown as one-colour masks, so they take the theme's text colour. Width and height are
 * set per logo for an even optical size (wide wordmarks shorter, the crest taller).
 */
export type Partner = { name: string; logo: string; w: number; h: number };

export const partners: Partner[] = [
  { name: "Anthropic", logo: "/partners/anthropic.svg", w: 176, h: 20 },
  { name: "Hackhouse Africa", logo: "/partners/hackhouse-africa.png", w: 160, h: 22 },
  { name: "Blockchain Centre", logo: "/partners/blockchain-centre.svg", w: 132, h: 39 },
  { name: "Zone01 Kisumu", logo: "/partners/zone01-kisumu.png", w: 114, h: 44 },
  { name: "Technical University of Mombasa", logo: "/partners/tum.png", w: 74, h: 62 },
];
