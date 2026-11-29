import { ButtonLink } from "../button";
import { icons } from "../icons";
import { Reveal } from "../motion";
import { Wordmark } from "../wordmark";
import { Faq } from "./faq";
import { Section, SectionIntro } from "./section";

export function Privacy() {
  return (
    <Section
      id="privacy"
      className="bg-[linear-gradient(135deg,var(--forest-deep),color-mix(in_srgb,var(--forest-deep)_70%,var(--accent)))] py-20 sm:py-24"
      innerClassName="grid items-center gap-10 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
    >
      <SectionIntro
        tone="onForest"
        eyebrow="Privacy"
        title="Your data, your AI."
        lede="You decide what Calendy reads, what it saves, and what you keep."
      />
      <Reveal>
        <ul className="divide-y divide-on-forest/15 rounded-[22px] border border-on-forest/20 bg-on-forest/[0.06] px-6 text-[17px] leading-[1.55] text-on-forest/90 backdrop-blur">
          <li className="py-5">
            Connect your own Claude, ChatGPT or Gemini account if you want your documents read for you. Your provider
            bills you directly for what you use.
          </li>
          <li className="py-5">Your key is stored encrypted and never shown again. Nothing the AI suggests is saved until you approve it.</li>
          <li className="py-5">Download all your data or delete your account at any time.</li>
        </ul>
      </Reveal>
    </Section>
  );
}

export function Devices() {
  const cards = [
    {
      icon: icons.globe,
      title: "In a browser",
      text: "Use Calendy in any browser, including on iPhone. Browser Alerts arrive on your computer.",
    },
    {
      icon: icons.android,
      title: "On Android",
      text: "Coming soon on Google Play. The Android app will deliver Alerts even without internet.",
    },
  ];
  return (
    <Section className="py-20 sm:py-24">
      <SectionIntro eyebrow="Where it works" title="At home on your devices." />
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {cards.map((card) => (
          <Reveal key={card.title} className="flex gap-4 rounded-[20px] border border-line bg-surface p-5 transition-shadow hover:shadow-[0_18px_40px_-28px_rgb(23_54_42/0.5)]">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sage text-ink">
              <card.icon width={22} height={22} />
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="text-[19px] font-bold text-ink">{card.title}</h3>
              <p className="text-[17px] leading-[1.55] text-muted">{card.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
      <p className="mt-6 text-[16px] text-muted">An iPhone app is planned for later.</p>
    </Section>
  );
}

export function FaqSection() {
  return (
    <Section id="faq" className="border-t border-line py-20 sm:py-24" innerClassName="grid gap-10 md:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)]">
      <SectionIntro eyebrow="FAQ" title="Good to know." lede="A few answers before you sign in." />
      <Faq />
    </Section>
  );
}

export function Closing() {
  return (
    <Section className="pb-16">
      <Reveal className="flex flex-col items-center gap-4 rounded-[30px] border border-white/60 bg-[linear-gradient(120deg,var(--sage),var(--sage-deep))] px-6 py-16 text-center">
        <p className="eyebrow">A small start</p>
        <h2 className="display text-[clamp(2.2rem,5vw,3.6rem)] text-ink">Calendy is invite‑only for now.</h2>
        <p className="text-[18px] text-muted">Got an invite link? Open it to join. Already in? Sign in.</p>
        <ButtonLink href="/sign-in" label="Sign in" size="lg" className="mt-2" />
      </Reveal>
    </Section>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-surface pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] sm:px-8">
      <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-4 border-t border-line py-8">
        <Wordmark />
        <nav aria-label="Footer" className="flex gap-6 text-[15px] font-semibold text-ink">
          <a href="#privacy" className="hover:text-accent">
            Privacy
          </a>
          <a href="#faq" className="hover:text-accent">
            FAQ
          </a>
        </nav>
        <p className="text-[15px] text-muted">© 2026 Calendy</p>
      </div>
    </footer>
  );
}
