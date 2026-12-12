import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/redesign/auth/AuthShell";
import { SignupForm } from "@/redesign/auth/AuthForms";

export const metadata: Metadata = { title: "Create an account", description: "Create a free Claude Community Kenya account." };

export default function SignupPage() {
  return (
    <AuthShell
      title="Create an account."
      lead="A free account lets you join Impact Labs, form teams and share your work."
      panelTitle="A free home for builders in Kenya."
      panelLead="Create an account to join Impact Labs, form a team and share what you ship with Claude."
      switcher={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-clay hover:underline hover:underline-offset-4">
            Log in.
          </Link>
        </>
      }
    >
      <SignupForm />
    </AuthShell>
  );
}
