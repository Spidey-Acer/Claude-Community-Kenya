import Link from "next/link"

export interface LabRow {
  id: string
  label: string
  /** DRAFT, LIVE, CLOSED or ARCHIVED, as the database stores it. */
  status: string
  registered: number
  checkedIn: number
  projects: number
}

/** A finished lab carries no badge. */
const SAID: Record<string, string> = { LIVE: "Live", DRAFT: "Draft" }

/** Every lab on one scale: registered as the outline, checked in as the fill inside it, projects at the end. */
export function LabScale({ rows, href, empty = "No lab has been set up yet." }: { rows: LabRow[]; href: string; empty?: string }) {
  if (!rows.length) return <p className="adm-none">{empty}</p>
  const max = Math.max(1, ...rows.map((r) => r.registered))
  return (
    <div className="adm-scale">
      <p className="adm-scale-legend" aria-hidden="true">
        <span data-key="registered">Registered</span>
        <span data-key="checked">Checked in</span>
        <span data-key="projects">Projects</span>
      </p>
      <ul>
        {rows.map((r) => (
          <li key={r.id}>
            <p className="adm-scale-name">
              <Link href={href}>{r.label}</Link>
              {SAID[r.status] && <span className="adm-badge" data-tone={r.status === "LIVE" ? "go" : "done"}>{SAID[r.status]}</span>}
            </p>
            <div className="adm-scale-track" role="img" aria-label={`${r.label}: ${r.checkedIn} of ${r.registered} checked in, ${r.projects} projects`}>
              {r.registered > 0 && (
                <span className="adm-scale-bar" style={{ width: `${(r.registered / max) * 100}%` }}>
                  <span style={{ width: `${Math.min(100, (r.checkedIn / r.registered) * 100)}%` }} />
                </span>
              )}
            </div>
            <p className="adm-scale-figures" aria-hidden="true">
              <span><strong>{r.checkedIn}</strong> of {r.registered}</span>
              <span className="adm-scale-projects">{r.projects}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
