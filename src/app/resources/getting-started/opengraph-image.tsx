import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Getting started with Claude — Claude Community Kenya"

export default function Image() {
  return socialCard("Getting started with Claude", "Learn")
}
