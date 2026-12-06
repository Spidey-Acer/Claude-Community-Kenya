import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forgot password | Claude Community Kenya",
  alternates: { canonical: "/forgot-password" },
  robots: { index: false, follow: false },
};

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
