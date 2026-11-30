import { expect, type Page, test } from "@playwright/test";
import { addReminder, dayFromToday, dayName, group, newPerson, setUpPerson, signInWithCode, tile } from "./support";

// Issues #10 to #12: the Household filter, the Calendar and the List.

test("the Household filter narrows every view, is remembered, and picks where new things go", async ({ browser }) => {
  test.setTimeout(90_000);
  const asha = newPerson("asha");
  const dad = newPerson("dad");
  const ashaPage = await (await browser.newContext()).newPage();
  const dadPage = await (await browser.newContext()).newPage();

  // Both pick Leaf; Asha's screen must still tell them apart (D-049).
  await signInWithCode(ashaPage, asha.email);
  await setUpPerson(ashaPage, "Asha", asha.username, "Home");
  await signInWithCode(dadPage, dad.email);
  await setUpPerson(dadPage, "Dad", dad.username, "Parents");
  await dadPage.goto("/household");
  await dadPage.getByLabel("Add someone already on Calendy").fill(asha.username);
  await dadPage.getByRole("button", { name: "Ask to join" }).click();
  await expect(dadPage.getByRole("status")).toContainText("Asked");
  await ashaPage.goto("/household");
  await ashaPage.getByRole("button", { name: "Join Parents" }).click();

  await dadPage.goto("/today");
  await addReminder(dadPage, { title: "Gas booking", date: dayFromToday(0) });
  await addReminder(dadPage, { title: "Book Dad's checkup", date: dayFromToday(0), forWhom: "Asha" });

  await ashaPage.goto("/today");
  await addReminder(ashaPage, { title: "Pay rent", date: dayFromToday(0) });
  await expect(tile(ashaPage, "Pay rent")).toContainText("Home · To-do");
  await expect(tile(ashaPage, "Gas booking")).toContainText("Parents · To-do");
  const stripe = (title: string) => tile(ashaPage, title).locator("span[aria-hidden]").first();
  await expect(stripe("Pay rent")).toHaveAttribute("style", /--person-leaf/);
  await expect(stripe("Gas booking")).not.toHaveAttribute("style", /--person-leaf/);

  // One Household: only its things, without the Household's name.
  const household = ashaPage.getByRole("group", { name: "Household" });
  await household.getByRole("button", { name: "Parents" }).click();
  await expect(tile(ashaPage, "Pay rent")).toHaveCount(0);
  await expect(tile(ashaPage, "Gas booking")).toContainText("To-do");
  await expect(tile(ashaPage, "Gas booking")).not.toContainText("Parents ·");

  // Just mine: only what Asha created or is assigned.
  await ashaPage.getByRole("button", { name: "Just mine" }).click();
  await expect(tile(ashaPage, "Gas booking")).toHaveCount(0);
  await expect(tile(ashaPage, "Book Dad's checkup")).toContainText("Dad → You");
  await ashaPage.getByRole("button", { name: "Just mine" }).click();

  // Remembered after a reload and on another view; new things go into Parents.
  await ashaPage.reload();
  await expect(household.getByRole("button", { name: "Parents" })).toHaveAttribute("aria-pressed", "true");
  await ashaPage.getByRole("link", { name: "List" }).click();
  await expect(ashaPage.getByRole("heading", { name: "List" })).toBeVisible();
  await expect(ashaPage.getByRole("group", { name: "Household" }).getByRole("button", { name: "Parents" })).toHaveAttribute("aria-pressed", "true");
  await ashaPage.getByRole("button", { name: "Add Reminder" }).click();
  await expect(ashaPage.getByRole("dialog").getByLabel("Household")).toHaveValue(/.+/);
  await expect(ashaPage.getByRole("dialog").getByLabel("Household").locator("option:checked")).toHaveText("Parents");

  await ashaPage.context().close();
  await dadPage.context().close();
});

/** Opens a day on the Calendar's month grid, going back a month if needed. */
async function openDay(page: Page, offset: number) {
  const cell = page.getByRole("button", { name: new RegExp(`^${dayName(offset)}:`) });
  if ((await cell.count()) === 0) await page.getByRole("button", { name: "Previous month" }).click();
  await cell.click();
  return cell;
}

test("the Calendar keeps late bills on their date, moves carried-over to-dos to today, and opens a day", async ({ page }) => {
  const kim = newPerson("kim");
  await signInWithCode(page, kim.email);
  await setUpPerson(page, "Kim", kim.username);
  await addReminder(page, { title: "Late bill", category: "Bill", date: dayFromToday(-1) });
  await addReminder(page, { title: "Old to-do", date: dayFromToday(-2) });
  await addReminder(page, { title: "Rent", category: "Bill", date: dayFromToday(1), repeat: { every: 1, unit: "month" } });

  await page.getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
  const todayCell = page.getByRole("button", { name: new RegExp(`^${dayName(0)}:`) });
  await expect(todayCell).toContainText("Old to-do");
  await expect(page.getByRole("heading", { name: dayName(0) })).toBeVisible();
  await expect(tile(page.getByRole("region", { name: dayName(0) }), "Old to-do").locator("[data-tone]")).toHaveText("Carried over 2 days");

  const billDay = await openDay(page, -1);
  await expect(billDay).toContainText("Late bill");
  await expect(tile(page.getByRole("region", { name: dayName(-1) }), "Late bill").locator("[data-tone]")).toHaveText("Overdue 1 day");

  // Week layout, then weeks starting on Sunday.
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page.getByRole("button", { name: "Week" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`^${dayName(1)}:`) })).toContainText("Rent");

  await page.getByRole("link", { name: "Settings" }).click();
  await page.locator("label", { hasText: "Sunday" }).click();
  await expect(page.getByRole("radio", { name: "Sunday" })).toBeChecked();
  await page.getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "Month" }).click();
  await expect(page.getByRole("group", { name: /\d{4}$/ }).locator("div[aria-hidden]").first()).toHaveText("Sun");
});

test("the List shows what's late, today, undated, each coming day, then what was done this week", async ({ page }) => {
  const lee = newPerson("lee");
  await signInWithCode(page, lee.email);
  await setUpPerson(page, "Lee", lee.username);
  await addReminder(page, { title: "Overdue bill", category: "Bill", date: dayFromToday(-2) });
  await addReminder(page, { title: "Today thing", date: dayFromToday(0) });
  await addReminder(page, { title: "Someday thing" });
  await addReminder(page, { title: "Soon thing", date: dayFromToday(3) });
  await addReminder(page, { title: "Tomorrow thing", date: dayFromToday(1) });
  await addReminder(page, { title: "Vitamin D", category: "Medicine", date: dayFromToday(1), medicine: { times: ["09:00"] } });
  await addReminder(page, { title: "Finished thing", date: dayFromToday(0) });
  await tile(page, "Finished thing").getByRole("checkbox").click();
  await expect(tile(group(page, "Done today"), "Finished thing")).toBeVisible();

  await page.getByRole("link", { name: "List" }).click();
  await expect(page.getByRole("heading", { name: "List" })).toBeVisible();
  const headings = page.locator("main section h2").filter({ visible: true });
  await expect(headings).toHaveText([/^Needs attention/, /^Today/, /^Anytime/, /^Tomorrow · /, /^\w{3} \d{1,2} \w{3}/, /^Done recently/]);
  await expect(page.getByRole("listitem").filter({ hasText: "Vitamin D" })).toHaveCount(0);
  await expect(tile(group(page, "Done recently"), "Finished thing")).toBeVisible();
});
