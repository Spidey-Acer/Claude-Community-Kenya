import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Notes from the community — Claude Community Kenya"

export default function Image() {
  return socialCard("Notes from the community", "Blog")
}
