import { expect, test } from "@playwright/test";
import { addReminder, completeWelcome, newPerson, setUpPerson, signInWithCode, tile } from "./support";

// Issue #8: Labels like "Dad", seen only by the person who set them.

test("a Label replaces a name everywhere for its owner, and nobody else sees it", async ({ browser }) => {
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

  // Asha calls Ravi "Hubby".
  await ashaPage.reload();
  await ashaPage.getByRole("button", { name: "Set your Label for Ravi" }).click();
  await ashaPage.getByLabel("What do you call Ravi?").fill("Hubby");
  await ashaPage.getByRole("button", { name: "Save" }).click();
  const row = ashaPage.getByRole("listitem").filter({ hasText: `@${ravi.username}` });
  await expect(row).toContainText("Hubby");
  await expect(row).toContainText(`Ravi · @${ravi.username}`);

  await ashaPage.goto("/today");
  await addReminder(ashaPage, { title: "Pay the plumber", forWhom: "Hubby (Ravi)" });
  await expect(tile(ashaPage, "Pay the plumber")).toContainText("You → Hubby");

  // Ravi never sees it.
  await raviPage.reload();
  await expect(tile(raviPage, "Pay the plumber")).toContainText("Asha → You");
  await raviPage.goto("/household");
  await expect(raviPage.getByText("Hubby")).toHaveCount(0);

  // Removing it brings the name back.
  await ashaPage.goto("/household");
  await ashaPage.getByRole("button", { name: "Change your Label for Ravi" }).click();
  await ashaPage.getByRole("button", { name: "Remove" }).click();
  await expect(ashaPage.getByText("Hubby")).toHaveCount(0);
  await ashaPage.goto("/today");
  await expect(tile(ashaPage, "Pay the plumber")).toContainText("You → Ravi");

  await ashaPage.context().close();
  await raviPage.context().close();
});
