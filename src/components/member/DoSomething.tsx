/** Five things a member can start, as a compact row. */
import Link from "next/link";
import { Code2, HandHeart, Lightbulb, MessagesSquare, Mic } from "lucide-react";

const CHIP =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-sand-2 bg-paper-card px-4 font-inter text-small font-semibold text-ink transition-colors hover:border-clay hover:text-clay";

export function DoSomething({ conversationHref }: { conversationHref: string }) {
  const items = [
    { label: "Share a project", href: "/showcase/submit", icon: Code2 },
    { label: "Suggest an idea", href: "/get-involved?role=idea", icon: Lightbulb },
    { label: "Offer a talk", href: "/get-involved?role=speak", icon: Mic },
    { label: "Volunteer", href: "/get-involved?role=volunteer", icon: HandHeart },
    { label: "Join a conversation", href: conversationHref, icon: MessagesSquare },
  ];
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map(({ label, href, icon: Icon }) => (
        <li key={label}>
          <Link href={href} className={CHIP}>
            <Icon aria-hidden="true" className="size-4 shrink-0 text-clay" />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
