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

// Issue #15: the Morning summary, quiet hours, and their settings.

test("the Morning summary lists my day at 8 am; quiet hours hold Alerts until morning", async ({ page }) => {
  const sam = newPerson("sam");
  await signInWithCode(page, sam.email);
  await setUpPerson(page, "Sam", sam.username);
  const todayTitle = `Pick up keys ${sam.username}`;
  await addReminder(page, { title: todayTitle, date: dayFromToday(0) });
  const id = await reminderIdOf(todayTitle);

  // 8 am in India is 2:30 UTC.
  const summary = await runAlerts(`${dayFromToday(0)}T02:30:30Z`, id);
  expect(summary).toEqual([expect.objectContaining({ username: sam.username, title: "Good morning", body: `1 for today: ${todayTitle}` })]);
  expect(await runAlerts(`${dayFromToday(0)}T02:31:00Z`, id)).toEqual([]);

  // A bill due in 3 days at 11 pm: its "3 days before" Alert falls at 11 pm tonight, in quiet
  // hours, so it waits until 7 am tomorrow.
  const billTitle = `Card bill ${sam.username}`;
  await addReminder(page, { title: billTitle, category: "Bill", date: dayFromToday(3), time: "23:00" });
  const bill = await reminderIdOf(billTitle);
  expect((await runAlerts(`${dayFromToday(0)}T17:30:30Z`, bill)).filter((a) => a.title === billTitle)).toEqual([]);
  expect((await runAlerts(`${dayFromToday(1)}T01:30:30Z`, bill)).filter((a) => a.title === billTitle)).toEqual([
    expect.objectContaining({ body: "Due in 3 days, 11:00 pm" }),
  ]);
});

test("summary and quiet-hour settings are saved", async ({ page }) => {
  const pat = newPerson("pat");
  await signInWithCode(page, pat.email);
  await setUpPerson(page, "Pat", pat.username);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Summary time").fill("07:15");
  await page.getByLabel("Hold Alerts overnight").uncheck();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Summary time")).toHaveValue("07:15");
  await expect(page.getByLabel("Hold Alerts overnight")).not.toBeChecked();
  await expect(page.getByLabel("Quiet from")).toBeDisabled();
});
