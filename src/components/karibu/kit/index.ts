/**
 * Page kit barrel: the shared building blocks for Karibu inner pages. Import
 * from here so a page reads as a list of kit parts rather than hand-rolled
 * markup. Colour pairs are guarded by `__tests__/kit-contrast.test.ts`.
 */

export { Masthead } from "./Masthead";
export { Section } from "./Section";
export { Clawd, type ClawdSize } from "./Clawd";
export { WorkCard } from "./WorkCard";
export { PostCard } from "./PostCard";
export { ReportCard } from "./ReportCard";
export { Field, type FieldControlProps } from "./Field";
export { EmptyState } from "./EmptyState";
export { NewTabNote } from "./NewTabNote";
export { Button, type ButtonVariant } from "./Button";
export { SectionHeading } from "./SectionHeading";
export { BrandPattern } from "./BrandPattern";
export { SiteImage } from "./SiteImage";
export { Photo } from "./Photo";
export { Slab } from "./Slab";
export { SlabMotion } from "./SlabMotion";
export { EventRow } from "./EventRow";
export { EventTicket } from "./EventTicket";
export * from "./tokens";
export * from "./event-format";
export * from "./event-title";
