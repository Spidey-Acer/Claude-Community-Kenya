/**
 * EmptyState: the designed "nothing here yet" card. A title, one line of body
 * copy, and an optional action (a link or button the caller supplies).
 */

import type { ReactNode } from "react";
import { EMPTY_TITLE } from "./tokens";

interface EmptyStateProps {
  title: ReactNode;
  body: string;
  action?: ReactNode;
}

export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <div className="cck-card tone-paper !gap-0 p-8 sm:p-10">
      <h2 className={`${EMPTY_TITLE} mb-3`}>{title}</h2>
      <p className="mb-6 max-w-[520px] font-inter text-[15px] leading-[1.6] text-ink-soft">{body}</p>
      {action && <div className="flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}
