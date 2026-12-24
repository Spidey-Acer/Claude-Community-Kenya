/**
 * FaqList: questions as native disclosures. Every answer is in the page, so
 * it can be read and searched without JavaScript.
 */

import { ChevronDown } from "lucide-react";
import { LEAD, SUBHEAD } from "../kit/tokens";
import styles from "./Inner.module.css";

export function FaqList({ items }: { items: readonly { id: string; question: string; answer: string }[] }) {
  return (
    <div>
      {items.map((item) => (
        <details key={item.id} className={styles.question}>
          <summary>
            <h3 className={`${SUBHEAD} text-current`}>{item.question}</h3>
            <ChevronDown className="size-5" aria-hidden="true" />
          </summary>
          <p className={LEAD}>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
