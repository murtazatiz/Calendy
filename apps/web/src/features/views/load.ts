import "server-only";
import { redirect } from "next/navigation";
import { getMyHouseholds } from "@/features/households/queries";
import { getToday } from "@/features/reminders/queries";
import { getCurrentPerson, type Person, type Profile } from "@/lib/person";
import type { ViewData } from "./view-kit";

/** Everything Today, Calendar and List need, for a signed-in person with a Household. */
export async function loadViewData(): Promise<{ person: Person & { profile: Profile }; data: ViewData }> {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  const [households, { reminders, history }] = await Promise.all([getMyHouseholds(person.id), getToday()]);
  if (households.length === 0) redirect("/start");
  return {
    person: { ...person, profile: person.profile },
    data: {
      personId: person.id,
      firstName: person.profile.name.split(" ")[0],
      households,
      reminders,
      history,
      weekStart: person.profile.weekStart,
    },
  };
}
