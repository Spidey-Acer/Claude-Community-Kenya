/**
 * The one extra card for an account with no proven email while a solo event is
 * coming. It reads the same whether or not the address is on the guest list,
 * and sends nothing: the mail is asked for on the page it opens.
 */
import Link from "next/link";
import { BTN_OUTLINE, LEAD } from "@/components/karibu/kit/tokens";
import type { GuestNight } from "@/lib/member/guest-night";
import { CONFIRM_PATH } from "@/lib/member/guest-view";
import { PANEL } from "./HomeSection";

export function ConfirmForSolo({ night, now }: { night: GuestNight; now: Date }) {
  const open = night.stage === "open" && (!night.closesAt || now < new Date(night.closesAt));
  return (
    <div className={`mt-4 max-w-2xl ${PANEL}`}>
      <p className={LEAD}>Coming to the Season Finale? Confirm your email to see your card and entry form.</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <a href={CONFIRM_PATH} className={BTN_OUTLINE}>Confirm your email</a>
        {open && <Link href={`/enter/${encodeURIComponent(night.cohort)}`} className={BTN_OUTLINE}>Open the entry page</Link>}
      </div>
    </div>
  );
}
