"use client"

import { useEffect } from "react"
import { POWER_COOKIE } from "./power"

/** Marks this browser session as powered on, so the draw-in never plays twice. */
export function PowerOn() {
  useEffect(() => {
    document.cookie = `${POWER_COOKIE}=1; path=/admin; SameSite=Lax`
  }, [])
  return null
}
