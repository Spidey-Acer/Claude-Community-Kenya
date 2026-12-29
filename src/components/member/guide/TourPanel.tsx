/** The panel at the bottom of the screen: Redio, one step, Skip and Next. No overlay. */
import type { Ref } from "react"
import { BTN_OUTLINE, BTN_PRIMARY, LEAD, META, SUBHEAD } from "@/components/karibu/kit/tokens"
import { Redio } from "./Redio"
import type { TourStep } from "./tour-logic"

export function TourPanel({ step, index, count, onNext, onSkip, ref }: {
  step: TourStep
  index: number
  count: number
  onNext: () => void
  onSkip: () => void
  ref?: Ref<HTMLDivElement>
}) {
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
      tabIndex={-1}
      className="fixed inset-x-2 bottom-2 z-50 rounded-panel border border-sand-2 bg-paper-card p-3 shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-clay sm:left-auto sm:right-4 sm:w-[380px]"
    >
      <h2 id="tour-title" className={`break-words ${SUBHEAD}`}>{step.title}</h2>
      <p id="tour-text" className={`mt-1 ${LEAD}`}>{step.text}</p>
      {/* Redio stands under the words, so he is 96px tall and the panel stays low. */}
      <div className="flex items-end gap-3">
        {/* A light tile in both themes: Redio's outline is ink. */}
        <div className="shrink-0 rounded-card bg-[#FAF9F5]">
          <Redio pose={step.pose} className="size-24 overflow-visible" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-end gap-2">
          <span className={META}>Step {index + 1} of {count}</span>
          <div className="flex gap-2">
            {index < count - 1 && <button type="button" onClick={onSkip} className={`${BTN_OUTLINE} !min-h-11`}>Skip</button>}
            <button type="button" onClick={onNext} className={`${BTN_PRIMARY} !min-h-11`}>{index === count - 1 ? "Done" : "Next"}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
