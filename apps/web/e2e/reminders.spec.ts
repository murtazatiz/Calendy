import { expect, test } from "@playwright/test";
import {
  addReminder,
  completeWelcome,
  dayFromToday,
  group,
  newPerson,
  pickCategory,
  setUpPerson,
  signInWithCode,
  tile,
} from "./support";

// Issues #6 and #7: add Reminders, see them in Today's groups, mark them Done; late things.

test("add a Reminder, see it in Today, mark it Done, change it and delete it", async ({ page }) => {
  const asha = newPerson("asha");
  await signInWithCode(page, asha.email);
  await setUpPerson(page, "Asha", asha.username);
  await expect(page.getByText("Nothing for today yet, Asha.")).toBeVisible();

  // Bill defaults to Important (D-047); the "Today" shortcut fills in the date.
  await page.getByRole("button", { name: "Add Reminder" }).click();
  const sheet = page.getByRole("dialog", { name: "New Reminder" });
  await sheet.getByLabel("What is it?").fill("Pay electricity bill");
  await pickCategory(page, "Bill");
  await expect(sheet.getByRole("switch", { name: "Important" })).toHaveAttribute("aria-checked", "true");
  await sheet.getByRole("button", { name: "Today" }).click();
  await expect(sheet.getByLabel("Date", { exact: true })).toHaveValue(dayFromToday(0));
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Added in Later today: Pay electricity bill")).toBeVisible();

  const later = group(page, "Later today");
  const bill = tile(later, "Pay electricity bill");
  await expect(bill).toContainText("Bill");
  await expect(bill.locator("[data-tone]")).toHaveText("Today");
  await expect(bill.locator("[data-tone]")).toHaveAttribute("data-tone", "blue");

  // Done, kept after a reload, and undone.
  await bill.getByRole("checkbox", { name: "Done: Pay electricity bill" }).click();
  const doneToday = group(page, "Done today");
  await expect(tile(doneToday, "Pay electricity bill").getByRole("checkbox")).toBeChecked();
  await page.reload();
  await expect(tile(group(page, "Done today"), "Pay electricity bill").locator("[data-tone]")).toHaveText("Done");
  await tile(page, "Pay electricity bill").getByRole("checkbox").click();
  await expect(tile(group(page, "Later today"), "Pay electricity bill")).toBeVisible();

  // Change it.
  await page.getByRole("button", { name: /^Pay electricity bill/ }).click();
  const edit = page.getByRole("dialog", { name: "Edit Reminder" });
  await edit.getByLabel("What is it?").fill("Pay BESCOM bill");
  await edit.getByLabel(/^Time/).fill("21:30");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(tile(page, "Pay BESCOM bill").locator("[data-tone]")).toHaveText("Today, 9:30 pm");

  // Delete it, after a second tap to confirm.
  await page.getByRole("button", { name: /^Pay BESCOM bill/ }).click();
  await edit.getByRole("button", { name: "Delete" }).click();
  await edit.getByRole("button", { name: "Delete for everyone?" }).click();
  await expect(page.getByText("Nothing for today yet, Asha.")).toBeVisible();
});

