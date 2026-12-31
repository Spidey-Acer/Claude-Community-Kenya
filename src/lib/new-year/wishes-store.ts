/** Reads New Year wishes. Only approved ones ever leave this file. */

import { decodeHtmlEntities } from "@/lib/input-sanitization";
import { prisma } from "@/lib/prisma";
import { WISHES_SESSION_TITLE, type WishWall } from "./wishes";

/** The wall is read by people, not scrolled for ever. */
const MOST_WISHES = 60;

/** The newest wishes session, or null when an organiser has made none. */
export function findWishesSession() {
  return prisma.eventQuestionSession.findFirst({
    where: { title: WISHES_SESSION_TITLE },
    orderBy: { createdAt: "desc" },
    select: { id: true, isOpen: true },
  });
}

export async function loadWishWall(): Promise<WishWall> {
  const session = await findWishesSession();
  if (!session) return { open: false, wishes: [] };
  const rows = await prisma.eventQuestion.findMany({
    where: { sessionId: session.id, status: { in: ["APPROVED", "FEATURED"] } },
    orderBy: { createdAt: "desc" },
    take: MOST_WISHES,
    select: { id: true, body: true, submitterName: true },
  });
  return {
    open: session.isOpen,
    wishes: rows.map((row) => ({
      id: row.id,
      text: decodeHtmlEntities(row.body),
      name: decodeHtmlEntities(row.submitterName),
    })),
  };
}
