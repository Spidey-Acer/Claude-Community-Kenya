import { requireAdminSession } from "@/lib/auth-helpers"
import { BlogForm } from "../BlogForm"

export default async function NewBlogPostPage() {
  await requireAdminSession()
  return <BlogForm />
}
