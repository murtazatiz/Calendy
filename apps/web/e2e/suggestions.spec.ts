import { expect, type Page, test } from "@playwright/test";
import { aiTextOf, newPerson, saveAiKey, setUpPerson, signInWithCode } from "./support";

// Issue #21: AI reads a purchase bill and suggests an Item and its Reminders. Local runs use
// recorded provider answers (apps/web/src/features/ai/recordings.ts): no live AI calls. The
// file's name picks the recording: "badkey", "nocredit", "busy", "nothing", or a real bill.

/** A tiny real PNG, standing in for a photo of a bill. */
const photo = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
});

/** Uploads a file with the camera button and asks AI to read it. */
async function readWithAi(page: Page, fileName: string, provider = "Claude") {
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a photo or file" });
  await sheet.getByLabel("Choose a file").setInputFiles(photo(fileName));
  await expect(sheet.getByRole("radio", { name: new RegExp(`^Let ${provider} read it`) })).toBeChecked();
  await sheet.getByRole("button", { name: "Read it" }).click();
  await expect(page).toHaveURL(/\/review$/);
}

const card = (page: Page, title: string | RegExp) => page.getByRole("article", { name: title });

test("a bill read by AI becomes a Suggestion, and Approve saves exactly the ticked, edited lines in the chosen Household", async ({ browser }) => {
  test.setTimeout(120_000);
  const asha = newPerson("asha");
  const dad = newPerson("dad");
  const page = await (await browser.newContext()).newPage();
  const dadPage = await (await browser.newContext()).newPage();
  await signInWithCode(page, asha.email);
  await setUpPerson(page, "Asha", asha.username, "Home");
  await signInWithCode(dadPage, dad.email);
  await setUpPerson(dadPage, "Dad", dad.username, "Parents");
  await dadPage.goto("/household");
  await dadPage.getByLabel("Add someone already on Calendy").fill(asha.username);
  await dadPage.getByRole("button", { name: "Ask to join" }).click();
  await expect(dadPage.getByRole("status")).toContainText("Asked");
  await page.goto("/household");
  await page.getByRole("button", { name: "Join Parents" }).click();
  await expect(page.getByRole("button", { name: "Join Parents" })).toHaveCount(0);

  await saveAiKey(page, "Claude", `sk-ant-good-${asha.username}-bills`);
  await readWithAi(page, "croma-bill.png");

  const bill = card(page, "Bill from Croma");
  await expect(bill).toBeVisible({ timeout: 20_000 });
  await expect(bill).toContainText("Read by Claude");
  await expect(bill.getByRole("img")).toHaveCount(0); // the photo is decorative; its link names it
  await expect(bill.getByRole("link", { name: "Open croma-bill.png" })).toBeVisible();
  const lines = bill.getByRole("list", { name: "What to add" });
  await expect(lines.getByRole("checkbox")).toHaveCount(3);
  await expect(lines.getByRole("checkbox", { name: /LG split AC Appliance · LG RS-Q19YNZE · bought 14 Mar 2026/ })).toBeChecked();
  await expect(lines.getByRole("checkbox", { name: /LG split AC warranty ends Ends 13 Mar 2027/ })).toBeChecked();
  await expect(lines.getByRole("checkbox", { name: /AC service Every 6 months/ })).toBeChecked();

  // Rename the Item (its warranty Reminder follows), and leave the servicing out.
  await lines.getByRole("button", { name: "Edit: LG split AC", exact: true }).click();
  await lines.getByLabel("Name").first().fill("Bedroom AC");
  await lines.getByRole("button", { name: "Done editing: Bedroom AC", exact: true }).click();
  await expect(lines.getByRole("checkbox", { name: /Bedroom AC warranty ends/ })).toBeChecked();
  await lines.getByRole("checkbox", { name: /AC service/ }).uncheck();
  await bill.getByLabel("Save to").selectOption({ label: "Parents" });
  await bill.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Added to My Stuff: Bedroom AC, with 1 Reminder")).toBeVisible();
  await expect(page.getByText("Nothing to review")).toBeVisible();

  // Dad sees it in Parents, with the bill and exactly one Reminder.
  await dadPage.goto("/stuff");
  await dadPage.getByRole("link", { name: /Bedroom AC/ }).click();
  await expect(dadPage.getByRole("heading", { name: "Bedroom AC" })).toBeVisible();
  await expect(dadPage.getByRole("list", { name: "Documents" })).toContainText("croma-bill.png");
  const reminders = dadPage.getByRole("region", { name: "Reminders" });
  await expect(reminders).toContainText("Bedroom AC warranty ends");
  await expect(reminders).not.toContainText("AC service");

  // What the AI read is kept on the Document, for search.
  expect(await aiTextOf("croma-bill.png")).toContain("LG 1.5 Ton 5 Star");

  await page.context().close();
  await dadPage.context().close();
});

