import Link from "next/link"

export interface Stage {
  label: string
  value: number
  href?: string
  /** Written on the step into this stage. Left out, the loss is worked out; "" writes nothing. */
  gap?: string
}

interface Props {
  /** What flows: "Welcome questions". */
  label: string
  stages: Stage[]
  empty?: string
}

/** Stages one after another, with the loss between them written out. */
export function StageFlow({ label, stages, empty = "Nothing to count yet." }: Props) {
  if (!stages.length) return <p className="adm-none">{empty}</p>
  const max = Math.max(0, ...stages.map((s) => s.value))
  return (
    <div className="adm-contain">
      <ol className="adm-flow" aria-label={label}>
        {stages.map((stage, i) => {
          const lost = i ? stages[i - 1].value - stage.value : 0
          const gap = stage.gap ?? (lost > 0 ? `${lost} lost` : "")
          const body = (
            <>
              <span className="adm-flow-value">{stage.value}</span>
              <span className="adm-flow-label">{stage.label}</span>
              <span className="adm-flow-track" aria-hidden="true">
                {stage.value > 0 && <span style={{ width: `${(stage.value / max) * 100}%` }} />}
              </span>
            </>
          )
          return (
            <li key={stage.label}>
              {i > 0 && <span className="adm-flow-gap">{gap}</span>}
              {stage.href ? (
                <Link href={stage.href} className="adm-flow-stage">{body}</Link>
              ) : (
                <span className="adm-flow-stage">{body}</span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
