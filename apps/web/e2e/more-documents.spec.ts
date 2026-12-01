import { expect, type Page, test } from "@playwright/test";
import { newPerson, remindersOnItem, saveAiKey, setUpPerson, signInWithCode } from "./support";

// Issue #22: AI reads warranty cards, service receipts, utility and credit-card bills (including
// one in Hindi) and insurance policies. Local runs use recorded provider answers
// (packages/core/src/ai-samples.ts), picked by words in the file's name.

const photo = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
});

async function readWithAi(page: Page, fileName: string) {
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a photo or file" });
  await sheet.getByLabel("Choose a file").setInputFiles(photo(fileName));
  await expect(sheet.getByRole("radio", { name: /^Let Claude read it/ })).toBeChecked();
  await sheet.getByRole("button", { name: "Read it" }).click();
  await expect(page).toHaveURL(/\/review$/);
}

const card = (page: Page, title: string) => page.getByRole("article", { name: title });
const lines = (page: Page, title: string) => card(page, title).getByRole("list", { name: "What to add" });

test("a warranty card and a service receipt land on the right Item: one warranty, and the service in its History", async ({ page }) => {
  test.setTimeout(120_000);
  const asha = newPerson("asha");
  await signInWithCode(page, asha.email);
  await setUpPerson(page, "Asha", asha.username);
  await saveAiKey(page, "Claude", `sk-ant-good-${asha.username}-cards`);

  // The AC's bill first: the AC, its warranty and its servicing.
  await page.goto("/today");
  await readWithAi(page, "croma-bill.png");
  await card(page, "Bill from Croma").getByRole("button", { name: "Approve" }).click({ timeout: 20_000 });
  await expect(page.getByText("Added to My Stuff: LG split AC, with 2 Reminders")).toBeVisible();

  // The warranty card: on the AC already in My Stuff, with the longer warranty.
  await readWithAi(page, "lg-warranty-card.png");
  const warranty = lines(page, "Warranty card from LG Electronics");
  await expect(warranty.getByRole("checkbox", { name: /My Stuff · already there LG split AC Warranty until 13 Mar 2028/ })).toBeChecked({ timeout: 20_000 });
  await expect(warranty.getByRole("checkbox", { name: /LG split AC warranty ends Ends 13 Mar 2028/ })).toBeChecked();
  await card(page, "Warranty card from LG Electronics").getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Saved to LG split AC: LG split AC warranty ends")).toBeVisible();

  // The service receipt: done on the day of the service, next service from the receipt.
  await readWithAi(page, "uc-service-receipt.png");
  const service = lines(page, "Service receipt from Urban Company");
  await expect(service.getByRole("checkbox", { name: /AC service Serviced 25 Nov 2026\. Next on 25 May 2027, then every 6 months\./ })).toBeChecked({ timeout: 20_000 });
  await card(page, "Service receipt from Urban Company").getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Saved to LG split AC: AC service")).toBeVisible();

  // One warranty Reminder, moved; the servicing moved on; and the service in the AC's History.
  const saved = await remindersOnItem(asha.username, "LG split AC");
  expect(saved.warrantyUntil).toBe("2028-03-13");
  expect(saved.reminders).toEqual([
    { title: "AC service", category: "servicing", due_date: "2027-05-25", repeat_kind: "rolling", amount: null },
    { title: "LG split AC warranty ends", category: "warranty", due_date: "2028-03-13", repeat_kind: null, amount: null },
  ]);
  await page.getByRole("link", { name: "My Stuff" }).click();
  await page.getByRole("link", { name: /LG split AC/ }).click();
  await expect(page.getByRole("heading", { name: "LG split AC" })).toBeVisible();
  await expect(page.getByRole("region", { name: "History" })).toContainText("AC service: done on 25 Nov 2026");
  await expect(page.getByRole("region", { name: "Reminders" })).toContainText("25 May 2027 · Every 6 months");
  await expect(page.getByRole("list", { name: "Documents" }).getByRole("listitem")).toHaveCount(3);
});

