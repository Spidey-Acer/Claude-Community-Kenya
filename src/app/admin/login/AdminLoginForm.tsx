"use client"

import { useState, useTransition } from "react"
import { signIn, signOut, useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { LoaderCircle, TriangleAlert } from "lucide-react"
import { Field } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"])

/**
 * Admin sign-in form. Server-side parent (`page.tsx`) already redirected
 * authenticated admins to /admin before we get here, so this component
 * only needs to handle:
 *   1. Submitting credentials and routing to /admin on success.
 *   2. The "you're signed in but not an admin" recovery state — show a
 *      sign-out button instead of the submit, so the user can swap accounts
 *      without bouncing through the layout's access-denied screen.
 */
export function AdminLoginForm() {
  const router = useRouter()
  const { data: session, status } = useSession()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const sessionRole = (session?.user as { role?: string } | undefined)?.role
  const signedInNonAdmin =
    status === "authenticated" && (!sessionRole || !ADMIN_ROLES.has(sessionRole))

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const form = new FormData(e.currentTarget)
    const email = form.get("email") as string
    const password = form.get("password") as string

    startTransition(async () => {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      })
      if (result?.error) {
        setError("Invalid email or password.")
        return
      }
      // Full reload so the server-rendered layout picks up the new session
      // cookie and re-evaluates the admin-redirect in page.tsx.
      window.location.assign("/admin")
    })
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <p className="adm-brand mb-2 gap-2">
          <span className="adm-dot" aria-hidden="true" />
          cck ~/admin
        </p>
        <Panel title="Sign in">
          <form onSubmit={handleSubmit} className="grid gap-4">
            <h1 className="text-lg">CCK admin</h1>
            <Field label="Email address" name="email" type="email" required autoComplete="email" placeholder="admin@claudekenya.org" />
            <Field label="Password" name="password" type="password" required autoComplete="current-password" />

            {(signedInNonAdmin || error) && (
              <div role="alert" className="flex items-start gap-2 text-sm" data-tone="fail">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>
                  {error ?? "This account doesn't have admin access. Sign out and sign in with an admin account."}
                </span>
              </div>
            )}

            {signedInNonAdmin ? (
              <button type="button" className="adm-btn" onClick={() => signOut({ callbackUrl: "/admin/login" })}>
                Sign out
              </button>
            ) : (
              <button type="submit" disabled={isPending} className="adm-btn" data-variant="primary">
                {isPending && <LoaderCircle size={16} aria-hidden="true" className="animate-spin" />}
                {isPending ? "Signing in" : "Sign in"}
              </button>
            )}
          </form>
        </Panel>
        <p className="adm-row-sub mt-4 text-center">Authorised people only</p>
      </div>
    </div>
  )
}
