import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Get involved — Claude Community Kenya"

export default function Image() {
  return socialCard("Get involved", "Community")
}