test("late things carry over, stay Overdue or pass, and Today groups everything by urgency", async ({ page }) => {
  const dev = newPerson("dev");
  await signInWithCode(page, dev.email);
  await setUpPerson(page, "Dev", dev.username);

  await addReminder(page, { title: "Water plants", category: "Chore", date: dayFromToday(-3) });
  await addReminder(page, { title: "Phone bill", category: "Bill", date: dayFromToday(-2) });
  await addReminder(page, { title: "Gas cylinder", category: "Bill", date: dayFromToday(-1), important: false });
  await addReminder(page, { title: "Dentist", category: "Appointment", date: dayFromToday(-1), time: "10:00" });
  await expect(page.getByText("Added in its history: Dentist")).toBeVisible();
  await addReminder(page, { title: "AC service", category: "Servicing", date: dayFromToday(3) });
  await addReminder(page, { title: "Car insurance", category: "Renewal", date: dayFromToday(30) });
  await addReminder(page, { title: "Fix the shelf" });

  const needs = group(page, "Needs attention");
  // Red (Important) first, then amber; colour always comes with words (D-047).
  await expect(needs.getByRole("listitem")).toHaveText([/Phone bill.*Overdue 2 days/, /Water plants.*Carried over 3 days/, /Gas cylinder.*Overdue 1 day/]);
  await expect(tile(needs, "Phone bill").locator("[data-tone]")).toHaveAttribute("data-tone", "red");
  await expect(tile(needs, "Water plants").locator("[data-tone]")).toHaveAttribute("data-tone", "amber");
  await expect(tile(needs, "Gas cylinder").locator("[data-tone]")).toHaveAttribute("data-tone", "amber");

  await expect(tile(group(page, "Anytime"), "Fix the shelf").locator("[data-tone]")).toHaveText("No date");
  await expect(tile(group(page, "Coming up"), "AC service").locator("[data-tone]")).toHaveText("In 3 days");
  await expect(page.getByText("Dentist", { exact: true })).toHaveCount(0);

  // Further ahead stays folded away until opened.
  const further = page.getByText("Further ahead");
  await expect(tile(page, "Car insurance")).toBeHidden();
  await further.click();
  await expect(tile(page, "Car insurance").locator("[data-tone]")).toHaveText("In 30 days");

  // Switching Important on turns a late thing red.
  await page.getByRole("button", { name: /^Water plants/ }).click();
  const edit = page.getByRole("dialog", { name: "Edit Reminder" });
  await edit.getByRole("switch", { name: "Important" }).click();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(tile(needs, "Water plants").locator("[data-tone]")).toHaveAttribute("data-tone", "red");
});

test("Shared Reminders reach the whole Household; Private ones only their creator and Assignee", async ({ browser }) => {
  const asha = newPerson("asha");
  const ravi = newPerson("ravi");
  const ashaPage = await (await browser.newContext()).newPage();
  const raviPage = await (await browser.newContext()).newPage();

  await signInWithCode(raviPage, ravi.email);
  await completeWelcome(raviPage, "Ravi", ravi.username, "Plum");
  await signInWithCode(ashaPage, asha.email);
  await setUpPerson(ashaPage, "Asha", asha.username);
  await ashaPage.goto("/household");
  await ashaPage.getByLabel("Add someone already on Calendy").fill(ravi.username);
  await ashaPage.getByRole("button", { name: "Ask to join" }).click();
  await expect(ashaPage.getByRole("status")).toContainText("Asked");
  await raviPage.reload();
  await raviPage.getByRole("button", { name: "Join Home" }).click();
  await expect(raviPage).toHaveURL(/\/today$/);

  await ashaPage.goto("/today");
  await addReminder(ashaPage, { title: "Buy milk", date: dayFromToday(0), forWhom: "Ravi" });
  await addReminder(ashaPage, { title: "Gift for Ravi", isPrivate: true });
  await addReminder(ashaPage, { title: "Ravi’s eye drops", category: "Medicine", date: dayFromToday(1), forWhom: "Ravi", isPrivate: true });
  await expect(tile(ashaPage, "Buy milk")).toContainText("To-do · You → Ravi");
  await expect(tile(ashaPage, "Gift for Ravi")).toContainText("Private");

  await raviPage.reload();
  await expect(tile(raviPage, "Buy milk")).toContainText("Asha → You");
  await expect(tile(raviPage, "Ravi’s eye drops")).toContainText("Medicine · Asha → You · Private");
  await expect(raviPage.getByText("Gift for Ravi")).toHaveCount(0);

  // Ravi marks it Done; Asha sees who did it.
  await tile(raviPage, "Buy milk").getByRole("checkbox").click();
  await expect(tile(group(raviPage, "Done today"), "Buy milk")).toBeVisible();
  await ashaPage.reload();
  await expect(tile(group(ashaPage, "Done today"), "Buy milk")).toBeVisible();
  await ashaPage.getByRole("button", { name: /^Buy milk/ }).click();
  await expect(ashaPage.getByRole("dialog")).toContainText("Marked Done by Ravi at");

  await ashaPage.context().close();
  await raviPage.context().close();
});
