import { expect, test } from "@playwright/test";
import { completeWelcome, dayFromToday, filedWith, medicinesFor, newPerson, runAlerts, saveAiKey, setUpPerson, signInWithCode } from "./support";

// Issue #23: a prescription becomes medicine Reminders. Local runs use a recorded provider answer
// (packages/core/src/ai-samples.ts: three medicines, at different times, with Courses; the third
// hard to read) for Mr. Ramesh Sharma.

const photo = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
});

test("a prescription becomes medicine Reminders for Dad, with their times and Courses, and they alert as usual", async ({ browser }) => {
  test.setTimeout(150_000);
  const asha = newPerson("asha");
  const dad = newPerson("ramesh");
  const page = await (await browser.newContext()).newPage();
  const dadPage = await (await browser.newContext()).newPage();
  await signInWithCode(dadPage, dad.email);
  await completeWelcome(dadPage, "Ramesh", dad.username, "Plum");
  await signInWithCode(page, asha.email);
  await setUpPerson(page, "Asha", asha.username);
  await page.goto("/household");
  await page.getByLabel("Add someone already on Calendy").fill(dad.username);
  await page.getByRole("button", { name: "Ask to join" }).click();
  await expect(page.getByRole("status")).toContainText("Asked");
  await dadPage.reload();
  await dadPage.getByRole("button", { name: "Join Home" }).click();
  await expect(dadPage).toHaveURL(/\/today$/);

  await saveAiKey(page, "Claude", `sk-ant-good-${asha.username}-rx`);
  await page.goto("/today");
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a photo or file" });
  await sheet.getByLabel("Choose a file").setInputFiles(photo("mehta-prescription.png"));
  await sheet.getByRole("button", { name: "Read it" }).click();
  await expect(page).toHaveURL(/\/review$/);

  const rx = page.getByRole("article", { name: "Prescription from Mehta Clinic" });
  await expect(rx).toContainText("A misread prescription could be harmful. Check each medicine, dose and time against the photo before approving.", { timeout: 20_000 });
  const lines = rx.getByRole("list", { name: "What to add" });
  await expect(lines.getByRole("checkbox")).toHaveCount(3);
  await expect(lines.getByRole("checkbox", { name: /Medicine Augmentin 625 mg 1 tablet · 9:00 am and 9:00 pm · for 5 days\. After food\./ })).toBeChecked();
  await expect(lines.getByRole("checkbox", { name: /Medicine Pantocid 40 mg 1 tablet · 9:00 am · for 10 days\. Before food\./ })).toBeChecked();
  const montair = lines.getByRole("listitem").filter({ hasText: "Montair LC" });
  await expect(montair).toHaveAttribute("data-check", "low");
  await expect(montair).toContainText("Hard to read: check the name, dose and times against the photo.");
  // The prescription is for Mr. Ramesh Sharma: Dad is picked to take them.
  await expect(rx.getByLabel("Who takes these?")).toHaveValue(await idOf(page, rx, "Ramesh"));

  // Checked against the photo: Montair is at 10 pm, not 9.
  await lines.getByRole("button", { name: "Edit: Montair LC" }).click();
  await montair.getByLabel("Time 1").fill("22:00");
  await lines.getByRole("button", { name: "Done editing: Montair LC" }).click();
  await expect(lines.getByRole("checkbox", { name: /Montair LC 1 tablet · 10:00 pm · for 14 days/ })).toBeChecked();
  await rx.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Added 3 medicines")).toBeVisible();

  // Three daily medicines for Dad, each with its times and Course.
  const meds = await medicinesFor(dad.username);
  const today = dayFromToday(0);
  expect(meds.map((m) => [m.title, m.dose, m.dose_times, m.due_date])).toEqual([
    ["Augmentin 625 mg", "1 tablet", ["09:00:00", "21:00:00"], today],
    ["Montair LC", "1 tablet", ["22:00:00"], today],
    ["Pantocid 40 mg", "1 tablet", ["09:00:00"], today],
  ]);
  expect(meds.map((m) => m.repeat_until)).toEqual([dayFromToday(4), dayFromToday(13), dayFromToday(9)]);
  expect(meds[0].first_dose_after).toMatch(/^\d{2}:\d{2}:00$/); // starts now: earlier doses today aren't owed

  // Montair alerts Dad at 10 pm (16:30 UTC), as any medicine does (issue #16).
  const sent = await runAlerts(`${dayFromToday(1)}T16:30:30Z`, meds[1].id);
  expect(sent.map((s) => `${s.username}: ${s.body}`)).toEqual([`${dad.username}: Time to take it (1 tablet, 10:00 pm)`]);

  // The prescription is kept with the first medicine, and what AI read stays with it for search.
  const file = await filedWith("mehta-prescription.png");
  expect(file.reminder_id).toBe(meds[0].id);
  expect(file.ai_text).toContain("Augmentin 625 mg 1-0-1");

  await page.context().close();
  await dadPage.context().close();
});

/** The value of the option naming someone in the card's "Who takes these?" list. */
async function idOf(page: import("@playwright/test").Page, card: import("@playwright/test").Locator, name: string): Promise<string> {
  return card.getByLabel("Who takes these?").locator("option", { hasText: name }).getAttribute("value") as Promise<string>;
}
