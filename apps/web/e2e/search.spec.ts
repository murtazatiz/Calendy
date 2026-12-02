import { expect, type Page, test } from "@playwright/test";
import { addReminder, dayFromToday, newPerson, saveAiKey, setUpPerson, signInWithCode } from "./support";

// Issue #25: search, from a button at the top of every screen.

const photo = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
});

/** Opens search from the top bar and types into it. */
async function searchFor(page: Page, words: string) {
  const sheet = page.getByRole("dialog", { name: "Search" });
  if (!(await sheet.isVisible())) await page.getByRole("button", { name: "Search", exact: true }).click();
  await sheet.getByLabel("Search Calendy").fill(words);
  return sheet;
}

const group = (sheet: ReturnType<Page["getByRole"]>, name: string) => sheet.getByRole("region", { name: new RegExp(`^${name}`) });

test("a shop's name finds the bill AI read and its Item; a partial word matches; each result opens its screen", async ({ page }) => {
  test.setTimeout(120_000);
  const asha = newPerson("asha");
  await signInWithCode(page, asha.email);
  await setUpPerson(page, "Asha", asha.username);
  await saveAiKey(page, "Claude", `sk-ant-good-${asha.username}-search`);
  await page.goto("/today");

  // The Croma bill, read by AI and approved: the LG AC, its warranty and its servicing.
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  const upload = page.getByRole("dialog", { name: "Add a photo or file" });
  await upload.getByLabel("Choose a file").setInputFiles(photo("croma-bill.png"));
  await upload.getByRole("button", { name: "Read it" }).click();
  await page.getByRole("article", { name: "Bill from Croma" }).getByRole("button", { name: "Approve" }).click({ timeout: 20_000 });
  await expect(page.getByText("Added to My Stuff: LG split AC, with 2 Reminders")).toBeVisible();

  // "Infiniti Retail" appears only in what AI read from the bill.
  let sheet = await searchFor(page, "Infiniti");
  const documents = group(sheet, "Documents");
  await expect(documents.getByRole("link")).toHaveCount(1);
  await expect(documents.getByRole("link")).toContainText("croma-bill.png");
  await expect(documents.getByRole("link")).toContainText("File with LG split AC");
  await expect(documents.locator("mark")).toHaveText(["Infiniti"]);
  await expect(group(sheet, "Items")).toHaveCount(0);

  // A brand finds the Item, its Reminders and the bill.
  sheet = await searchFor(page, "LG");
  await expect(group(sheet, "Items").getByRole("link")).toContainText("LG split AC");
  await expect(group(sheet, "Reminders").getByRole("link", { name: /LG split AC warranty ends/ })).toBeVisible();
  await expect(group(sheet, "Documents").getByRole("link")).toContainText("croma-bill.png");

  // A partial word matches, and each result opens the right screen.
  sheet = await searchFor(page, "spli");
  await group(sheet, "Items").getByRole("link", { name: /LG split AC/ }).click();
  await expect(page).toHaveURL(/\/stuff\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "LG split AC" })).toBeVisible();

  sheet = await searchFor(page, "warranty end");
  await group(sheet, "Reminders").getByRole("link", { name: /LG split AC warranty ends/ }).click();
  await expect(page).toHaveURL(/\/reminders\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "LG split AC warranty ends", level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Edit Reminder" })).toBeVisible();
  await page.getByRole("dialog", { name: "Edit Reminder" }).getByRole("button", { name: "Close" }).click();

  // Hindi words are found in what AI read from a Hindi bill (D-053).
  await page.goto("/today");
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  await upload.getByLabel("Choose a file").setInputFiles(photo("hindi-bill.png"));
  await upload.getByRole("button", { name: "Read it" }).click();
  await page.getByRole("article", { name: /Bill from Dakshin/ }).getByRole("button", { name: "Approve" }).click({ timeout: 20_000 });
  await expect(page.getByText("Added: Pay DHBVN electricity bill")).toBeVisible();
  sheet = await searchFor(page, "बिजली");
  await expect(sheet.locator("[data-stale]")).toHaveCount(0);
  await expect(group(sheet, "Documents").getByRole("link")).toContainText("hindi-bill.png");
  await expect(group(sheet, "Documents").locator("mark").first()).toHaveText("बिजली");
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();

  // "/" opens search from anywhere.
  await page.keyboard.press("/");
  sheet = page.getByRole("dialog", { name: "Search" });
  await expect(sheet.getByLabel("Search Calendy")).toBeFocused();
  await sheet.getByLabel("Search Calendy").fill("croma bill");
  await group(sheet, "Documents").getByRole("link").click();
  await expect(page.getByRole("heading", { name: "LG split AC" })).toBeVisible();
});

test("search never shows another Member's Private things, follows the Household filter, and can search everything", async ({ browser }) => {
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

  const word = `zq${dad.username.slice(-6)}`; // a word only this test's Reminders contain
  await dadPage.goto("/today");
  await addReminder(dadPage, { title: `Daikin service ${word}`, date: dayFromToday(3) });
  await addReminder(dadPage, { title: `Surprise for Asha ${word}`, date: dayFromToday(5), isPrivate: true });
  await page.goto("/today");
  await page.getByRole("group", { name: "Household" }).getByRole("button", { name: "Home" }).click();
  await addReminder(page, { title: `Filter clean ${word}`, date: dayFromToday(2) });

  // Filtered to Home: only Home's, with one tap to search everything.
  let sheet = await searchFor(page, word);
  await expect(sheet).toContainText("Searching Home");
  await expect(group(sheet, "Reminders").getByRole("link")).toHaveText([new RegExp(`Filter clean ${word}`)]);
  await sheet.getByRole("button", { name: "Search all Households" }).click();
  await expect(group(sheet, "Reminders").getByRole("link")).toHaveCount(2);
  await expect(sheet).toContainText(`Daikin service ${word}`);
  // Dad's Private Reminder never shows, however she searches.
  await expect(sheet).not.toContainText("Surprise for Asha");
  await sheet.getByLabel("Search Calendy").fill(`surprise ${word}`);
  await expect(sheet).toContainText(`Nothing found for “surprise ${word}”`);

  // Dad finds his own.
  sheet = await searchFor(dadPage, `surprise ${word}`);
  await expect(group(sheet, "Reminders").getByRole("link")).toContainText(`Surprise for Asha ${word}`);

  await page.context().close();
  await dadPage.context().close();
});
