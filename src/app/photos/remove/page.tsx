import type { Metadata } from "next";
import Link from "next/link";
import { Masthead, WRAP } from "@/components/karibu/kit";
import { KaribuPhotoRemovalForm } from "@/components/karibu/KaribuPhotoRemovalForm";

const DESCRIPTION =
  "In a photo on this site and want it taken down? Tell us which one and a volunteer will remove it. No reason needed.";

export const metadata: Metadata = {
  title: "Remove a photo of you",
  description: DESCRIPTION,
  alternates: { canonical: "https://www.claudekenya.org/photos/remove" },
  openGraph: {
    title: "Remove a photo of you | Claude Community Kenya",
    description: DESCRIPTION,
    url: "https://www.claudekenya.org/photos/remove",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

/** /photos/remove: the takedown request page linked from the home hero's photo ribbon. */
export default function PhotoRemovalPage() {
  return (
    <div className="bg-paper pb-16">
      <Masthead
        title="Remove a photo of you."
        lead="Our pages show photos from meetups, workshops and build days. If you are in one and would rather not be, tell us which photo. You do not need to give a reason."
      />
      <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]`}>
        <KaribuPhotoRemovalForm />
        <aside className="space-y-3 font-inter text-small text-ink-soft">
          <h2 className="font-display text-title font-medium text-ink">What happens next</h2>
          <p>A volunteer reads the request, finds the photo and takes it off the site.</p>
          <p>We reply to the email you gave once it is done.</p>
          <p>
            Prefer to talk to someone? Ask in the{" "}
            <Link href="/join" className="text-clay underline underline-offset-4 hover:text-clay-dark">
              community channels
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
