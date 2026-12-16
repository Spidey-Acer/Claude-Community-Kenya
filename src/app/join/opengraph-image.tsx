import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Join the community — Claude Community Kenya"

export default function Image() {
  return socialCard("Join the community", "Get started")
}
