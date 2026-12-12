import type { Event } from "@/redesign/data/types";
import { cn, formatDate } from "@/redesign/lib/format";

/** Airport-style city codes, used on every cover without a real photo. */
export const CITY_CODE: Record<string, string> = { Nairobi: "NBO", Mombasa: "MBA", Kisumu: "KSM" };

/**
 * Event cover for events without a real photo. One set for both themes, built on Claude's dark
 * tokens: a warm charcoal card (#30302E into #262624), a faint contour texture of our own, the city
 * code in the poster face, and terracotta (#D97757) only as the accent (the star and a short rule).
 * Fixed colours on purpose, so the covers look the same on the dark and the light page.
 * TODO(r2): when event.cover.src is set, callers render <Photo> instead.
 */
export function EventPoster({ event, className, size = "md", showDate = true }: { event: Event; className?: string; size?: "sm" | "md" | "lg"; showDate?: boolean }) {
  const code = CITY_CODE[event.city] ?? event.city.slice(0, 3).toUpperCase();
  const codeSize = size === "lg" ? "text-[clamp(96px,14vw,200px)]" : size === "sm" ? "text-[clamp(44px,5vw,64px)]" : "text-[clamp(64px,8vw,104px)]";
  return (
    <div
      role="img"
      aria-label={`${event.title}, ${event.city} cover`}
      data-event-cover
      className={cn(
        "relative isolate flex flex-col justify-between overflow-hidden bg-[linear-gradient(155deg,#30302e_0%,#262624_70%,#1f1e1d_100%)] text-[#faf9f5] shadow-[inset_0_0_0_1px_rgba(222,220,209,0.12)]",
        size === "sm" ? "p-3.5" : size === "lg" ? "p-8 sm:p-10" : "p-5",
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 -z-10 size-full">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle key={i} cx="168" cy="36" r={22 + i * 22} fill="none" stroke="rgba(250,249,245,0.06)" strokeWidth="0.6" />
        ))}
      </svg>
      <div className="flex items-start justify-between gap-3">
        <p className={cn("font-medium uppercase text-[#9c9a92]", size === "sm" ? "text-[9px]" : "text-[11px]")}>{event.kind}</p>
        <svg aria-hidden="true" viewBox="0 0 24 24" className={cn("shrink-0", size === "sm" ? "size-4" : "size-5")}>
          <path d="M12 2v6M12 16v6M2 12h6M16 12h6M4.9 4.9l4.2 4.2M14.9 14.9l4.2 4.2M19.1 4.9l-4.2 4.2M9.1 14.9l-4.2 4.2" stroke="#d97757" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
      <div>
        <span aria-hidden="true" className={cn("block h-[3px] rounded-full bg-[#d97757]", size === "sm" ? "mb-2 w-5" : "mb-3 w-8")} />
        <p className={cn("cck-poster text-[#faf9f5]", codeSize)}>{code}</p>
        <p className={cn("mt-2 font-medium text-[#c2c0b6]", size === "sm" ? "text-[11px]" : "text-sm")}>
          {event.city}
          {showDate && <> · {formatDate(event.startsAt, { day: "numeric", month: "long", year: "numeric" })}</>}
        </p>
      </div>
    </div>
  );
}
