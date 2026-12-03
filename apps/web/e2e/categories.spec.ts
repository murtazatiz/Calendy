import { expect, type Page, test } from "@playwright/test";
import { addReminder, completeWelcome, dayFromToday, newPerson, reminderIdOf, runAlerts, setUpPerson, signInWithCode, tile } from "./support";

// Issue #26: a Household's own Categories, and changing one Reminder's rules.

/** Alerts sent at 9 am India time (3:30 UTC) on a day, for one Reminder, as "who: what". */
async function alertsAt9(day: number, reminderId: string) {
  return (await runAlerts(`${dayFromToday(day)}T03:30:30Z`, reminderId)).map((a) => `${a.username}: ${a.body}`);
}

async function chip(sheet: ReturnType<Page["getByRole"]>, name: string, on: boolean) {
  const box = sheet.getByRole("checkbox", { name, exact: true });
  if ((await box.isChecked()) !== on) await sheet.locator("label", { has: sheet.page().getByRole("checkbox", { name, exact: true }) }).click();
  await expect(box).toBeChecked({ checked: on });
}

test("a Household's own Category: every Member sees it, its Reminders follow it, and removing it asks where they go", async ({ browser }) => {
  test.setTimeout(150_000);
  const asha = newPerson("asha");
  const ravi = newPerson("ravi");
  const page = await (await browser.newContext()).newPage();
  const raviPage = await (await browser.newContext()).newPage();
  await signInWithCode(raviPage, ravi.email);
  await completeWelcome(raviPage, "Ravi", ravi.username, "Plum");
  await signInWithCode(page, asha.email);
  await setUpPerson(page, "Asha", asha.username);
  await page.goto("/household");
  await page.getByLabel("Add someone already on Calendy").fill(ravi.username);
  await page.getByRole("button", { name: "Ask to join" }).click();
  await expect(page.getByRole("status")).toContainText("Asked");
  await raviPage.reload();
  await raviPage.getByRole("button", { name: "Join Home" }).click();
  await expect(raviPage).toHaveURL(/\/today$/);

  // Asha adds "School": an Alert 7 days before, Overdue when not done, Important.
  await page.reload();
  const categories = page.getByRole("region", { name: "Categories in Home" });
  await categories.getByRole("button", { name: "Add a Category" }).click();
  const sheet = page.getByRole("dialog", { name: "New Category" });
  await sheet.getByLabel("Name").fill("School");
  await chip(sheet, "On the day", false);
  await chip(sheet, "7 days before", true);
  await sheet.getByRole("radio", { name: /^Stays Overdue/ }).check();
  await sheet.getByRole("checkbox", { name: /^Important/ }).check();
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(categories.getByRole("status")).toHaveText("Added the School Category");
  await expect(categories.getByRole("listitem")).toHaveText([/School7 days before · Stays Overdue · Important/]);

  // Ravi, in the same Household, sees it and can use it.
  await raviPage.goto("/household");
  await expect(raviPage.getByRole("region", { name: "Categories in Home" })).toContainText("School");

  // Its Reminders follow it: Overdue (not carried over), red, called "School", and an Alert 7 days before only.
  const fees = `School fees ${asha.username}`;
  const costume = `Annual day costume ${asha.username}`;
  await page.goto("/today");
  await addReminder(page, { title: fees, category: "School", date: dayFromToday(-3) });
  await addReminder(page, { title: costume, category: "School", date: dayFromToday(10) });
  await expect(tile(page, fees).filter({ visible: true })).toContainText("School");
  await expect(tile(page, fees).filter({ visible: true }).getByText("Overdue 3 days")).toHaveAttribute("data-tone", "red");
  const costumeId = await reminderIdOf(costume);
  expect(await alertsAt9(3, costumeId)).toEqual([`${asha.username}: Due in 7 days`]);
  expect(await alertsAt9(10, costumeId)).toEqual([]);

  await raviPage.goto("/today");
  await addReminder(raviPage, { title: `Ravi's PTM notes ${ravi.username}`, category: "School", date: dayFromToday(4), isPrivate: true });

  // Removing it asks where its Reminders go: all 3, Ravi's Private one included.
  await page.goto("/household");
  await categories.getByRole("button", { name: "Remove School" }).click();
  const remove = page.getByRole("dialog", { name: "Remove School?" });
  await expect(remove.getByLabel(/3 Reminders use it\. Move them to:/)).toBeVisible();
  await remove.getByLabel(/Move them to:/).selectOption({ label: "Chore" });
  await remove.getByRole("button", { name: "Move and remove" }).click();
  await expect(categories.getByRole("status")).toHaveText("Removed School; its Reminders are now in Chore");
  await expect(categories.getByRole("listitem")).toHaveCount(0);
  await page.goto("/today");
  await expect(tile(page, fees).filter({ visible: true })).toContainText("Chore");
  await raviPage.goto("/today");
  await expect(tile(raviPage, `Ravi's PTM notes ${ravi.username}`).filter({ visible: true })).toContainText("Chore");

  await page.context().close();
  await raviPage.context().close();
});

