/** The admin's one icon registry: one meaning per glyph. */
import {
  BookOpen, Building2, CalendarDays, CalendarPlus, Camera, DoorOpen, FilePlus2, FileText, HandHeart,
  ImagePlus, LayoutDashboard, Library, Lightbulb, MessageSquare, MessagesSquare, Mic, Network,
  Presentation, Settings, ShieldAlert, UserPlus, UserRoundPlus, UsersRound, type LucideIcon,
} from "lucide-react"

export const ICON = {
  dashboard: LayoutDashboard,
  events: CalendarDays,
  impactLab: Network,
  conversations: MessagesSquare,
  partners: Building2,
  photos: Camera,
  blog: FileText,
  guides: BookOpen,
  community: Library,
  karibu: DoorOpen,
  applications: UserPlus,
  speakers: Mic,
  demos: Presentation,
  ideas: Lightbulb,
  volunteers: HandHeart,
  messages: MessageSquare,
  reports: ShieldAlert,
  team: UsersRound,
  settings: Settings,
  newEvent: CalendarPlus,
  newPost: FilePlus2,
  newPhoto: ImagePlus,
  newMember: UserRoundPlus,
} satisfies Record<string, LucideIcon>

export type IconName = keyof typeof ICON
