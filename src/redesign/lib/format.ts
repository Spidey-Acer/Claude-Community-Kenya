const TZ = "Africa/Nairobi";

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-KE", { timeZone: TZ, ...opts }).format(new Date(iso));
}

export function monthYear(iso: string) {
  return formatDate(iso, { month: "short", year: "numeric" });
}

export function dayNum(iso: string) {
  return formatDate(iso, { day: "2-digit" });
}

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
