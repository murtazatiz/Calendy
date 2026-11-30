import { type Browser, expect, type Page, test } from "@playwright/test";
import { completeWelcome, errorMessage, newPerson, setUpPerson, signInWithCode } from "./support";

// Issue #5: create a Household, ask people to join by Username or email, accept or decline,
// and belong to several.

async function signUp(browser: Browser, prefix: string, name: string): Promise<{ page: Page; username: string; email: string }> {
  const person = newPerson(prefix);
  const page = await (await browser.newContext()).newPage();
  await signInWithCode(page, person.email);
  await completeWelcome(page, name, person.username);
  await expect(page).toHaveURL(/\/start$/);
  return { page, ...person };
}

test("a Member asks people to join; one accepts, one declines, and nobody joins without saying yes", async ({ browser }) => {
  const ravi = await signUp(browser, "ravi", "Ravi");
  const meera = await signUp(browser, "meera", "Meera");

  const asha = newPerson("asha");
  const page = await (await browser.newContext()).newPage();
  await signInWithCode(page, asha.email);
  await setUpPerson(page, "Asha", asha.username, "Home");

  await page.getByRole("link", { name: "Household" }).click();
  const home = page.getByRole("region", { name: "Home" });
  await expect(home.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(home.getByText("Created by you")).toBeVisible();
  await expect(home.getByText("1 Member", { exact: true })).toBeVisible();

  const ask = home.getByLabel("Add someone already on Calendy");
  await ask.fill("nobody_here");
  await home.getByRole("button", { name: "Ask to join" }).click();
  await expect(errorMessage(page)).toHaveText(/Nobody on Calendy has that Username or email/);

  await ask.fill(`@${ravi.username}`);
  await home.getByRole("button", { name: "Ask to join" }).click();
  await expect(home.getByRole("status")).toHaveText(`Asked @${ravi.username} to join Home. They’ll see it next time they open Calendy.`);
  await ask.fill(meera.email.toUpperCase());
  await home.getByRole("button", { name: "Ask to join" }).click();
  await expect(home.getByRole("status")).toContainText("Asked");
  await expect(home.getByText("hasn’t answered yet")).toHaveCount(2);

  // Ravi sees the request on his Household step, and joins.
  await ravi.page.reload();
  await expect(ravi.page.getByText(`Asha (@${asha.username}) asked you to join Home.`)).toBeVisible();
  await ravi.page.getByRole("button", { name: "Join Home" }).click();
  await expect(ravi.page).toHaveURL(/\/today$/);
  await ravi.page.getByRole("link", { name: "Household" }).click();
  await expect(ravi.page.getByRole("region", { name: "Home" }).getByText("2 Members")).toBeVisible();
  await expect(ravi.page.getByText("Created by Asha")).toBeVisible();

  // He can still start his own, and then belongs to both (D-062, D-066).
  const own = ravi.page.getByRole("region", { name: "Start your own Household" });
  await own.getByLabel("Name your Household").fill("Ravi’s flat");
  await own.getByRole("button", { name: "Create Household" }).click();
  await expect(ravi.page.getByRole("heading", { name: "Your Households" })).toBeVisible();
  await expect(ravi.page.getByRole("region", { name: "Ravi’s flat" }).getByText("Created by you")).toBeVisible();
  await expect(ravi.page.getByRole("region", { name: "Home" }).getByText("2 Members")).toBeVisible();

  // Meera says no thanks, and starts her own instead.
  await meera.page.reload();
  await meera.page.getByRole("button", { name: "No thanks" }).click();
  await expect(meera.page.getByText("asked you to join")).toBeHidden();
  await meera.page.getByRole("button", { name: "Create Household" }).click();
  await expect(meera.page).toHaveURL(/\/today$/);

  // Asha's Household has Ravi and nobody else; his own Household didn't change hers.
  await page.reload();
  await expect(home.getByText("2 Members")).toBeVisible();
  await expect(home.getByText(`@${ravi.username}`)).toBeVisible();
  await expect(home.getByText("hasn’t answered yet")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Ravi’s flat" })).toHaveCount(0);
  await expect(page.getByText("Meera")).toHaveCount(0);

  // Asking again says so plainly.
  await ask.fill(ravi.username);
  await home.getByRole("button", { name: "Ask to join" }).click();
  await expect(home.getByRole("status")).toHaveText(`${ravi.username} is already in Home.`);

  for (const p of [page, ravi.page, meera.page]) await p.context().close();
});
