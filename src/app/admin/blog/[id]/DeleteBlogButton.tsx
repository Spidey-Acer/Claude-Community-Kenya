import { DeleteButton } from "@/components/admin/DeleteButton"

export function DeleteBlogButton({ id, title }: { id: string; title: string }) {
  return (
    <DeleteButton
      url={`/api/admin/blog/${id}`}
      then="/admin/blog"
      label="Delete post"
      title={`Delete "${title}"?`}
      description="The post is removed from the site. This cannot be undone."
    />
  )
}
