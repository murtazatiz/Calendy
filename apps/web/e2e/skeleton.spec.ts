import { expect, test } from "@playwright/test";
import { completeWelcome, errorMessage, latestEmailTo, newPerson, setUpPerson, signInLinkIn, signInWithCode } from "./support";

// Issue #2: sign in, pick a Username and colour, create a Household (#5), see an empty Today.

test("a new person signs in with the emailed code, sets themselves up, and lands on an empty Today", async ({
  page,
}) => {
  const asha = newPerson("asha");

  await page.goto("/");
  await expect(page.getByText("Invite-only for now.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Sign in" }).first().click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await signInWithCode(page, asha.email);
  await completeWelcome(page, "Asha", asha.username);

  // No Household is made for them: they choose to create one (D-071).
  await expect(page).toHaveURL(/\/start$/);
  await page.goto("/today");
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole("heading", { name: "Your Household" })).toBeVisible();
  await page.getByLabel("Name your Household").fill("Home");
  await page.getByRole("button", { name: "Create Household" }).click();

  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expect(page.getByText("Nothing for today yet, Asha.")).toBeVisible();
  await expect(page.getByTestId("day-heading")).toHaveText(
    /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{1,2} [A-Z][a-z]+$/,
  );

  // Still signed in after a reload, and the welcome screen isn't shown again.
  await page.reload();
  await expect(page.getByText("Nothing for today yet, Asha.")).toBeVisible();
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/today$/);

  // Signing out (in Settings) goes home, and Today is closed to signed-out visitors.
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Sign out of Calendy" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/today");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("the button in the sign-in email signs in on this computer", async ({ page }) => {
  const ravi = newPerson("ravi");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(ravi.email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  await page.goto(signInLinkIn(await latestEmailTo(ravi.email)));
  await expect(page).toHaveURL(/\/welcome$/);
});

test("a used sign-in button explains itself instead of failing silently", async ({ page }) => {
  const meera = newPerson("meera");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(meera.email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  const link = signInLinkIn(await latestEmailTo(meera.email));

  await page.goto(link);
  await expect(page).toHaveURL(/\/welcome$/);
  await page.context().clearCookies();
  await page.goto(link);
  await expect(page).toHaveURL(/\/sign-in\?link=expired$/);
  await expect(errorMessage(page)).toHaveText(/expired or was already used/);
});

test("a wrong code is refused with a clear message", async ({ page }) => {
  const dev = newPerson("dev");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(dev.email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await latestEmailTo(dev.email);
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(errorMessage(page)).toHaveText("That code didn’t work. Check it, or ask for a new one.");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("Usernames must be well formed and nobody else's", async ({ page, browser }) => {
  const first = newPerson("kiran");
  await signInWithCode(page, first.email);
  await completeWelcome(page, "Kiran", first.username);
  await expect(page).toHaveURL(/\/start$/);

  const second = await browser.newPage();
  const late = newPerson("lata");
  await signInWithCode(second, late.email);
  await expect(second).toHaveURL(/\/welcome$/);
  const username = second.getByLabel("Username");

  await username.fill("9lives");
  await expect(second.getByText("Start with a letter.")).toBeVisible();
  await username.fill("ab");
  await expect(second.getByText("Use at least 3 characters.")).toBeVisible();
  await username.fill(first.username.toUpperCase());
  await expect(second.getByText("That Username is taken. Try another.")).toBeVisible();
  await second.close();
});

test("one person can stay signed in on two devices at once", async ({ browser }) => {
  const sam = newPerson("sam");
  const laptop = await browser.newPage();
  await signInWithCode(laptop, sam.email);
  await setUpPerson(laptop, "Sam", sam.username);
  await expect(laptop.getByText("Nothing for today yet, Sam.")).toBeVisible();

  const phone = await (await browser.newContext()).newPage();
  await signInWithCode(phone, sam.email);
  await expect(phone).toHaveURL(/\/today$/);

  await laptop.reload();
  await expect(laptop.getByText("Nothing for today yet, Sam.")).toBeVisible();
  await phone.context().close();
  await laptop.close();
});

test("Continue with Google hands over to Google through Calendy's sign-in service", async ({ page }) => {
  await page.goto("/sign-in");
  const handover = page.waitForRequest((r) => r.url().includes("/auth/v1/authorize?provider=google"));
  await page.getByRole("button", { name: "Continue with Google" }).click();
  const request = await handover;
  expect(new URL(request.url()).searchParams.get("redirect_to")).toMatch(/\/auth\/callback\?next=\/today$/);
});

test("the return page explains a missing or cancelled sign-in", async ({ page }) => {
  await page.goto("/auth/callback");
  await expect(page).toHaveURL(/\/sign-in\?link=expired$/);
  await page.goto("/auth/callback?error=access_denied");
  await expect(page).toHaveURL(/\/sign-in\?google=failed$/);
  await expect(page.locator('p[role="alert"]')).toHaveText("Google sign-in didn’t finish. Try again, or use your email.");
});
