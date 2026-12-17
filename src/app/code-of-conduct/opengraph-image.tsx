import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Code of conduct — Claude Community Kenya"

export default function Image() {
  return socialCard("Code of conduct", "Community")
}
