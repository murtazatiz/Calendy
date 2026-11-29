import { ButtonLink } from "../button";
import { Appear, FadeWords, Marquee, RisingText, Swoosh } from "../motion";
import { TodayDemo } from "./today-demo";

const EVERYDAY_THINGS = [
  ["teal", "BP tablet · 8 am"],
  ["rose", "Electricity bill"],
  ["violet", "AC service"],
  ["teal", "Car insurance"],
  ["olive", "PUC certificate"],
  ["rose", "Passport renewal"],
  ["lagoon", "Gas cylinder"],
  ["violet", "Water purifier filter"],
  ["cocoa", "Property tax"],
  ["teal", "Dentist · 5:30 pm"],
  ["plum", "Warranty card"],
  ["leaf", "Water the plants"],
] as const;

export function Hero() {
  return (
    <section className="mx-auto grid w-full max-w-[1120px] items-center gap-12 pt-14 pb-20 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10 lg:pt-20 lg:pb-28">
      <div className="flex min-w-0 flex-col gap-7">
        <Appear kind="fade" delayMs={50} className="flex items-center gap-3">
          <span aria-hidden="true" className="h-px w-6 bg-accent" />
          <span className="eyebrow">The shared home notebook</span>
        </Appear>

        <h1 className="display text-[clamp(3rem,7vw,5.4rem)] text-ink">
          <RisingText text="A little less to" startMs={120} />
          <br />
          <span className="relative inline-block italic">
            <RisingText text="remember." startMs={560} stepMs={34} className="pr-[0.06em] text-accent" />
            <Swoosh delayMs={1150} className="absolute -bottom-[0.06em] left-0 h-[0.16em] w-[96%] text-accent" />
          </span>
        </h1>

        <p className="max-w-[28rem] text-[19px] leading-[1.55] text-muted">
          <FadeWords text="One calm place for your family’s medicines, bills, chores and important papers." startMs={950} />
        </p>

        <Appear kind="fade" delayMs={1350} className="flex flex-wrap items-center gap-4">
          <ButtonLink href="/sign-in" label="Sign in" size="lg" />
          <span className="text-[15px] text-muted">Invite-only for now.</span>
        </Appear>

        <Appear kind="fade" delayMs={1600} className="mt-2 max-w-[30rem]">
          <p className="sr-only">Calendy keeps track of things like these:</p>
          <Marquee
            items={EVERYDAY_THINGS.map(([colour, label]) => (
              <span key={label} className="flex items-center gap-2 text-[13px] font-semibold text-muted">
                <span aria-hidden="true" className="h-3.5 w-[3px] rounded-full" style={{ background: `var(--person-${colour})` }} />
                {label}
              </span>
            ))}
          />
        </Appear>
      </div>

      <div className="min-w-0">
        <TodayDemo />
      </div>
    </section>
  );
}
