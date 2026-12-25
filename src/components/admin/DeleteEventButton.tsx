import { DeleteButton } from "./DeleteButton"

export function DeleteEventButton({ id, title, goesWith }: { id: string; title: string; goesWith: string[] }) {
  return (
    <DeleteButton
      url={`/api/admin/events/${id}`}
      then="/admin/events"
      label="Delete event"
      title={`Delete "${title}"?`}
      description="The event is removed from the site. This cannot be undone."
      goesWith={goesWith}
    />
  )
}
