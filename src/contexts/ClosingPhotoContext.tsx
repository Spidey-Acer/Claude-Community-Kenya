"use client";

import { createContext, useContext, type ReactNode } from "react";

/** No provider means no photo: the band then shows its plain dark ground. */
const ClosingPhotoContext = createContext<string | null>(null);

/**
 * Carries the closing band's photo from the server to client pages. The root
 * layout passes a path that `loadPublicPhotos()` has already checked, so a
 * photo an admin has hidden arrives here as null.
 */
export function ClosingPhotoProvider({ value, children }: { value: string | null; children: ReactNode }) {
  return <ClosingPhotoContext.Provider value={value}>{children}</ClosingPhotoContext.Provider>;
}

export function useClosingPhoto(): string | null {
  return useContext(ClosingPhotoContext);
}
