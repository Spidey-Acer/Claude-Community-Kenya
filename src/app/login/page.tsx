import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/redesign/auth/AuthShell";
import { LoginForm } from "@/redesign/auth/AuthForms";

export const metadata: Metadata = { title: "Sign in", description: "Sign in to your Claude Community Kenya account." };

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back."
      lead="Enter your email and password to access your account."
      panelTitle="Build with Claude in Nairobi, Kisumu and Mombasa."
      panelLead="Sign in to see upcoming events, your Impact Lab team and what the community has shipped."
      switcher={
        <>
          Do not have an account?{" "}
          <Link href="/signup" className="font-medium text-clay hover:underline hover:underline-offset-4">
            Register now.
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
