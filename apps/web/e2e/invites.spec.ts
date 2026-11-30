import { expect, test } from "@playwright/test";
import { codeIn, completeWelcome, errorMessage, latestEmailTo, makeAdmin, newPerson, setUpPerson, signInWithCode } from "./support";

// Issue #4: only people with an invite link from the Admin can set up an account.

test("without an invite, signing in sets nothing up and explains why", async ({ page }) => {
  const stranger = newPerson("stranger");
  await signInWithCode(page, stranger.email, { invited: false });
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole("heading", { name: "Calendy is invite-only for now" })).toBeVisible();
  await expect(errorMessage(page)).toHaveText("Calendy is invite-only for now. If someone invited you, open the link they sent you.");
  await expect(page.getByLabel("Your name")).toHaveCount(0);
  await page.goto("/today");
  await expect(page).toHaveURL(/\/welcome$/);
});

test("a broken invite link explains itself", async ({ page }) => {
  await page.goto("/invite/not-a-real-link");
  await expect(page).toHaveURL(/\/sign-in\?invite=unknown$/);
  await expect(errorMessage(page)).toHaveText(/isn’t right/);
});

test("the Admin creates, copies and cancels invite links, and each works once", async ({ browser }) => {
  // The Admin.
  const owner = newPerson("owner");
  const adminContext = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  const admin = await adminContext.newPage();
  await signInWithCode(admin, owner.email);
  await setUpPerson(admin, "Owner", owner.username);
  await expect(admin.getByRole("link", { name: "Admin" })).toHaveCount(0);
  await makeAdmin(owner.username);
  await admin.reload();
  await admin.getByRole("link", { name: "Admin" }).click();
  await expect(admin.getByRole("heading", { name: "Admin", exact: true })).toBeVisible();

  await admin.getByRole("button", { name: "Create invite link" }).click();
  const linkField = admin.getByLabel("New invite link");
  await expect(linkField).toHaveValue(/\/invite\/[A-Za-z0-9_-]{24}$/);
  const link = await linkField.inputValue();
  await admin.getByRole("button", { name: "Copy link" }).click();
  await expect(admin.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await admin.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await expect(admin.getByRole("link", { name: "Share on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
  await expect(admin.getByText(/^Waiting · works for [67] days more$/)).toBeVisible();

  // Neha opens it, signs in and sets up her account.
  const neha = newPerson("neha");
  const nehaPage = await (await browser.newContext()).newPage();
  await nehaPage.goto(link);
  await expect(nehaPage).toHaveURL(/\/sign-in\?invited=1$/);
  await expect(nehaPage.getByRole("status")).toContainText("You’re invited.");
  await nehaPage.getByLabel("Email address").fill(neha.email);
  await nehaPage.getByRole("button", { name: "Email me a code" }).click();
  await nehaPage.getByLabel("6-digit code").fill(codeIn(await latestEmailTo(neha.email)));
  await nehaPage.getByRole("button", { name: "Sign in", exact: true }).click();
  await completeWelcome(nehaPage, "Neha", neha.username);
  await expect(nehaPage).toHaveURL(/\/start$/);

  // The Admin sees it used; nobody else can use it again.
  await admin.reload();
  await expect(admin.getByText(`Used by Neha (@${neha.username})`)).toBeVisible();
  const late = await (await browser.newContext()).newPage();
  await late.goto(link);
  await expect(late).toHaveURL(/\/sign-in\?invite=used$/);
  await expect(errorMessage(late)).toHaveText(/already been used/);

  // A cancelled link stops working.
  await admin.getByRole("button", { name: "Create invite link" }).click();
  await expect(linkField).not.toHaveValue(link);
  const second = await linkField.inputValue();
  await admin.getByRole("button", { name: "Cancel link" }).click();
  await expect(admin.getByText("Cancelled")).toBeVisible();
  await late.goto(second);
  await expect(errorMessage(late)).toHaveText(/was cancelled/);

  // Only the Admin has the Admin page.
  await nehaPage.goto("/admin");
  await expect(nehaPage.getByText("This page could not be found.")).toBeVisible();

  for (const p of [admin, nehaPage, late]) await p.context().close();
});
