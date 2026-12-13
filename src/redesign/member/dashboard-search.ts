import type { DashIconName } from "./DashIcons";

/** One place the dashboard search can send someone. Keywords are the questions people actually type. */
export interface DashSearchItem {
  group: "Workspace" | "Account" | "Community";
  label: string;
  hint: string;
  href: string;
  keywords: string;
  icon: DashIconName;
}

const STAFF = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"]);

const workspace: DashSearchItem[] = [
  {
    group: "Workspace",
    label: "Home",
    hint: "Your overview, the next event, and what needs you",
    href: "/dashboard",
    keywords: "overview dashboard start home where do I begin",
    icon: "home",
  },
  {
    group: "Workspace",
    label: "Events",
    hint: "Upcoming meetups, workshops, and hackathons",
    href: "/dashboard#events",
    keywords: "calendar meetup workshop when is the next event nairobi mombasa kisumu luma register",
    icon: "events",
  },
  {
    group: "Workspace",
    label: "Impact Lab",
    hint: "Your team, registration, and the build",
    href: "/dashboard/impact-lab",
    keywords: "hackathon team matching where is my team register join a team submission deadline",
    icon: "lab",
  },
  {
    group: "Workspace",
    label: "My submissions",
    hint: "What you sent, and whether it is still in review",
    href: "/dashboard#submissions",
    keywords: "projects ideas demos status what did I submit my builds",
    icon: "builds",
  },
  {
    group: "Workspace",
    label: "Submit a project",
    hint: "Share a project, demo, tool, or prompt",
    href: "/dashboard/submit",
    keywords: "how do I submit share showcase ship a build post a project",
    icon: "upload",
  },
];

const account: DashSearchItem[] = [
  {
    group: "Account",
    label: "Profile",
    hint: "Name, email, phone, photo, LinkedIn, and GitHub",
    href: "/dashboard/profile",
    keywords: "account settings edit my name change email phone number photo avatar linkedin github website portfolio links how do I update my profile where do I add linkedin",
    icon: "profile",
  },
  {
    group: "Account",
    label: "Verify email",
    hint: "Send the confirmation message again",
    href: "/dashboard#verify",
    keywords: "verification inbox confirm my email resend did not get the email",
    icon: "mail",
  },
];

const admin: DashSearchItem = {
  group: "Account",
  label: "Admin",
  hint: "The staff panel",
  href: "/admin",
  keywords: "staff moderator settings back office",
  icon: "admin",
};

const community: DashSearchItem[] = [
  {
    group: "Community",
    label: "Back to the site",
    hint: "The public Claude Kenya site",
    href: "/",
    keywords: "homepage landing public site leave the dashboard",
    icon: "back",
  },
  {
    group: "Community",
    label: "Guides",
    hint: "Claude Code, the API, and workflows",
    href: "/resources",
    keywords: "learn docs documentation how do I use claude code api guide",
    icon: "external",
  },
  {
    group: "Community",
    label: "FAQ",
    hint: "Answers to common questions",
    href: "/faq",
    keywords: "help questions frequently asked",
    icon: "external",
  },
  {
    group: "Community",
    label: "Code of conduct",
    hint: "How we expect people to show up",
    href: "/code-of-conduct",
    keywords: "rules behaviour behavior safety community standards",
    icon: "external",
  },
];

export const DASH_SEARCH_GROUPS: DashSearchItem["group"][] = ["Workspace", "Account", "Community"];

/** Feature search for the member dashboard. Staff also get the admin panel. */
export function dashboardSearchItems(role: string): DashSearchItem[] {
  return [...workspace, ...account, ...(STAFF.has(role) ? [admin] : []), ...community];
}
