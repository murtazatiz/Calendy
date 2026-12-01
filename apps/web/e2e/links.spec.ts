import { expect, type Page, test } from "@playwright/test";
import { newPerson, saveAiKey, setUpPerson, signInWithCode, tile } from "./support";

// Issue #24: paste a link and AI suggests what to set up. Local runs "open" recorded pages
// (apps/web/src/features/ai/recorded-pages.ts) and answer with recorded AI replies, both picked
// by words in the address: nothing here touches the internet.

const photo = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
});

async function setUp(page: Page, prefix: string) {
  const person = newPerson(prefix);
  await signInWithCode(page, person.email);
  await setUpPerson(page, prefix, person.username);
  await saveAiKey(page, "Claude", `sk-ant-good-${person.username}-links`);
  await page.goto("/today");
  return person;
}

/** Pastes a link into the camera button's sheet; returns the sheet (still open if refused). */
async function pasteLink(page: Page, link: string) {
  await page.getByRole("button", { name: "Add a photo or file" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a photo or file" });
  await sheet.getByLabel("Or paste a link").fill(link);
  await sheet.getByRole("button", { name: "Read link" }).click();
  return sheet;
}

async function readLink(page: Page, link: string) {
  const sheet = await pasteLink(page, link);
  await expect(page).toHaveURL(/\/review$/);
  await expect(sheet).toBeHidden();
}

test("a public event page becomes an Appointment Reminder; a page with nothing to set up says so", async ({ page }) => {
  await setUp(page, "asha");
  await readLink(page, "https://in.bookmyshow.com/events/sunburn-arena-ft-alan-walker-mumbai/ET00412345");

  const event = page.getByRole("article", { name: "Event from BookMyShow" });
  await expect(event).toContainText("Read by Claude", { timeout: 20_000 });
  await expect(event.getByRole("link", { name: "Open bookmyshow.com" }).or(event.getByRole("link", { name: "Open in.bookmyshow.com" }))).toHaveAttribute(
    "href",
    "https://in.bookmyshow.com/events/sunburn-arena-ft-alan-walker-mumbai/ET00412345",
  );
  await expect(event.getByRole("checkbox", { name: /Appointment Reminder Sunburn Arena ft\. Alan Walker 20 Dec 2026, 6:00 pm · Jio World Garden, BKC, Mumbai/ })).toBeChecked();
  await event.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Added: Sunburn Arena ft. Alan Walker")).toBeVisible();

  await page.getByRole("link", { name: "List" }).click();
  await expect(page).toHaveURL(/\/list$/);
  await expect(page.getByRole("heading", { name: "List", level: 1 }).filter({ visible: true })).toBeVisible();
  await expect(tile(page, "Sunburn Arena ft. Alan Walker").filter({ visible: true })).toContainText("Appointment");

  await readLink(page, "https://www.gharkakhana.in/blog/five-easy-monsoon-recipes");
  await expect(page.getByRole("article", { name: "gharkakhana.in" }).getByRole("status")).toHaveText(/^Nothing to set up on this page/, { timeout: 20_000 });
});

test("a public notice becomes a To-do on its date", async ({ page }) => {
  await setUp(page, "ravi");
  await readLink(page, "https://www.mcgm.gov.in/notices/water-cut-k-east-ward");
  const notice = page.getByRole("article", { name: "Notice from BMC" });
  await expect(notice.getByRole("checkbox", { name: /To-do Reminder Store water: no water supply 10 am to 10 pm 9 Dec 2026, 10:00 am · K-East ward, Andheri East/ })).toBeChecked({
    timeout: 20_000,
  });
});

test("a page that needs signing in, or can't be read, asks for a screenshot or PDF instead", async ({ page }) => {
  test.setTimeout(120_000);
  await setUp(page, "meera");

  // An order page sends you to sign in (followed through its redirect).
  await readLink(page, "https://www.amazon.in/gp/your-account/order-details?orderID=402-login");
  const order = page.getByRole("article", { name: "amazon.in" });
  await expect(order.getByRole("status")).toHaveText(/^This page needs you to be signed in/, { timeout: 20_000 });

  // A sign-in page without a password box, as AI recognises it.
  await readLink(page, "https://shop.example.in/account/otp-login");
  await expect(page.getByRole("article", { name: "shop.example.in" }).getByRole("status")).toHaveText(/^This page needs you to be signed in/, { timeout: 20_000 });

  // Blocked, a PDF, and a page built only in the browser.
  for (const [link, site] of [
    ["https://news.example.in/blocked-article", "news.example.in"],
    ["https://docs.example.in/policy.pdf", "docs.example.in"],
    ["https://app.example.in/empty-app", "app.example.in"],
  ]) {
    await readLink(page, link);
    await expect(page.getByRole("article", { name: site }).getByRole("status")).toHaveText(/^Calendy couldn’t read this page/, { timeout: 20_000 });
  }

  // The screenshot goes through the usual photo path, and the link's card goes.
  await order.getByRole("button", { name: "Add a screenshot or PDF" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a photo or file" });
  await expect(sheet.getByLabel("Or paste a link")).toHaveCount(0);
  await sheet.getByLabel("Choose a file").setInputFiles(photo("amazon-order-screenshot.png"));
  await sheet.getByRole("button", { name: "Read it" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("article", { name: "Bill from Croma" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("article", { name: "amazon.in" })).toHaveCount(0);
});

test("links to internal addresses, other kinds of address and oversized pages are refused", async ({ page }) => {
  test.setTimeout(120_000);
  await setUp(page, "dev");

  // Refused straight away, in the sheet.
  for (const [link, says] of [
    ["http://127.0.0.1:3000/admin", "private or local address"],
    ["http://localhost/settings", "private or local address"],
    ["http://169.254.169.254/latest/meta-data/", "private or local address"],
    ["http://[::1]/", "private or local address"],
    ["http://printer.local/", "private or local address"],
    ["ftp://files.example.in/bill.pdf", "links that start with http or https"],
    ["file:///etc/passwd", "links that start with http or https"],
    ["https://asha:secret@example.in/", "password"],
  ]) {
    const sheet = await pasteLink(page, link);
    await expect(sheet.getByRole("alert")).toContainText(says);
    await sheet.getByRole("button", { name: "Cancel" }).click();
    await expect(sheet).toBeHidden();
  }
  await page.goto("/review");
  await expect(page.getByText("Nothing to review")).toBeVisible();

  // A public address that redirects to a private one is stopped at the redirect.
  await readLink(page, "https://short.example.in/to-internal");
  await expect(page.getByRole("article", { name: "short.example.in" }).getByRole("status")).toHaveText(/^Calendy can’t open that address/, { timeout: 20_000 });

  // A page over the size limit.
  await readLink(page, "https://big.example.in/huge-page");
  await expect(page.getByRole("article", { name: "big.example.in" }).getByRole("status")).toHaveText(/^This page is too big to read/, { timeout: 20_000 });
});
