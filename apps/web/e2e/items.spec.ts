import { expect, test } from "@playwright/test";
import { addReminder, completeWelcome, dayFromToday, newPerson, setUpPerson, signInWithCode } from "./support";

// Issue #18: Items, Documents and My Stuff.

/** A tiny real PNG, standing in for a photo of a bill. */
const photo = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
});

test("add an Item with a warranty, keep its bill, and open or download it later", async ({ page }) => {
  const ana = newPerson("ana");
  await signInWithCode(page, ana.email);
  await setUpPerson(page, "Ana", ana.username);

  await page.getByRole("link", { name: "My Stuff" }).click();
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
  await page.getByRole("button", { name: "Add Item" }).click();
  const sheet = page.getByRole("dialog", { name: "New Item" });
  await sheet.getByLabel("What is it?").fill("Bedroom AC");
  await sheet.getByLabel(/^Brand/).fill("Daikin");
  await sheet.getByLabel(/^Warranty until/).fill(dayFromToday(200));
  await expect(sheet.getByLabel("Remind me before it ends (30 and 7 days before)")).toBeChecked();
  await sheet.getByRole("button", { name: "Add", exact: true }).click();

  await expect(page).toHaveURL(/\/stuff\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Bedroom AC" })).toBeVisible();
  await expect(page.getByText(/^Warranty till /)).toBeVisible();
  await expect(page.getByRole("region", { name: "Reminders" })).toContainText("Bedroom AC warranty ends");

  await page.getByLabel("Add a file").setInputFiles(photo("ac-bill.png"));
  const docs = page.getByRole("list", { name: "Documents" });
  await expect(docs).toContainText("ac-bill.png");

  const popup = page.waitForEvent("popup");
  await docs.getByRole("button", { name: "Open" }).click();
  await expect.poll(async () => (await popup).url()).toMatch(/\/storage\/v1\/object\/sign\/documents\//);
  const download = page.waitForEvent("download");
  await docs.getByRole("button", { name: "Download" }).click();
  expect((await download).suggestedFilename()).toBe("ac-bill.png");

  await page.getByRole("link", { name: "← My Stuff" }).click();
  await expect(page.getByRole("list", { name: "Items" })).toContainText("Appliance · Daikin · 1 Document");
});

test("a Private Item and its files stay private; Shared ones reach the Household", async ({ browser }) => {
  test.setTimeout(90_000);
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

  for (const [name, isPrivate] of [["Family car", false], ["Asha's passport", true]] as const) {
    await ashaPage.goto("/stuff");
    await ashaPage.getByRole("button", { name: "Add Item" }).click();
    const sheet = ashaPage.getByRole("dialog", { name: "New Item" });
    await sheet.getByLabel("What is it?").fill(name);
    if (isPrivate) await sheet.getByLabel(/^Private/).check();
    await sheet.getByRole("button", { name: "Add", exact: true }).click();
    await expect(ashaPage.getByRole("heading", { name })).toBeVisible();
    await ashaPage.getByLabel("Add a file").setInputFiles(photo(`${isPrivate ? "passport" : "rc"}.png`));
    await expect(ashaPage.getByRole("list", { name: "Documents" })).toContainText(".png");
  }
  const passportUrl = ashaPage.url();

  await raviPage.goto("/stuff");
  const items = raviPage.getByRole("list", { name: "Items" });
  await expect(items).toContainText("Family car");
  await expect(items).not.toContainText("passport");
  await raviPage.goto(new URL(passportUrl).pathname);
  await expect(raviPage.getByText("This page could not be found.")).toBeVisible();

  await ashaPage.context().close();
  await raviPage.context().close();
});

test("the upload button on every screen files a photo with a new Item or a Reminder", async ({ page }) => {
  const bo = newPerson("bo");
  await signInWithCode(page, bo.email);
  await setUpPerson(page, "Bo", bo.username);
  await addReminder(page, { title: "Pay internet bill", category: "Bill", date: dayFromToday(3) });

  // A new Item, straight from Today.
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  let sheet = page.getByRole("dialog", { name: "Add a photo or file" });
  await sheet.getByLabel("Choose a file").setInputFiles(photo("fridge-bill.png"));
  await sheet.getByLabel("What is it?").fill("Fridge");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Fridge" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Documents" })).toContainText("fridge-bill.png");

  // A Reminder's bill.
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  sheet = page.getByRole("dialog", { name: "Add a photo or file" });
  await sheet.getByLabel("Choose a file").setInputFiles(photo("internet.png"));
  await sheet.getByLabel("A Reminder").check();
  await sheet.getByLabel("Reminder", { exact: true }).selectOption({ label: "Pay internet bill" });
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Added to Pay internet bill")).toBeVisible();
  await page.getByRole("button", { name: /^Pay internet bill/ }).click();
  await expect(page.getByRole("dialog", { name: "Edit Reminder" }).getByRole("list", { name: "Documents" })).toContainText("internet.png");
});
