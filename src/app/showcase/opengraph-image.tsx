import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "What the community is building — Claude Community Kenya"

export default function Image() {
  return socialCard("What the community is building", "Showcase")
}
