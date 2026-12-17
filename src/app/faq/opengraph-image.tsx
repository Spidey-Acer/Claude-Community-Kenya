import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Questions, answered. — Claude Community Kenya"

export default function Image() {
  return socialCard("Questions, answered.", "Community FAQ")
}
