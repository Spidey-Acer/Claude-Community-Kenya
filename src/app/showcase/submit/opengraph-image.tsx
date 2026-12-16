import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Share your work — Claude Community Kenya"

export default function Image() {
  return socialCard("Share your work", "Showcase")
}
