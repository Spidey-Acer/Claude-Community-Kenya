import { TYPE_LABELS, type SubmissionType } from "@/lib/showcase/constants";
import objects from "../objects/Objects.module.css";

/** Stands in on the detail page for work that has no picture: its type, printed. */
export function WorkArtwork({ type }: { type: SubmissionType }) {
  return (
    <div aria-hidden="true" className={objects.initial} data-tone={type === "PROMPT" ? undefined : "dark"}>
      {TYPE_LABELS[type]}
    </div>
  );
}
