import Image from "next/image";
import { Reveal } from "../motion";
import { SageFrame, Tile } from "./demo-ui";
import { Section, SectionIntro } from "./section";

export function OldWay() {
  return (
    <Section className="border-t border-line py-20 sm:py-24">
      <SectionIntro
        eyebrow="The old way"
        title="Too many places to look."
        lede="The dates are in your head, the Reminder is buried in WhatsApp, and the AC bill is somewhere in that drawer."
      />
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <Reveal className="flex flex-col gap-3">
          <p className="eyebrow">Before Calendy</p>
          <div className="group relative aspect-[3/2] overflow-hidden rounded-[24px] shadow-[0_24px_50px_-32px_rgb(23_54_42/0.6)]">
            <Image
              src="/images/bills-drawer.webp"
              alt="An open drawer stuffed with crumpled bills and warranty cards"
              fill
              sizes="(min-width: 768px) 540px, 100vw"
              className="object-cover transition-transform duration-[1.2s] ease-out-soft group-hover:scale-[1.03]"
            />
            <div className="absolute top-[9%] left-[4%] w-[30%] min-w-28 -rotate-6 bg-[#EDEDB4] p-3 shadow-[0_10px_20px_-8px_rgb(0_0_0/0.35)] transition-transform duration-500 ease-out-soft group-hover:-rotate-3">
              <p className="font-display text-[clamp(1.05rem,2.4vw,1.6rem)] leading-tight text-[#2B3326] italic">
                Dad’s BP tablet
                <br />8 am
              </p>
            </div>
            <div className="absolute right-[3%] bottom-[5%] w-[42%] min-w-40 rounded-xl bg-[#E7F4DE] px-3 py-2 text-[#1A2B23] shadow-[0_10px_24px_-10px_rgb(0_0_0/0.4)] transition-transform duration-500 ease-out-soft group-hover:-translate-y-1">
              <p className="text-[10px] font-bold text-[#20503D]">WhatsApp · Family</p>
              <p className="text-[13px] leading-snug font-semibold">Please pay the electricity bill by Friday.</p>
              <p className="mt-1 text-right text-[10px] text-[#43584C]">Mon, 9:14 pm ✓✓</p>
            </div>
          </div>
        </Reveal>

        <Reveal className="flex flex-col gap-3">
          <p className="eyebrow">With Calendy</p>
          <SageFrame className="flex aspect-[3/2] flex-col justify-center px-[5%] py-6">
            <div className="flex items-baseline justify-between">
              <p className="text-[24px] font-bold tracking-tight text-ink">Today</p>
              <p className="text-[11px] font-medium text-muted">Monday, 7 Dec 2026</p>
            </div>
            <div className="mt-3 flex flex-col gap-1.5 rounded-2xl bg-surface/80 p-2 shadow-sm">
              <Tile by="rose" title="Electricity bill · ₹2,340" meta="Parents · Bill" tone="red" status="Overdue 3 days" />
              <Tile by="teal" title="BP tablet · 8:00 pm" meta="You → Dad · Parents · Medicine" tone="blue" status="Due today" />
              <Tile by="teal" title="AC service, bedroom · Sat 12 Dec" meta="Home · Servicing" tone="neutral" status="In 5 days" />
            </div>
          </SageFrame>
        </Reveal>
      </div>
    </Section>
  );
}
