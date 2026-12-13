"use client";

/**
 * KaribuNav: the public site's navigation chrome. Since the UI redesign it is
 * the HeroUI navbar alone; its phone menu (KaribuMobileMenu) replaced the
 * old fixed bottom tabs and menu sheet, which have been removed.
 */

import { KaribuHeader } from "@/components/karibu/KaribuHeader";

export function KaribuNav() {
  return <KaribuHeader />;
}
