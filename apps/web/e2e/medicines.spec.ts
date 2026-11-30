import { expect, test } from "@playwright/test";
import {
  addReminder,
  completeWelcome,
  dayFromToday,
  dayName,
  group,
  newPerson,
  reminderIdOf,
  runAlerts,
  setUpPerson,
  signInWithCode,
  tile,
} from "./support";

// Issues #16 and #17: medicines, their doses, Stock and Course.

test("a medicine twice a day: each dose ticks off on its own, Stock counts down, one marker a day", async ({ page }) => {
  const ida = newPerson("ida");
  await signInWithCode(page, ida.email);
  await setUpPerson(page, "Ida", ida.username);
  const title = `Amlodipine ${ida.username}`;
  // Starting tomorrow, so the test doesn't depend on the time of day it runs.
  await addReminder(page, {
    title,
    category: "Medicine",
    date: dayFromToday(1),
    medicine: { dose: "1 tablet", times: ["08:00", "20:00"], stock: 30, courseDays: 10 },
  });

  const doses = tile(page, title);
  await expect(doses).toHaveCount(2);
  await expect(doses.first()).toContainText("Medicine · 1 tablet · 30 left");

  await doses.filter({ hasText: "Tomorrow" }).last().getByRole("checkbox").click();
  await expect(tile(group(page, "Done today"), title)).toHaveCount(1);
  await page.reload();
  await expect(tile(page, title).filter({ hasNotText: "Done" }).first()).toContainText("29 left");

  // The List leaves medicines out; the Calendar shows one marker for the day's doses.
  await page.getByRole("link", { name: "List" }).click();
  await expect(page.getByRole("heading", { name: "List" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: title })).toHaveCount(0);
  await page.getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "Week" }).click();
  if ((await page.getByRole("button", { name: new RegExp(`^${dayName(1)}:`) }).count()) === 0) {
    await page.getByRole("button", { name: "Next week" }).click();
  }
  await expect(page.getByRole("button", { name: new RegExp(`^${dayName(1)}:.*2 medicine doses`) })).toBeVisible();
});

test("a Missed dose alerts whoever set it up as well as whoever takes it, exactly once", async ({ browser }) => {
  test.setTimeout(90_000);
  const asha = newPerson("asha");
  const dad = newPerson("dad");
  const ashaPage = await (await browser.newContext()).newPage();
  const dadPage = await (await browser.newContext()).newPage();
  await signInWithCode(dadPage, dad.email);
  await completeWelcome(dadPage, "Dad", dad.username, "Cocoa");
  await signInWithCode(ashaPage, asha.email);
  await setUpPerson(ashaPage, "Asha", asha.username);
  await ashaPage.goto("/household");
  await ashaPage.getByLabel("Add someone already on Calendy").fill(dad.username);
  await ashaPage.getByRole("button", { name: "Ask to join" }).click();
  await expect(ashaPage.getByRole("status")).toContainText("Asked");
  await dadPage.reload();
  await dadPage.getByRole("button", { name: "Join Home" }).click();
  await expect(dadPage).toHaveURL(/\/today$/);

  const title = `BP tablet ${asha.username}`;
  await ashaPage.goto("/today");
  await addReminder(ashaPage, { title, category: "Medicine", date: dayFromToday(1), forWhom: "Dad", medicine: { times: ["09:00"] } });
  const id = await reminderIdOf(title);
  const who = (sent: { username: string; body: string }[]) => sent.map((s) => `${s.username}: ${s.body}`).sort();

  // 9 am in India is 3:30 UTC.
  expect(who(await runAlerts(`${dayFromToday(1)}T03:30:30Z`, id))).toEqual([`${dad.username}: Time to take it (9:00 am)`]);
  expect(who(await runAlerts(`${dayFromToday(1)}T04:00:30Z`, id))).toEqual([`${dad.username}: Not marked Done yet: the 9:00 am dose`]);
  expect(who(await runAlerts(`${dayFromToday(1)}T05:30:30Z`, id))).toEqual([
    `${asha.username}: Missed: the 9:00 am dose wasn’t marked Done`,
    `${dad.username}: Missed: the 9:00 am dose wasn’t marked Done`,
  ]);
  expect(await runAlerts(`${dayFromToday(1)}T05:31:00Z`, id)).toEqual([]);

  await ashaPage.context().close();
  await dadPage.context().close();
});
