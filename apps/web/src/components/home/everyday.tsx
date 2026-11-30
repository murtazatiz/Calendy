import type { ReactNode } from "react";
import { icons } from "../icons";
import { Reveal } from "../motion";
import { CardTitle, Tile } from "./demo-ui";
import { AlertSettingsCard, HouseholdCard, MyStuffCard } from "./everyday-cards";
import { Section, SectionIntro } from "./section";

function FeatureCard({
  number,
  label,
  title,
  text,
  wide = false,
  children,
}: {
  number: string;
  label: string;
  title: string;
  text: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <Reveal
      className={`flex flex-col gap-5 rounded-[26px] border border-white/60 p-5 sm:p-7 ${
        wide
          ? "bg-[linear-gradient(140deg,color-mix(in_srgb,var(--sage)_85%,var(--surface)),var(--sage-deep))] md:col-span-2 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] md:items-center md:gap-10"
          : "bg-[linear-gradient(150deg,var(--surface),color-mix(in_srgb,var(--sage)_70%,var(--surface)))]"
      }`}
    >
      <div className="flex flex-col gap-3">
        <p className="eyebrow">
          {number} / {label}
        </p>
        <h3 className="display text-[clamp(1.9rem,3vw,2.4rem)] text-ink">{title}</h3>
        <div className="flex flex-col gap-3 text-[17px] leading-[1.55] text-muted">{text}</div>
      </div>
      <div className="min-w-0">{children}</div>
    </Reveal>
  );
}

function MiniList({ title, icon, note, children }: { title: string; icon: ReactNode; note: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/60 bg-surface/90 p-4 shadow-[0_16px_40px_-28px_rgb(23_54_42/0.6)]">
      <CardTitle icon={icon}>{title}</CardTitle>
      <div className="mt-3 flex flex-col gap-1.5">{children}</div>
      <p className="mt-2.5 text-[12px] text-muted">{note}</p>
    </div>
  );
}

export function Everyday() {
  return (
    <Section id="families" className="py-20 sm:py-28">
      <SectionIntro
        eyebrow="The everyday things"
        title="Life doesn’t fit in a calendar."
        lede="A missed tablet isn’t the same as an unpaid bill. Calendy treats each Reminder like the thing it is."
      />
      <div className="mt-12 grid gap-5 md:grid-cols-2">
        <FeatureCard
          number="01"
          label="Medicines"
          title="Medicines, handled carefully."
          text="Doses never carry over. If a dose isn’t marked Done within two hours, whoever set it up gets an Alert and can call to check."
        >
          <MiniList title="Medicines" icon={<icons.pill width={16} height={16} />} note="Missed dose Alert sent to you.">
            <Tile by="teal" title="BP tablet · 8:00 am" meta="You → Dad · Parents · Medicine" tone="red" status="Missed" />
            <Tile by="teal" title="BP tablet · 8:00 pm" meta="You → Dad · Parents · Medicine" tone="blue" status="Due today" />
          </MiniList>
        </FeatureCard>

        <FeatureCard
          number="02"
          label="Late Reminders"
          title="Late things are obvious."
          text="To-dos carry over to the next day. Bills stay overdue on their original date until paid. Appointments pass quietly."
        >
          <MiniList title="Needs attention" icon={<icons.clock width={16} height={16} />} note="Past appointments don’t carry over.">
            <Tile by="rose" title="Electricity bill · ₹2,340" meta="Parents · Bill" tone="red" status="Overdue 3 days" />
            <Tile by="violet" title="Water the plants" meta="Home · Chore" tone="amber" status="Carried over 2 days" />
          </MiniList>
        </FeatureCard>

        <FeatureCard
          number="03"
          label="Families"
          title="Two homes, two Households."
          wide
          text={
            <>
              <p>
                Keep track of your place in Bengaluru and your parents’ home in another city. Every Reminder is for one
                person. Only they and whoever set it up get the Alerts.
              </p>
              <p>Make anything Private. It’s just between you and the person it’s for.</p>
            </>
          }
        >
          <HouseholdCard />
        </FeatureCard>

        <FeatureCard
          number="04"
          label="My Stuff"
          title="Find the bill before the repair."
          text="Keep bills and warranty cards with the AC, car, passports, policies and subscriptions. Search even finds words printed on a bill."
        >
          <MyStuffCard />
        </FeatureCard>

        <FeatureCard
          number="05"
          label="Alerts"
          title="Alerts that actually arrive."
          text="Android Alerts arrive on the exact minute, even offline. On a computer, they come through your browser. Never by email."
        >
          <AlertSettingsCard />
        </FeatureCard>
      </div>
    </Section>
  );
}
