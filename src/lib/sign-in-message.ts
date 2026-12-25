/** What a sign-in form shows for a refused try. `code` comes from next-auth. */
export function signInErrorMessage(code: string | undefined): string {
  const minutes = /^locked-(\d+)$/.exec(code ?? "")?.[1]
  if (!minutes) return "Invalid email or password."
  const unit = minutes === "1" ? "minute" : "minutes"
  return `Too many tries. Try again in ${minutes} ${unit}, or reset your password.`
}
