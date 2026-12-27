import { auth } from "@/auth"
import type { Can } from "./nav"
import { canFor } from "./people-bands"

/** What the signed-in admin may do. No role, nothing. */
export async function adminCan(): Promise<Can> {
  return canFor(await auth())
}
