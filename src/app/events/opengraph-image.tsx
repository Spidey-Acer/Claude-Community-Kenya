import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Meetups, workshops and build days — Claude Community Kenya"

export default function Image() {
  return socialCard("Meetups, workshops and build days", "Events")
}
