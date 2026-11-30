/**
 * True when the server's answer says the team on screen is out of date: the
 * caller no longer has a team, or the set of member ids differs from the one
 * being shown (somebody was removed, added or moved). Order is ignored so a
 * re-sorted roster does not count as a change.
 */
export function teamMembershipChanged(
  serverTeam: { members: ReadonlyArray<{ id: string }> } | null | undefined,
  shownMembers: ReadonlyArray<{ id: string }>
): boolean {
  if (!serverTeam) return true;
  if (serverTeam.members.length !== shownMembers.length) return true;
  const shownIds = new Set(shownMembers.map((m) => m.id));
  return serverTeam.members.some((m) => !shownIds.has(m.id));
}