test("electricity bills, in English or Hindi, and credit-card bills become Bill Reminders with the amount", async ({ page }) => {
  test.setTimeout(120_000);
  const ravi = newPerson("ravi");
  await signInWithCode(page, ravi.email);
  await setUpPerson(page, "Ravi", ravi.username);
  await saveAiKey(page, "Claude", `sk-ant-good-${ravi.username}-bills`);
  await page.goto("/today");

  await readWithAi(page, "adani-electricity.png");
  const adani = card(page, "Bill from Adani Electricity");
  const line = adani.getByRole("checkbox", { name: /Bill Reminder Pay Adani electricity bill ₹2,340 · due 15 Dec 2026/ });
  await expect(line).toBeChecked({ timeout: 20_000 });
  await expect(adani.getByRole("checkbox")).toHaveCount(1);
  // The amount can be corrected before approving.
  await adani.getByRole("button", { name: "Edit: Pay Adani electricity bill" }).click();
  await adani.getByLabel("Amount").fill("2,400");
  await adani.getByRole("button", { name: "Done editing: Pay Adani electricity bill" }).click();
  await expect(adani.getByRole("checkbox", { name: /₹2,400 · due 15 Dec 2026/ })).toBeChecked();
  await adani.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Added: Pay Adani electricity bill")).toBeVisible();

  // A Hindi bill reads just as well (D-053).
  await readWithAi(page, "hindi-bijli-bill.png");
  const hindi = card(page, "Bill from Dakshin Haryana Bijli Vitran Nigam");
  await expect(hindi).toContainText("Read by Claude, from Hindi.", { timeout: 20_000 });
  await expect(hindi.getByRole("checkbox", { name: /Pay DHBVN electricity bill ₹1,845 · due 18 Dec 2026/ })).toBeChecked();
  await hindi.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Added: Pay DHBVN electricity bill")).toBeVisible();

  // A credit card's total due, not the minimum.
  await readWithAi(page, "hdfc-credit-card.png");
  const hdfc = card(page, "Bill from HDFC Bank");
  await expect(hdfc.getByRole("checkbox", { name: /Pay HDFC credit card bill ₹18,450\.75 · due 12 Dec 2026/ })).toBeChecked({ timeout: 20_000 });
  await hdfc.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Added: Pay HDFC credit card bill")).toBeVisible();

  // The amounts show on the tiles, and can be changed in the Reminder.
  await page.getByRole("link", { name: "List" }).click();
  const tile = page.getByRole("listitem").filter({ hasText: "Pay Adani electricity bill" }).filter({ visible: true });
  await expect(tile).toContainText("Bill · ₹2,400");
  await expect(page.getByRole("listitem").filter({ hasText: "Pay DHBVN electricity bill" }).filter({ visible: true })).toContainText("₹1,845");
  await tile.getByRole("button", { name: /Pay Adani electricity bill/ }).click();
  const sheet = page.getByRole("dialog", { name: "Edit Reminder" });
  await expect(sheet.getByLabel(/^Amount/)).toHaveValue("2400");
});

test("an insurance policy becomes an Item and a Renewal Reminder with the premium; a prescription waits for #23", async ({ page }) => {
  test.setTimeout(120_000);
  const meera = newPerson("meera");
  await signInWithCode(page, meera.email);
  await setUpPerson(page, "Meera", meera.username);
  await saveAiKey(page, "Claude", `sk-ant-good-${meera.username}-policy`);
  await page.goto("/today");

  await readWithAi(page, "star-insurance-policy.png");
  const policy = lines(page, "Insurance policy from Star Health");
  await expect(policy.getByRole("checkbox", { name: /My Stuff Star Health family policy Insurance · Star Health · no\. P\/111111\/01\/2026\/012345 · renews 31 Mar 2027/ })).toBeChecked({
    timeout: 20_000,
  });
  await expect(policy.getByRole("checkbox", { name: /Renewal Reminder Renew Star Health policy ₹24,500 · renews 31 Mar 2027/ })).toBeChecked();
  await card(page, "Insurance policy from Star Health").getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Added to My Stuff: Star Health family policy, with 1 Reminder")).toBeVisible();
  expect(await remindersOnItem(meera.username, "Star Health family policy")).toEqual({
    warrantyUntil: "2027-03-31",
    reminders: [{ title: "Renew Star Health policy", category: "renewal", due_date: "2027-03-31", repeat_kind: null, amount: 24500 }],
  });

  await readWithAi(page, "dr-mehta-prescription.png");
  await expect(card(page, "Prescription from Dr. Mehta Clinic").getByRole("status")).toContainText("Setting up medicines from prescriptions is coming soon", { timeout: 20_000 });
});