test("undecided Suggestions wait in To review; Dismiss discards one", async ({ page }) => {
  const ravi = newPerson("ravi");
  await signInWithCode(page, ravi.email);
  await setUpPerson(page, "Ravi", ravi.username);
  await saveAiKey(page, "Claude", `sk-ant-good-${ravi.username}-bills`);

  await readWithAi(page, "nothing-birthday-card.png");
  const empty = card(page, "nothing-birthday-card.png");
  await expect(empty.getByRole("status")).toHaveText("AI didn’t find anything to set up in this file. Fill it in by hand, or dismiss it.", { timeout: 20_000 });

  await readWithAi(page, "croma-bill.png");
  await expect(card(page, "Bill from Croma")).toBeVisible({ timeout: 20_000 });

  // Left alone, both wait; every screen says so.
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).not.toHaveText("To review");
  // (Next keeps the page just left in the background, hidden: look only at what's showing.)
  const reviewLink = page.getByRole("link", { name: "To review · 2 Suggestions from AI are waiting for you" }).filter({ visible: true });
  await expect(reviewLink).toBeVisible();
  await reviewLink.click();
  await expect(page.getByRole("article")).toHaveCount(2);

  await card(page, "nothing-birthday-card.png").getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await card(page, "Bill from Croma").getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("Nothing to review")).toBeVisible();

  // Nothing was saved.
  await page.getByRole("link", { name: "My Stuff" }).click();
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
});

test("without a key, or with a failing one, people get a clear message and the form to fill in by hand", async ({ page }) => {
  test.setTimeout(90_000);
  const meera = newPerson("meera");
  await signInWithCode(page, meera.email);
  await setUpPerson(page, "Meera", meera.username);

  // No key: no AI choice, and a pointer to Settings.
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a photo or file" });
  await sheet.getByLabel("Choose a file").setInputFiles(photo("fridge-bill.png"));
  await expect(sheet.getByRole("radio", { name: /read it/ })).toHaveCount(0);
  await expect(sheet.getByRole("radio", { name: "Something new for My Stuff" })).toBeChecked();
  await expect(sheet).toContainText("Tip: add an AI key in Settings and Calendy can read bills like this for you.");
  await sheet.getByRole("button", { name: "Cancel" }).click();

  await saveAiKey(page, "Claude", `sk-ant-good-${meera.username}-bills`);
  await page.goto("/today");

  // A key Claude no longer accepts.
  await readWithAi(page, "badkey-fridge-bill.png");
  const bad = card(page, "badkey-fridge-bill.png");
  await expect(bad.getByRole("status")).toHaveText(/^Claude didn’t accept the AI key\./, { timeout: 20_000 });
  await expect(bad.getByRole("link", { name: "Open Settings" })).toBeVisible();
  await bad.getByRole("button", { name: "Fill it in by hand" }).click();
  const form = page.getByRole("dialog", { name: "New Item" });
  await expect(form.getByLabel("What is it?")).toHaveValue("badkey fridge bill");
  await form.getByLabel("What is it?").fill("Kitchen fridge");
  await form.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Added to My Stuff: Kitchen fridge")).toBeVisible();
  await expect(page.getByText("Nothing to review")).toBeVisible();
  await page.getByRole("link", { name: "My Stuff" }).click();
  await page.getByRole("link", { name: /Kitchen fridge/ }).click();
  await expect(page.getByRole("list", { name: "Documents" })).toContainText("badkey-fridge-bill.png");

  // An empty account, and a busy provider (which can be tried again).
  await readWithAi(page, "nocredit-tv-bill.png");
  await expect(card(page, "nocredit-tv-bill.png").getByRole("status")).toHaveText(/out of credit or over its limit/, { timeout: 20_000 });
  await readWithAi(page, "busy-tv-bill.png");
  const busy = card(page, "busy-tv-bill.png");
  await expect(busy.getByRole("status")).toHaveText(/^Claude is busy right now\./, { timeout: 20_000 });
  await expect(busy.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("ChatGPT's and Gemini's answers become the same Suggestion", async ({ page }) => {
  test.setTimeout(90_000);
  const neel = newPerson("neel");
  await signInWithCode(page, neel.email);
  await setUpPerson(page, "Neel", neel.username);

  for (const [provider, key] of [
    ["ChatGPT", `sk-good-openai-${neel.username}-123456`],
    ["Gemini", `AIza-good-${neel.username}-1234567890`],
  ] as const) {
    await saveAiKey(page, provider, key);
    await page.goto("/today");
    await readWithAi(page, `croma-bill-${provider}.png`, provider);
    const bill = card(page, "Bill from Croma");
    await expect(bill).toContainText(`Read by ${provider}`, { timeout: 20_000 });
    await expect(bill.getByRole("checkbox")).toHaveCount(3);
    await bill.getByRole("button", { name: "Dismiss" }).click();
    await expect(page.getByText("Nothing to review")).toBeVisible();
  }
});
