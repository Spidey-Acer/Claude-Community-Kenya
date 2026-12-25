/**
 * How far a page title steps down on a phone, by its length. Put the answer in
 * `data-title` on the h1; globals.css holds the sizes. The steps keep a title
 * within four lines on a 360px screen. Wider screens ignore them.
 */
export type TitleStep = "long" | "longer" | "longest";

export function titleStep(title: string): TitleStep | undefined {
  if (title.length > 90) return "longest";
  if (title.length > 66) return "longer";
  if (title.length > 44) return "long";
  return undefined;
}
