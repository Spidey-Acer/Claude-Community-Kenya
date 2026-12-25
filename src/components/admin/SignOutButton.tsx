"use client"

import { signOut } from "next-auth/react"

export function SignOutButton() {
  return (
    <button type="button" className="adm-btn" data-variant="primary" onClick={() => signOut({ callbackUrl: "/admin/login" })}>
      Sign out
    </button>
  )
}
