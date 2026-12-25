export const EVENT_TYPE_LABELS: Record<string, string> = {
  MEETUP: "Meetup",
  WORKSHOP: "Workshop",
  CAREER_TALK: "Career talk",
  HACKATHON: "Hackathon",
  CONFERENCE: "Conference",
  CONVERSATIONS: "Conversations",
}

const EVENT_STATUS_LABELS: Record<string, string> = {
  UPCOMING: "Upcoming",
  REGISTRATION_OPEN: "Registration open",
  SOLD_OUT: "Sold out",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
}

const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))

export const EVENT_TYPE_OPTIONS = options(EVENT_TYPE_LABELS)
export const EVENT_STATUS_OPTIONS = options(EVENT_STATUS_LABELS)
