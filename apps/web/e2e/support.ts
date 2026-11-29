import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

interface Email {
  subject: string;
  text: string;
  html: string;
}

/** The newest email sent to `address`, from the local Supabase test inbox (Mailpit). */
export async function latestEmailTo(address: string): Promise<Email> {
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`);
        const body = (await res.json()) as { messages: { ID: string }[] };
        id = body.messages[0]?.ID;
        return id;
      },
      { message: `an email to ${address}`, timeout: 15_000 },
    )
    .toBeTruthy();
  const res = await fetch(`${MAILPIT}/api/v1/message/${id}`);
  const message = (await res.json()) as { Subject: string; Text: string; HTML: string };
  return { subject: message.Subject, text: message.Text, html: message.HTML };
}

export function codeIn(email: Email): string {
  const match = email.subject.match(/\b(\d{6})\b/);
  if (!match) throw new Error(`No 6-digit code in "${email.subject}"`);
  return match[1];
}

export function signInLinkIn(email: Email): string {
  const match = email.html.match(/href="([^"]*\/auth\/confirm[^"]*)"/);
  if (!match) throw new Error("No sign-in link in the email");
  return match[1].replace(/&amp;/g, "&");
}

/** A fresh email address and Username, unique per test run. */
export function newPerson(prefix: string) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return { email: `${prefix}.${id}@example.com`, username: `${prefix}_${id}`.slice(0, 20) };
}

/** Asks for a sign-in code on the sign-in screen and types it in. */
export async function signInWithCode(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByLabel("6-digit code").fill(codeIn(await latestEmailTo(email)));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** Fills in the welcome screen. */
export async function completeWelcome(page: Page, name: string, username: string, colour = "Leaf") {
  await expect(page).toHaveURL(/\/welcome$/);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Username").fill(username);
  await expect(page.getByText(`@${username} is free.`)).toBeVisible();
  // The radio button itself is visually hidden; people tap the colour circle (its label).
  const choice = page.getByRole("radio", { name: colour });
  await page.locator("label", { has: choice }).click();
  await expect(choice).toBeChecked();
  await page.getByRole("button", { name: "Continue" }).click();
}

/** The page's own error message (Next.js also adds an empty, hidden "alert" for screen readers). */
export function errorMessage(page: Page) {
  return page.locator('p[role="alert"]');
}
