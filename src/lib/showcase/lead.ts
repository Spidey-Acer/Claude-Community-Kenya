/** True when the long text starts by repeating the short one, so it is printed once. */
export function opensWith(full: string, short: string): boolean {
  const flat = (text: string) => text.replace(/\s+/g, " ").trim()
  const start = flat(short).replace(/(…|\.\.\.)$/, "").trim()
  return start !== "" && flat(full).startsWith(start)
}
