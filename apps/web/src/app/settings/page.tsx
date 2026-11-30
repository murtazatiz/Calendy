import { PERSON_COLOURS } from "@calendy/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/button";
import { PersonBadge } from "@/components/person-badge";
import { ViewSkeleton } from "@/components/view-skeleton";
import { AiKeySetting } from "@/features/ai/ai-key-setting";
import { getAiKeyStatus } from "@/features/ai/queries";
import { AlertsSetting } from "@/features/alerts/alerts-prompt";
import { getMyHouseholds } from "@/features/households/queries";
import { type AlertTimes, AlertTimesSetting } from "@/features/settings/alert-times";
import { WeekStartSetting } from "@/features/settings/week-start";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<ViewSkeleton />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  const { profile } = person;
  const colour = PERSON_COLOURS.find((c) => c.id === profile.colour);
  const [aiStatus, households] = await Promise.all([getAiKeyStatus(), getMyHouseholds(person.id)]);

  return (
    <AppShell profile={profile} isAdmin={person.isAdmin} current="/settings">
      <h1 className="display text-[2.6rem] text-ink">Settings</h1>

      <section aria-labelledby="you" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 id="you" className="font-display text-2xl font-semibold">
          You
        </h2>
        <div className="mt-4 flex items-center gap-3">
          <PersonBadge name={profile.name} colour={profile.colour} size={44} />
          <div className="leading-tight">
            <p className="font-semibold">{profile.name}</p>
            <p className="text-sm text-muted">
              @{profile.username} · {colour?.label ?? profile.colour} · {person.email}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="calendar-settings" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 id="calendar-settings" className="mb-4 font-display text-2xl font-semibold">
          Calendar
        </h2>
        <WeekStartSetting weekStart={profile.weekStart} />
      </section>

      <section aria-labelledby="alerts-settings" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 id="alerts-settings" className="mb-3 font-display text-2xl font-semibold">
          Alerts on this computer
        </h2>
        <AlertsSetting />
      </section>

      <section aria-labelledby="alert-times" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 id="alert-times" className="mb-4 font-display text-2xl font-semibold">
          When Alerts arrive
        </h2>
        <AlertTimesSetting initial={await alertTimes(person.id)} />
      </section>

      <section aria-labelledby="ai-settings" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 id="ai-settings" className="mb-1 font-display text-2xl font-semibold">
          AI
        </h2>
        <p className="mb-4 text-muted">
          Optional. With your own AI key, Calendy can read bills, warranty cards and prescriptions and suggest
          Reminders for you to check. Everything works by hand without one.
        </p>
        <AiKeySetting status={aiStatus} households={households.map((h) => ({ id: h.id, name: h.name }))} personId={person.id} />
      </section>

      <form action="/auth/sign-out" method="post">
        <Button type="submit" variant="quiet" label="Sign out of Calendy" />
      </form>
    </AppShell>
  );
}

async function alertTimes(personId: string): Promise<AlertTimes> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("summary_on, summary_time, quiet_on, quiet_start, quiet_end")
    .eq("id", personId)
    .single();
  return {
    summaryOn: data?.summary_on ?? true,
    summaryTime: data?.summary_time?.slice(0, 5) ?? "08:00",
    quietOn: data?.quiet_on ?? true,
    quietStart: data?.quiet_start?.slice(0, 5) ?? "22:00",
    quietEnd: data?.quiet_end?.slice(0, 5) ?? "07:00",
  };
}
