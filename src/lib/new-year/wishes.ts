/** New Year wishes: the words and limits shared by the form, the page and the route. */

/**
 * Wishes live in an event's question session with this exact title, so the
 * organisers' existing approve and reject screen serves them, with no new table.
 * Opening the session opens the form. Closing it is the off switch.
 */
export const WISHES_SESSION_TITLE = "New Year wishes";

/** Short enough to read off a big screen in one breath. */
export const MAX_WISH_LENGTH = 140;
export const MAX_WISHER_LENGTH = 30;

export interface Wish {
  id: string;
  text: string;
  name: string;
}

export interface WishWall {
  open: boolean;
  wishes: Wish[];
}
