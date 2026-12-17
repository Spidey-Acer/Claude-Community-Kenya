import { Braces, Cable, Layers, PanelsTopLeft, Terminal, Workflow } from "lucide-react";
import type { SubmissionType } from "@/lib/showcase/constants";
import { BrandPattern } from "./BrandPattern";

const ICONS = {
  MCP: Cable,
  PROMPT: Terminal,
  WORKFLOW: Workflow,
  TOOL: Braces,
  SHOWCASE: PanelsTopLeft,
  PROJECT: Layers,
};

/** The same category illustration appears on the card and on its detail page. */
export function WorkArtwork({ type, slug }: { type: SubmissionType; slug: string }) {
  const Icon = ICONS[type] ?? Layers;
  const tone = slug.length % 2 ? "bg-panel-dark text-on-panel-dark" : "bg-band-bg text-on-band";
  return (
    <div aria-hidden="true" className={`absolute inset-0 grid grid-cols-2 ${tone}`}>
      <div className="grid place-items-center">
        <Icon className="size-1/2 max-h-24" strokeWidth={1.4} />
      </div>
      <div className="relative"><BrandPattern seed={slug} /></div>
    </div>
  );
}
