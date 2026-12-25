export interface Command {
  href: string
  label: string
  group: string
}

/** Every typed word must appear in the label or its group. */
export function matchCommands<T extends Command>(commands: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return commands.filter((c) => {
    const haystack = `${c.label} ${c.group}`.toLowerCase()
    return words.every((w) => haystack.includes(w))
  })
}