test("changing one Reminder's Alerts and rule changes only that Reminder", async ({ page }) => {
  test.setTimeout(120_000);
  const meera = newPerson("meera");
  await signInWithCode(page, meera.email);
  await setUpPerson(page, "Meera", meera.username);
  const rent = `Rent ${meera.username}`;
  const gas = `Gas ${meera.username}`;
  await addReminder(page, { title: rent, category: "Bill", date: dayFromToday(5) });
  await addReminder(page, { title: gas, category: "Bill", date: dayFromToday(5) });

  // Rent: just one Alert, a day before.
  await tile(page, rent).filter({ visible: true }).getByRole("button", { name: new RegExp(rent) }).click();
  const sheet = page.getByRole("dialog", { name: "Edit Reminder" });
  const rules = sheet.locator("details", { hasText: "Alerts and if it isn’t done" });
  await expect(rules).toContainText("3 days before and on the day · Stays Overdue · as for Bill");
  await rules.locator("summary").click();
  await chip(sheet, "3 days before", false);
  await chip(sheet, "On the day", false);
  await chip(sheet, "1 day before", true);
  await sheet.getByRole("radio", { name: /^Passes/ }).check();
  await expect(rules).toContainText("1 day before · Passes · changed for this Reminder");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();

  // Only Rent changed: Gas keeps the Bill's Alerts.
  const rentId = await reminderIdOf(rent);
  const gasId = await reminderIdOf(gas);
  expect(await alertsAt9(2, rentId)).toEqual([]);
  expect(await alertsAt9(4, rentId)).toEqual([`${meera.username}: Due tomorrow`]);
  expect(await alertsAt9(2, gasId)).toEqual([`${meera.username}: Due in 3 days`]);

  // Opened again, it says so, and can go back to the Bill's.
  await tile(page, rent).filter({ visible: true }).getByRole("button", { name: new RegExp(rent) }).click();
  await expect(rules).toContainText("1 day before · Passes · changed for this Reminder");
  await sheet.getByRole("button", { name: "Use Bill’s Alerts and rule again" }).click();
  await expect(rules).toContainText("3 days before and on the day · Stays Overdue · as for Bill");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
  expect(await alertsAt9(2, rentId)).toEqual([`${meera.username}: Due in 3 days`]);

  // A medicine has no such choice: its safety rules stay (D-031).
  await page.getByRole("button", { name: "Add Reminder" }).click();
  const add = page.getByRole("dialog", { name: "New Reminder" });
  await add.locator("label", { has: page.getByRole("radio", { name: "Medicine", exact: true }) }).click();
  await expect(add.getByText("Alerts and if it isn’t done")).toHaveCount(0);
});
