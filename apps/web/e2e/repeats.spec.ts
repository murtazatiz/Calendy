import { expect, test } from "@playwright/test";
import { addReminder, dayFromToday, group, newPerson, setUpPerson, signInWithCode, tile } from "./support";

// Issue #9: Fixed and Rolling repeats, Skip, history, Missed repeats, "just this one".

test.beforeEach(async ({ page }) => {
  const person = newPerson("rep");
  await signInWithCode(page, person.email);
  await setUpPerson(page, "Ritu", person.username);
});

test("a monthly bill moves on when Done or Skipped, and keeps its history", async ({ page }) => {
  await addReminder(page, { title: "Rent", category: "Bill", date: dayFromToday(0), repeat: { every: 1, unit: "month" } });
  const rent = tile(group(page, "Later today"), "Rent");
  await expect(rent).toContainText("Bill · Every month");

  await rent.getByRole("checkbox", { name: "Done: Rent" }).click();
  await expect(tile(group(page, "Done today"), "Rent").getByRole("checkbox")).toBeChecked();
  await page.getByText("Further ahead").click();
  const next = tile(page.locator("details"), "Rent");
  await expect(next.locator("[data-tone]")).toHaveText(/^In \d+ days$/);

  // Its history says who did what; Skip moves it on again.
  await next.getByRole("button", { name: /^Rent/ }).click();
  const sheet = page.getByRole("dialog", { name: "Edit Reminder" });
  await expect(sheet.getByRole("region", { name: "History" })).toContainText("Done by you");
  await sheet.getByRole("button", { name: "Skip this time" }).click();
  await expect(page.getByText("Skipped this time: Rent")).toBeVisible();

  // Undoing today's Done puts it back.
  await tile(group(page, "Done today"), "Rent").getByRole("checkbox").click();
  await expect(tile(group(page, "Later today"), "Rent")).toBeVisible();
});

test("a daily to-do missed yesterday shows once today, and yesterday is recorded as Missed", async ({ page }) => {
  await addReminder(page, { title: "Water plants", date: dayFromToday(-1), repeat: { every: 1, unit: "day" } });
  await expect(page.getByText("Water plants", { exact: true })).toHaveCount(1);
  const water = tile(group(page, "Later today"), "Water plants");
  await expect(water.locator("[data-tone]")).toHaveText("Today");
  await water.getByRole("button", { name: /^Water plants/ }).click();
  await expect(page.getByRole("region", { name: "History" })).toContainText("Missed");
});

test("two unpaid monthly bills both stay Overdue", async ({ page }) => {
  await addReminder(page, { title: "Phone bill", category: "Bill", date: dayFromToday(-35), repeat: { every: 1, unit: "month" } });
  const needs = group(page, "Needs attention");
  await expect(tile(needs, "Phone bill")).toHaveCount(2);
  await expect(tile(needs, "Phone bill").first().locator("[data-tone]")).toHaveText("Overdue 35 days");
});

test("a Rolling service counts from when it was done", async ({ page }) => {
  await addReminder(page, {
    title: "AC service",
    category: "Servicing",
    date: dayFromToday(-3),
    repeat: { every: 6, unit: "month", fromLastDone: true },
  });
  const ac = tile(group(page, "Needs attention"), "AC service");
  await expect(ac.locator("[data-tone]")).toHaveText("Overdue 3 days");
  await ac.getByRole("checkbox").click();
  await page.getByText("Further ahead").click();
  await expect(tile(page.locator("details"), "AC service").locator("[data-tone]")).toHaveText(/^In 18\d days$/);
});

test("editing a repeat asks: just this one, or this and all future ones", async ({ page }) => {
  await addReminder(page, { title: "Gym", date: dayFromToday(0), repeat: { every: 1, unit: "week" } });

  await page.getByRole("button", { name: /^Gym/ }).click();
  const sheet = page.getByRole("dialog", { name: "Edit Reminder" });
  await sheet.getByLabel(/^Time/).fill("07:00");
  await sheet.getByRole("button", { name: "Save" }).click();
  await sheet.getByRole("button", { name: "Just this one" }).click();

  // Today's becomes a one-off at 7 am; the weekly one carries on next week.
  const oneOff = tile(page, "Gym").filter({ hasText: "Today, 7:00 am" });
  await expect(oneOff).toBeVisible();
  await expect(oneOff).not.toContainText("Every week");
  const weekly = tile(group(page, "Coming up"), "Gym");
  await expect(weekly).toContainText("Every week");
  await expect(weekly.locator("[data-tone]")).toHaveText("In 7 days");

  await weekly.getByRole("button", { name: /^Gym/ }).click();
  await sheet.getByLabel("What is it?").fill("Gym class");
  await sheet.getByRole("button", { name: "Save" }).click();
  await sheet.getByRole("button", { name: "This and all future ones" }).click();
  await expect(tile(group(page, "Coming up"), "Gym class")).toContainText("Every week");
  await expect(tile(page, "Gym").filter({ hasText: "Today, 7:00 am" })).toBeVisible();
});
