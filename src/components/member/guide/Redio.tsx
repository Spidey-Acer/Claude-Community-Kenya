/**
 * Redio, the guide: our own transistor radio. Decoration only; the words are in
 * the panel. Poses are CSS transforms on groups, and every movement sits inside
 * the no-preference query, so "reduce motion" leaves the poses alone.
 */
import type { RedioPose } from "./tour-logic"

const INK = "#141413"
const IVORY = "#FAF9F5"
const OAT = "#E3DACB"
const CLAY = "#D97757"
const GOLD = "#E3AC3F"

const POSES = `
.redio .ant{transform-origin:302px 156px}
.redio .body{transform-origin:200px 372px}
.redio .lips{transform-origin:148px 268px}
.redio .eyes{transform-origin:148px 214px}
.redio[data-pose=hello] .body{transform:rotate(-6deg)}
.redio[data-pose=point] .ant{transform:rotate(-22.5deg)}
.redio[data-pose=point] .eyes{transform:translate(0,-9px)}
.redio[data-pose=goodbye] .ant{transform:rotate(70deg) scale(.82)}
.redio[data-pose=goodbye] .body{transform:rotate(5deg)}
`

const MOTION = `
@media (prefers-reduced-motion: no-preference){
.redio .ant,.redio .body,.redio .eyes{transition:transform .5s}
.redio[data-pose=hello] .ant{animation:redio-wag .5s ease-in-out 4 alternate}
.redio[data-pose=talk] .lips,.redio[data-pose=hello] .lips{animation:redio-talk .28s ease-in-out 9 alternate}
.redio[data-pose=point] .ant{animation:redio-point .6s ease-in-out .5s 4 alternate}
.redio[data-pose=goodbye] .waves{animation:redio-wave .6s ease-in-out 4 alternate}
}
@keyframes redio-wag{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
@keyframes redio-talk{to{transform:scaleY(2.2)}}
@keyframes redio-point{from{transform:rotate(-22.5deg)}to{transform:rotate(-22.5deg) scale(1.1)}}
@keyframes redio-wave{to{transform:translateX(-10px)}}
`

const WAVES: Record<RedioPose, string> = {
  hello: "M28 232q-20 34 0 68",
  talk: "M28 244q-14 22 0 44",
  point: "",
  goodbye: "M32 222q-22 30 0 60M12 206q-36 46 0 92",
}

export function Redio({ pose, className, still }: { pose: RedioPose; className?: string; still?: boolean }) {
  return (
    <svg className={`redio ${className ?? ""}`} data-pose={pose} viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <style>{still ? POSES : POSES + MOTION}</style>
      <g className="body" stroke={INK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <g className="ant">
          <path d="M302 156L326 98" strokeWidth="22" />
          <path d="M302 156L326 98" stroke={OAT} strokeWidth="6" />
          <path d="M326 98L350 40" strokeWidth="13" />
          <circle cx="350" cy="40" r="18" fill={CLAY} />
        </g>
        <path d="M112 160V126Q112 106 134 106H240Q262 106 262 126V160" strokeWidth="32" />
        <path d="M112 160V126Q112 106 134 106H240Q262 106 262 126V160" stroke={IVORY} strokeWidth="14" />
        <path d="M84 364v14h36v-14M280 364v14h36v-14" fill={INK} />
        <path d="M46 186Q46 154 80 154H320Q354 154 354 186V332Q354 364 320 364H80Q46 364 46 332Z" fill={GOLD} />
        {pose === "goodbye" ? (
          <path d="M86 220q22 -24 44 0M166 220q22 -24 44 0" />
        ) : (
          <g className="eyes">
            <circle cx="108" cy="214" r="28" fill={IVORY} />
            <circle cx="188" cy="214" r="28" fill={IVORY} />
            <g fill={INK} stroke="none">
              <circle cx="111" cy="217" r="12" />
              <circle cx="191" cy="217" r="12" />
              <circle cx="116" cy="212" r="4" fill="#fff" />
              <circle cx="196" cy="212" r="4" fill="#fff" />
            </g>
          </g>
        )}
        <path className="lips" d="M118 272q30 24 60 0" />
        <circle cx="280" cy="278" r="58" fill={OAT} />
        <path d="M250 256h60M240 278h80M250 300h60" strokeWidth="10" />
        <path d="M80 330h70" stroke={IVORY} />
        <circle cx="168" cy="330" r="9" fill={CLAY} />
      </g>
      <path className="waves" d={WAVES[pose]} stroke={INK} strokeWidth="10" strokeLinecap="round" fill="none" />
    </svg>
  )
}
