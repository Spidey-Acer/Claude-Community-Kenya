import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Make your attending card — Claude Community Kenya"

export default function Image() {
  return socialCard("Make your attending card", "Events")
}
