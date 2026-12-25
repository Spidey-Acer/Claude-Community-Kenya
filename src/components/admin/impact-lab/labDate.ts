const LAB_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Nairobi",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

/** "25 Dec, 22:13", in Nairobi time whatever the laptop is set to. */
export function labTime(value: string | number | Date): string {
  return LAB_TIME.format(new Date(value))
}
