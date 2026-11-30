import { expect, test } from "@playwright/test";
import {
  addReminder,
  completeWelcome,
  dayFromToday,
  emailSubjectsTo,
  newPerson,
  reminderIdOf,
  runAlerts,
  setUpPerson,
  signInWithCode,
  tile,
} from "./support";

// Issue #13: Alerts on computers.

test("Alerts reach the Assignee and the creator only, at the right minute, exactly once", async ({ browser }) => {
  test.setTimeout(120_000);
  const [asha, ravi, meera] = [newPerson("asha"), newPerson("ravi"), newPerson("meera")];
  const pages = await Promise.all([1, 2, 3].map(async () => (await browser.newContext()).newPage()));
  const [ashaPage, raviPage, meeraPage] = pages;

  await signInWithCode(raviPage, ravi.email);
  await completeWelcome(raviPage, "Ravi", ravi.username, "Plum");
  await signInWithCode(meeraPage, meera.email);
  await completeWelcome(meeraPage, "Meera", meera.username, "Rose");
  await signInWithCode(ashaPage, asha.email);
  await setUpPerson(ashaPage, "Asha", asha.username);
  await ashaPage.goto("/household");
  for (const who of [ravi, meera]) {
    await ashaPage.getByLabel("Add someone already on Calendy").fill(who.username);
    await ashaPage.getByRole("button", { name: "Ask to join" }).click();
    await expect(ashaPage.getByRole("status")).toContainText(`Asked ${who.username}`);
  }
  for (const p of [raviPage, meeraPage]) {
    await p.reload();
    await p.getByRole("button", { name: "Join Home" }).click();
    await expect(p).toHaveURL(/\/today$/);
  }

  const title = `Water bill ${asha.username}`;
  await ashaPage.goto("/today");
  await addReminder(ashaPage, { title, category: "Bill", date: dayFromToday(5), forWhom: "Ravi" });
  const id = await reminderIdOf(title);
  const who = (sent: { username: string; body: string }[]) => sent.map((s) => `${s.username}: ${s.body}`).sort();

  // Bills: 3 days before at 9 am India time (3:30 UTC), on the day, then a follow-up.
  expect(await runAlerts(`${dayFromToday(2)}T03:29:00Z`, id)).toEqual([]);
  expect(who(await runAlerts(`${dayFromToday(2)}T03:30:30Z`, id))).toEqual([`${asha.username}: Due in 3 days`, `${ravi.username}: Due in 3 days`]);
  expect(await runAlerts(`${dayFromToday(2)}T03:31:30Z`, id)).toEqual([]);
  expect(who(await runAlerts(`${dayFromToday(5)}T03:30:30Z`, id))).toEqual([`${asha.username}: Due today`, `${ravi.username}: Due today`]);
  expect(who(await runAlerts(`${dayFromToday(6)}T03:31:00Z`, id))).toEqual([
    `${asha.username}: Overdue since yesterday. Mark it Done once it’s sorted.`,
    `${ravi.username}: Overdue since yesterday. Mark it Done once it’s sorted.`,
  ]);

  // Never by email: everyone only ever got sign-in emails.
  for (const person of [asha, ravi, meera]) {
    for (const subject of await emailSubjectsTo(person.email)) expect(subject).toMatch(/sign-in/i);
  }
  for (const p of pages) await p.context().close();
});

test("Snooze brings an Alert back later without moving the Reminder", async ({ page }) => {
  const kim = newPerson("kim");
  await signInWithCode(page, kim.email);
  await setUpPerson(page, "Kim", kim.username);
  const title = `Call the plumber ${kim.username}`;
  await addReminder(page, { title, date: dayFromToday(0) });
  await page.getByRole("button", { name: new RegExp(`^${title}`) }).click();
  await page.getByRole("group", { name: "Snooze its Alert" }).getByRole("button", { name: "1 hour" }).click();
  await expect(page.getByText(/^Snoozed until .*: Call the plumber/)).toBeVisible();
  await expect(tile(page, title).locator("[data-tone]")).toHaveText("Today");

  const id = await reminderIdOf(title);
  const later = new Date(Date.now() + 61 * 60_000).toISOString();
  expect(await runAlerts(later, id)).toEqual([expect.objectContaining({ username: kim.username, body: "Snoozed earlier. Still to do." })]);
  expect(await runAlerts(later, id)).toEqual([]);
});

test("notification permission is asked for only after a tap", async ({ page }) => {
  // Test browsers always say notifications are blocked, so stand in for the browser's question
  // and count how often Calendy asks it.
  await page.addInitScript(() => {
    const w = window as unknown as { asked: number };
    w.asked = 0;
    Object.defineProperty(Notification, "permission", { get: () => (w.asked ? "denied" : "default") });
    Notification.requestPermission = async () => {
      w.asked++;
      return "denied";
    };
  });
  const lou = newPerson("lou");
  await signInWithCode(page, lou.email);
  await setUpPerson(page, "Lou", lou.username);
  const card = page.getByRole("complementary", { name: "Alerts on this computer" });
  await expect(card).toContainText("Get Alerts on this computer.");
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
  await card.getByRole("button", { name: "Turn on Alerts" }).click();
  await expect(card.getByRole("alert")).toContainText("blocking Calendy’s notifications");
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(1);
});
