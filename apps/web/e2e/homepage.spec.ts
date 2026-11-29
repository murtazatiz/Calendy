import { expect, test } from "@playwright/test";

// Issue #29: the homepage's live demos keep working (example data, nothing is saved).

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the hero's Today card filters by Household and ticks things off", async ({ page }) => {
  const today = page.getByRole("region", { name: "Example: Today in Calendy" });
  await expect(today.getByText("Electricity bill · ₹2,340")).toBeVisible();

  await today.getByRole("button", { name: "Home", exact: true }).click();
  await expect(today.getByText("Electricity bill · ₹2,340")).toHaveCount(0);
  await expect(today.getByText("Water the plants")).toBeVisible();

  await today.getByRole("button", { name: "All", exact: true }).click();
  await today.getByRole("button", { name: "Mark Water the plants Done" }).click();
  await expect(page.getByText("Water the plants marked Done")).toBeVisible();
  await expect(today.getByRole("button", { name: "Undo Water the plants" })).toBeVisible();
});

test("the phone notification's Done button updates Today", async ({ page }) => {
  const hero = page.getByRole("region", { name: "Example: Today in Calendy" });
  await hero.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByText("Dentist marked Done")).toBeVisible();
  await expect(hero.getByRole("button", { name: "Undo Dentist · 5:30 pm" })).toBeVisible();
});

test("the bill-reading demo reads, switches provider, and approves only ticked lines", async ({ page }) => {
  const demo = page.locator("#how-it-works");
  await demo.scrollIntoViewIfNeeded();
  await demo.getByRole("radio", { name: "Gemini" }).click();
  await expect(demo.getByText("Gemini is reading the bill…")).toBeVisible();
  await expect(demo.getByRole("checkbox", { name: "Warranty ends 13-06-2027" })).toBeVisible({ timeout: 5000 });

  await demo.getByRole("checkbox", { name: "First service · in 6 months" }).click();
  await demo.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Saved 2 things to Home")).toBeVisible();
  await expect(demo.getByText("Saved to Home.", { exact: false })).toBeVisible();
});

test("My Stuff search finds words printed on a bill", async ({ page }) => {
  const myStuff = page.getByRole("region", { name: "Example: My Stuff" });
  const search = myStuff.getByPlaceholder("Search text printed on a bill, e.g. 42,990");
  await search.scrollIntoViewIfNeeded();
  await search.fill("42,990");
  await expect(myStuff.getByText("Split AC")).toBeVisible();
  await expect(myStuff.getByText("Passport")).toHaveCount(0);
});

test("FAQ answers open and close", async ({ page }) => {
  const question = page.getByRole("button", { name: "Will you email me?" });
  await question.scrollIntoViewIfNeeded();
  await expect(question).toHaveAttribute("aria-expanded", "false");
  await question.click();
  await expect(question).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("Only to send your sign-in link.", { exact: false })).toBeVisible();
});
