"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/** Auth screens are focused: navbar plus the auth card, with no site footer or pre-footer bands. */
export const AUTH_ROUTES = ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"];

export function isAuthRoute(pathname: string) {
  return AUTH_ROUTES.some((r) => pathname === r || pathname.startsWith(r + "/"));
}

/** Member routes run inside their own app shell (sidebar and top bar), so the marketing header and footer stay out. */
export const MEMBER_ROUTES = ["/dashboard", "/profile", "/account"];

export function isMemberRoute(pathname: string) {
  return MEMBER_ROUTES.some((r) => pathname === r || pathname.startsWith(r + "/"));
}

/** Routes that bring their own chrome: no marketing header bar, no site footer. */
export function isChromelessRoute(pathname: string) {
  return isAuthRoute(pathname) || isMemberRoute(pathname);
}

/** Renders the (server-rendered) site footer everywhere except the auth and member routes. */
export function FooterGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  return isChromelessRoute(pathname) ? null : <>{children}</>;
}
