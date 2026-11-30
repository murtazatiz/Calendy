import { expect, test } from "@playwright/test";
import { completeWelcome, newPerson, setUpPerson, signInWithCode, storedAiKey } from "./support";

// Issue #20: your own AI key. Local runs use pretend providers: keys containing "good" work.

test("an AI key is checked, kept encrypted, never shown or sent back, and can be replaced or removed", async ({ page }) => {
  const kai = newPerson("kai");
  await signInWithCode(page, kai.email);
  await setUpPerson(page, "Kai", kai.username);
  const bodies: string[] = [];
  page.on("response", async (r) => bodies.push(await r.text().catch(() => "")));

  await page.getByRole("link", { name: "Settings" }).click();
  const ai = page.getByRole("region", { name: "AI" });
  await ai.getByLabel("Your Claude key").fill("sk-ant-this-one-is-wrong-0000");
  await ai.getByRole("button", { name: "Save key" }).click();
  await expect(ai.getByRole("alert")).toHaveText(/^That key didn’t work with Claude\./);

  const key = `sk-ant-good-${kai.username}-abcdef`;
  await ai.getByLabel("Your Claude key").fill(key);
  await ai.getByRole("button", { name: "Save key" }).click();
  await expect(ai.getByRole("status")).toHaveText("Saved. Calendy will never show this key again.");
  await expect(ai).toContainText("Your Claude key is saved");

  // Not in the page, not in anything the server sent back, and not stored as typed.
  await page.reload();
  expect(await page.content()).not.toContain(key);
  expect(bodies.some((b) => b.includes(key))).toBe(false);
  const stored = await storedAiKey(kai.username);
  expect(stored).toBeTruthy();
  expect(stored).not.toContain(key);

  // Replace with a ChatGPT key, then remove it.
  await ai.getByRole("button", { name: "Replace key" }).click();
  await ai.locator("label", { hasText: "ChatGPT" }).click();
  await ai.getByLabel("Your ChatGPT key").fill(`sk-good-openai-${kai.username}-123456`);
  await ai.getByRole("button", { name: "Save key" }).click();
  await expect(ai).toContainText("Your ChatGPT key is saved");
  await ai.getByRole("button", { name: "Remove key" }).click();
  await expect(ai.getByRole("status")).toHaveText("Removed. Calendy no longer has your key.");
  expect(await storedAiKey(kai.username)).toBeNull();
});

test("a key shared with a Household gives its Members AI, until it's unshared", async ({ browser }) => {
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

  await ashaPage.goto("/settings");
  const ai = ashaPage.getByRole("region", { name: "AI" });
  await ai.getByLabel("Your Claude key").fill(`sk-ant-good-${asha.username}-share`);
  await ai.getByRole("button", { name: "Save key" }).click();
  await ai.getByLabel("Share your key with").selectOption({ label: "Home" });
  await expect(ai.getByRole("status")).toHaveText("Shared.");

  await raviPage.goto("/settings");
  await expect(raviPage.getByRole("region", { name: "AI" })).toContainText("Asha shares a Claude key with Home: AI works for you there.");

  await ai.getByLabel("Share your key with").selectOption({ label: "Nobody" });
  await expect(ai.getByRole("status")).toHaveText("No longer shared.");
  await raviPage.reload();
  await expect(raviPage.getByRole("region", { name: "AI" })).not.toContainText("shares a Claude key");

  await ashaPage.context().close();
  await raviPage.context().close();
});
