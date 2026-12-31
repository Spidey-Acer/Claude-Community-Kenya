/** Five things a member can start, as one button group. */
import Link from "next/link";
import { Code2, HandHeart, Lightbulb, MessagesSquare, Mic } from "lucide-react";
import { BTN_GROUP, BTN_OUTLINE } from "@/components/karibu/kit/tokens";

export function DoSomething({ conversationHref }: { conversationHref: string }) {
  const items = [
    { label: "Share a project", href: "/showcase/submit", icon: Code2 },
    { label: "Suggest an idea", href: "/get-involved?role=idea", icon: Lightbulb },
    { label: "Offer a talk", href: "/get-involved?role=speak", icon: Mic },
    { label: "Volunteer", href: "/get-involved?role=volunteer", icon: HandHeart },
    { label: "Join a conversation", href: conversationHref, icon: MessagesSquare },
  ];
  return (
    <ul className={BTN_GROUP}>
      {items.map(({ label, href, icon: Icon }) => (
        <li key={label}>
          <Link href={href} className={`w-full px-4! text-small! ${BTN_OUTLINE}`}>
            <Icon aria-hidden="true" className="size-4 shrink-0 text-clay" />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
