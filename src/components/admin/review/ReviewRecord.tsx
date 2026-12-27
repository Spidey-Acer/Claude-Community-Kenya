import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { RecordLayout } from "@/components/admin/ui/RecordLayout"
import { safeLinkTarget } from "@/lib/safe-link"
import { DecisionBar, type Decision } from "./DecisionBar"
import { decodeStored } from "@/lib/input-sanitization"

interface Props {
  title: string
  back: { href: string; label: string }
  facts: [string, ReactNode][]
  links?: [string, string | null | undefined][]
  sections: [string, ReactNode][]
  decision: Omit<Decision, "listHref">
}

export function ReviewRecord({ back, links = [], decision, ...stored }: Props) {
  // Elements in facts and sections are not plain objects, so they pass through.
  const { title, facts, sections } = decodeStored(stored)
  const shown = links.flatMap(([label, url]) => {
    const href = url ? safeLinkTarget(url, false) : null
    return href ? [[label, href] as const] : []
  })
  return (
    <div className="adm-content">
      <Link href={back.href} className="adm-btn self-start justify-self-start" data-variant="ghost">
        <ArrowLeft size={16} aria-hidden="true" />
        {back.label}
      </Link>
      <PageHeader title={title} />
      <RecordLayout
        summary={
          <Panel title="Facts">
            <dl className="grid gap-3">
              {facts.filter(([, value]) => value !== null && value !== undefined && value !== "").map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="adm-row-sub font-mono">{label}</dt>
                  <dd className="adm-row-title">{value}</dd>
                </div>
              ))}
            </dl>
            {shown.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {shown.map(([label, href]) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="adm-btn">
                    {label}
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </Panel>
        }
      >
        <div className="grid min-w-0 gap-4">
          {sections.map(([heading, body]) => (
            <Panel key={heading} title={heading}>
              <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">{body}</div>
            </Panel>
          ))}
        </div>
      </RecordLayout>
      <DecisionBar key={decision.id} {...decision} name={decodeStored(decision.name)} listHref={back.href} />
    </div>
  )
}
