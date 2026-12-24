import { socialCard } from "@/lib/social-card"
import { SITE_SELF_DESCRIPTION } from "@/lib/constants"
import { wavePath } from "@/lib/home/wave"

export { size, contentType } from "@/lib/social-card"
export const alt = `Claude Community Kenya. ${SITE_SELF_DESCRIPTION}`

export default function Image() {
  return socialCard("Learn Claude together.", "Community stories",
    <svg width="342" height="630" viewBox="0 0 342 630">
      <rect width="342" height="630" fill="#23201B" />
      <path fill="#A84E2D" stroke="#FBF7F0" strokeWidth="6" d={wavePath(342, 44, 0.05, 210) + "V640H0Z"} />
      <path fill="#295740" stroke="#FBF7F0" strokeWidth="6" d={wavePath(342, 44, 0.05, 420) + "V640H0Z"} />
      {Array.from({ length: 20 }, (_, i) => (
        <path key={i} d={wavePath(342, 44, 0.05, 30 * i + 15)} stroke="#FBF7F0" strokeOpacity="0.22" fill="none" />
      ))}
    </svg>,
  )
}
