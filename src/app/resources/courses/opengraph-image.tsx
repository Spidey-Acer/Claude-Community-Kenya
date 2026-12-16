import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Courses and learning paths — Claude Community Kenya"

export default function Image() {
  return socialCard("Courses and learning paths", "Learn")
}
