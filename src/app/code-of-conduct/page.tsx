import type { Metadata } from "next";
import { PageHero } from "@/redesign/sections/Shared";
import { Container } from "@/redesign/ui/Primitives";
import { site } from "@/redesign/data/site";

export const metadata: Metadata = { title: "Code of Conduct", description: "How we treat each other in every Claude Community Kenya space." };

const expected = ["Be respectful and inclusive", "Use welcoming and friendly language", "Be collaborative and constructive", "Accept constructive criticism with grace", "Focus on what is best for the community", "Show empathy towards other community members"];
const unacceptable = ["Harassment, intimidation or discrimination", "Trolling, insulting comments, or personal or political attacks", "Public or private harassment", "Publishing the private information of others without permission", "Unwelcome sexual attention or advances", "Other conduct that is inappropriate in a professional setting"];

export default function CodeOfConductPage() {
  return (
    <>
      <PageHero eyebrow="Community" title={<>Code of <em className="font-display text-clay">Conduct</em></>} lead="We pledge to make taking part in Claude Community Kenya a harassment-free experience for everyone, regardless of age, body size, disability, ethnicity, gender identity, level of experience, nationality, personal appearance, race, religion, or sexual identity and orientation." />
      <section className="pb-24">
        <Container size="lg" className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="cck-card tone-paper p-8">
              <h2 className="text-3xl text-ink">Expected behaviour</h2>
              <ul className="mt-5 space-y-3">{expected.map((e) => <li key={e} className="flex gap-3 text-ink-soft"><span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-clay" />{e}</li>)}</ul>
            </div>
            <div className="cck-card tone-ink p-8">
              <h2 className="text-3xl text-on-dark">Unacceptable behaviour</h2>
              <ul className="mt-5 space-y-3">{unacceptable.map((e) => <li key={e} className="flex gap-3 text-on-dark-soft"><span aria-hidden="true" className="mt-2 size-2 shrink-0 rotate-45 bg-clay-light" />{e}</li>)}</ul>
            </div>
          </div>
          <div className="kanga-frame rounded-sm bg-paper-card p-8 sm:p-10">
            <h2 className="text-3xl text-ink">Reporting</h2>
            <p className="mt-3 text-ink-soft">If you experience or witness unacceptable behaviour, report it through either channel. Every report is reviewed promptly and fairly.</p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              <li className="cck-card cck-card-dense tone-oat"><p className="text-sm text-ink-muted">Discord</p><p className="font-semibold text-ink">Send a direct message to any organiser</p></li>
              <li className="cck-card cck-card-dense tone-oat"><p className="text-sm text-ink-muted">Email</p><a href={`mailto:${site.email}`} className="font-semibold text-clay underline underline-offset-4">{site.email}</a></li>
            </ul>
          </div>
          <div className="cck-card tone-paper p-8">
            <h2 className="text-3xl text-ink">Enforcement</h2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {[["1", "First offence", "Warning"], ["2", "Repeated", "Temporary ban"], ["3", "Severe", "Permanent ban"]].map(([n, a, b]) => (
                <li key={n} className="cck-card cck-card-dense tone-oat"><span className="font-display text-5xl text-clay">{n}</span><p className="mt-2 text-sm text-ink-muted">{a}</p><p className="font-semibold text-ink">{b}</p></li>
              ))}
            </ol>
            <p className="mt-5 text-ink-soft">Organisers reserve the right to remove anyone who violates this code of conduct.</p>
          </div>
          <div className="cck-card tone-oat p-8">
            <h2 className="text-3xl text-ink">Scope</h2>
            <p className="mt-3 text-ink-soft">This code applies to all community spaces, including Discord, WhatsApp, in-person events, social media and GitHub repositories.</p>
            <p className="mt-4 text-sm text-ink-muted">Adapted from the <a className="underline underline-offset-4" href="https://www.contributor-covenant.org/version/2/1/code_of_conduct/" target="_blank" rel="noopener noreferrer">Contributor Covenant, version 2.1</a>.</p>
          </div>
        </Container>
      </section>
    </>
  );
}
