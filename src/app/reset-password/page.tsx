import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/redesign/auth/AuthShell";
import { ResetForm } from "@/redesign/auth/AuthForms";

export const metadata: Metadata = { title: "Reset password", description: "Choose a new password for your Claude Community Kenya account." };

export default function ResetPage() {
  return (
    <AuthShell
      title="Choose a new password"
      lead="Use at least 8 characters. A short phrase is easier to remember."
      panelTitle="Build with Claude in Nairobi, Kisumu and Mombasa."
      panelLead="Almost there. Set a new password and you are back in."
      switcher={
        <Link href="/login" className="font-medium text-clay hover:underline hover:underline-offset-4">
          Back to log in.
        </Link>
      }
    >
      <ResetForm />
    </AuthShell>
  );
}
