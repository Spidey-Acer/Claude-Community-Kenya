import Link from "next/link";
import { site } from "@/redesign/data/site";
import { KenyaMap } from "@/redesign/patterns/Patterns";
import { ContourField } from "@/redesign/summit/ContourField";
import { ClawdFigure } from "@/redesign/summit/ClawdFigure";
import { Wordmark } from "./Logo";
import { Newsletter } from "./Newsletter";
import { SocialLogo, type SocialLogoName } from "./SocialLogos";

const cols = [
  { title: "Explore", links: [{ href: "/events", label: "Events" }, { href: "/resources", label: "Learn" }, { href: "/showcase", label: "Showcase" }, { href: "/gallery", label: "Gallery" }, { href: "/blog", label: "Blog" }, { href: "/reports", label: "Reports" }, { href: "/projects", label: "Projects" }] },
  { title: "Community", links: [{ href: "/about", label: "About" }, { href: "/team", label: "Team" }, { href: "/join", label: "Join" }, { href: "/get-involved", label: "Get involved" }, { href: "/season", label: "Season" }, { href: "/faq", label: "FAQ" }] },
  { title: "Fine print", links: [{ href: "/code-of-conduct", label: "Code of conduct" }, { href: "/privacy", label: "Privacy" }, { href: "/account/data", label: "Your data" }] },
];

const SOCIALS: { name: SocialLogoName; label: string; href: string }[] = [
  { name: "whatsapp", label: "WhatsApp", href: site.links.whatsapp },
  { name: "linkedin", label: "LinkedIn", href: site.links.linkedin },
  { name: "instagram", label: "Instagram", href: site.links.instagram },
  { name: "discord", label: "Discord", href: site.links.discord },
];

export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden bg-claude-black text-on-dark-soft">
      {/* <BeadBand tone="dark" /> */}
      <ContourField className="absolute inset-0 -z-10 h-full w-full" stroke="var(--clay-light)" strokeOpacity={0.08} rings={22} />
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-20 sm:px-8">
        <div className="grid gap-12 border-b border-white/12 pb-16 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <div className="flex items-end gap-4">
              <p className="cck-poster text-[clamp(64px,9vw,90px)] text-on-dark">See you<br />soon.</p>
              <ClawdFigure kind="flag" onDark className="mb-1 w-20 shrink-0 sm:w-28" />
            </div>
            <p className="mt-5 max-w-md text-lg text-on-dark-muted">The room is always open, and the next meetup is never far away.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={site.links.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-1.5 rounded-full bg-claude-orange px-6 font-medium text-claude-black transition-colors hover:bg-paper-card">Join on WhatsApp <span aria-hidden="true" className="cck-arrow">›</span><span className="sr-only"> (opens in a new tab)</span></a>
              <a href={site.links.discord} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center rounded-full border border-on-dark-faint/60 px-6 font-medium text-on-dark transition-colors hover:border-on-dark hover:bg-white/10">Join Discord<span className="sr-only"> (opens in a new tab)</span></a>
            </div>
          </div>
          <div className="relative hidden lg:block">
            <KenyaMap className="absolute -top-6 right-0 h-[300px] w-auto opacity-90 [&_text]:fill-on-dark-soft" stroke="var(--clay-light)" />
          </div>
        </div>

        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1.6fr]">
          <div>
            <Wordmark tone="light" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-on-dark-muted">An independent, volunteer-run community for people in Kenya learning and building with Claude. Nairobi, Mombasa, Kisumu.</p>
          </div>
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="border-b border-white/12 pb-3 text-[12px] font-medium uppercase text-on-dark">{c.title}</h2>
              <ul className="mt-4 space-y-2.5 text-[15px]">
                {c.links.map((l) => (
                  <li key={l.href}><Link href={l.href} className="group inline-flex items-center gap-1 text-on-dark-muted transition-colors hover:text-claude-orange">{l.label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
          <Newsletter />
        </div>

        <div className="flex flex-col gap-6 border-t border-white/12 pt-8 lg:flex-row lg:items-start lg:justify-between">
          <p className="max-w-3xl text-xs leading-relaxed text-on-dark-faint">{site.disclaimer}</p>
          <ul className="flex flex-wrap gap-2">
            {SOCIALS.map((social) => (
              <li key={social.name}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${social.label} (opens in a new tab)`}
                  className="grid size-9 place-items-center rounded-full border border-white/15 text-on-dark-muted transition-colors hover:border-claude-orange hover:text-claude-orange"
                >
                  <SocialLogo name={social.name} className="size-[18px]" />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-6 text-xs text-on-dark-faint">© 2026 Claude Community Kenya · A community, not a product. Built by the community, for the community.</p>
      </div>
    </footer>
  );
}
