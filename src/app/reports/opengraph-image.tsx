import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "What we published — Claude Community Kenya"

export default function Image() {
  return socialCard("What we published", "Reports")
}
