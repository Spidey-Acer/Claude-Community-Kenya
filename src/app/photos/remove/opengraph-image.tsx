import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Request photo removal — Claude Community Kenya"

export default function Image() {
  return socialCard("Request photo removal", "Community photos")
}
