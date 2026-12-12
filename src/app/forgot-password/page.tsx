import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/redesign/auth/AuthShell";
import { ForgotForm } from "@/redesign/auth/AuthForms";

export const metadata: Metadata = { title: "Forgot password", description: "Reset your Claude Community Kenya password." };

export default function ForgotPage() {
  return (
    <AuthShell
      title="Forgot your password?"
      lead="It happens. Enter your email and we will send a reset link."
      panelTitle="Build with Claude in Nairobi, Kisumu and Mombasa."
      panelLead="We will get you back in, then you can pick up where you left off."
      switcher={
        <Link href="/login" className="font-medium text-clay hover:underline hover:underline-offset-4">
          Back to log in.
        </Link>
      }
    >
      <ForgotForm />
    </AuthShell>
  );
}
