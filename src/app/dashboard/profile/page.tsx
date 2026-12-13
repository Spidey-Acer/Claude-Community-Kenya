import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { REQUIRE_EMAIL_VERIFICATION } from "@/lib/email-verification";
import { MemberShell, type NextUpItem } from "@/redesign/member/MemberShell";
import { VerifyEmailBanner } from "../VerifyEmailBanner";
import { ProfileEditor } from "../ProfileEditor";

export const metadata: Metadata = {
  title: "Profile | Claude Community Kenya",
  description: "Your name, email, and the links saved on your Claude Community Kenya account.",
  robots: { index: false, follow: false },
};

function formatJoinDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/login?callbackUrl=/dashboard/profile");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      imageUrl: true,
      linkedIn: true,
      github: true,
      website: true,
      role: true,
      emailVerified: true,
      createdAt: true,
    },
  });
  if (!user) redirect("/login");

  const needsVerify = REQUIRE_EMAIL_VERIFICATION && !user.emailVerified;
  const nextUp: NextUpItem[] = needsVerify
    ? [{ id: "verify", label: "Verify your email", href: "/dashboard#verify" }]
    : [];

  return (
    <MemberShell
      member={{ firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role }}
      nextUp={nextUp}
      title="Profile"
    >
      <div className="space-y-6">
        <header>
          <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-fg">Profile</h1>
          <p className="mt-1 max-w-xl text-sm leading-5 text-fg-muted">
            Your email, and the LinkedIn, GitHub, and site you want saved on your account.
          </p>
        </header>
        {needsVerify && <VerifyEmailBanner variant="redesign" />}
        <ProfileEditor
          initialFirstName={user.firstName}
          initialLastName={user.lastName}
          initialPhone={user.phone}
          initialImageUrl={user.imageUrl}
          initialLinkedIn={user.linkedIn}
          initialGithub={user.github}
          initialWebsite={user.website}
          email={user.email}
          memberSince={formatJoinDate(user.createdAt)}
        />
      </div>
    </MemberShell>
  );
}
