import { socialCard } from "@/lib/social-card"
import { SITE_SELF_DESCRIPTION } from "@/lib/constants"

export { size, contentType } from "@/lib/social-card"
export const alt = `Claude Community Kenya. ${SITE_SELF_DESCRIPTION}`

export default function Image() {
  return socialCard("Learn Claude with people near you.", "Community")
}
