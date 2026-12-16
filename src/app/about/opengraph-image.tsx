import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "About our community — Claude Community Kenya"

export default function Image() {
  return socialCard("About our community", "Who we are")
}
