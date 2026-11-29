import { Reveal } from "../motion";
import { Section, SectionIntro } from "./section";
import { SuggestionDemo } from "./suggestion-demo";

const STEPS = [
  {
    title: "Snap or upload",
    text: "Photograph a bill, prescription, warranty card, service receipt or policy. Or paste a link.",
  },
  {
    title: "Check the Suggestion",
    text: "AI can read the details, even on a bill in Hindi. Edit the Suggestion, then tap Approve. Nothing is saved until you do.",
  },
  {
    title: "Get Alerts on time",
    text: "The right person gets the Alert. Prefer to enter things yourself? It all works by hand, too.",
  },
];

export function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      className="bg-[linear-gradient(180deg,var(--screen),color-mix(in_srgb,var(--sage)_55%,var(--screen)))] py-20 sm:py-28"
    >
      <SectionIntro
        eyebrow="How it works"
        title="Snap a bill. Keep the date."
        lede="From a loose piece of paper to a Reminder you can rely on."
      />
      <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
        {STEPS.map((step, i) => (
          <li key={step.title} className="reveal flex flex-col gap-3 border-t border-line-strong pt-5">
            <span className="text-[12px] font-bold tracking-[0.12em] text-ink">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="display text-[clamp(1.7rem,2.6vw,2.1rem)] text-ink">{step.title}</h3>
            <p className="text-[17px] leading-[1.55] text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
      <Reveal className="mt-14">
        <SuggestionDemo />
      </Reveal>
    </Section>
  );
}
