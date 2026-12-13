import type { Metadata } from "next";
import { PageHero } from "@/redesign/sections/Shared";
import { Container } from "@/redesign/ui/Primitives";
import { site } from "@/redesign/data/site";

export const metadata: Metadata = { title: "Privacy", description: "What Claude Community Kenya collects, why, and how to remove it." };

// TODO(legal): Peter to review this draft against the Kenya Data Protection Act, 2019, before launch.
const sections = [
  { h: "What we collect", p: ["When you join, sign up for an event, subscribe to the newsletter or submit a form, we collect what you give us: usually your name, email address, city and anything you write in the form.", "When you sign in, we keep your profile, your Impact Lab team and your submissions. We do not collect payment details."] },
  { h: "Why we collect it", p: ["To run events, form Impact Lab teams, send the newsletter you asked for and reply to you. That is it. We never sell your data and we never use it for advertising."] },
  { h: "Who we share it with", p: ["Event registrations go through Luma. Photos are stored with our media host. Organisers see your name and team at events you join. We share nothing else unless the law requires it."] },
  { h: "Photos at events", p: ["We take photos at events and share them in the gallery. If you would rather not appear, tell an organiser on the day, or email us and we will remove the photo."] },
  { h: "Your choices", p: ["You can download or delete your data at any time from your account, or by emailing us. You can unsubscribe from the newsletter from any email."] },
];

export default function PrivacyPage() {
  return (
    <>
      <PageHero eyebrow="Privacy" title={<>Your data, <em className="font-display text-clay">plainly.</em></>} lead="A short, honest summary of what we collect and why. Last updated 30 November 2026." />
      <section className="pb-24">
        <Container size="md">
          <div className="space-y-4">
            {sections.map((s, i) => (
              <section key={s.h} className="grid gap-4 cck-card tone-paper p-7 sm:grid-cols-[60px_1fr]">
                <span className="font-display text-4xl text-clay">0{i + 1}</span>
                <div><h2 className="text-2xl text-ink">{s.h}</h2>{s.p.map((p) => <p key={p} className="mt-3 text-ink-soft">{p}</p>)}</div>
              </section>
            ))}
          </div>
          <p className="mt-8 text-ink-soft">Questions? Email <a href={`mailto:${site.email}`} className="font-semibold text-clay underline underline-offset-4">{site.email}</a>. You can also manage your data from <a href="/account/data" className="font-semibold text-clay underline underline-offset-4">your account</a>.</p>
        </Container>
      </section>
    </>
  );
}
