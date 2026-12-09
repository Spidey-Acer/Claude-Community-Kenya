"use client";

/**
 * KaribuNav: the public site's navigation chrome. Since the UI redesign it is
 * the HeroUI navbar alone; its phone menu (KaribuMobileMenu) replaces the
 * fixed bottom tabs and the menu sheet, which are kept in the codebase but no
 * longer rendered.
 */

import { KaribuHeader } from "@/components/karibu/KaribuHeader";

export function KaribuNav() {
  return <KaribuHeader />;
}
