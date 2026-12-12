"use client";

/** HeroUI provider: Kenyan English locale for dates, and client-side navigation via the Next router. */
import { HeroUIProvider } from "@heroui/system";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

export function HeroProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <HeroUIProvider locale="en-KE" navigate={router.push} reducedMotion="user">
      {children}
    </HeroUIProvider>
  );
}
