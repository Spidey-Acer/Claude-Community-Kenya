import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Learn with the community — Claude Community Kenya"

export default function Image() {
  return socialCard("Learn with the community", "Resources")
}
