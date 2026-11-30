import { expect, type Locator, type Page } from "@playwright/test";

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

/** Welcome screen, then the Household step: creates their Household and lands on Today. */
export async function setUpPerson(page: Page, name: string, username: string, household = "Home") {
  await completeWelcome(page, name, username);
  await expect(page).toHaveURL(/\/start$/);
  await page.getByLabel("Name your Household").fill(household);
  await page.getByRole("button", { name: "Create Household" }).click();
  await expect(page).toHaveURL(/\/today$/);
}

/** A date `offset` days from today in India, as a date field takes it ("2026-11-30"). */
export function dayFromToday(offset: number): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

export interface NewReminder {
  title: string;
  category?: string;
  date?: string;
  time?: string;
  /** Switch Important on or off, if it differs from the Category's default. */
  important?: boolean;
  forWhom?: string;
  isPrivate?: boolean;
}

/** Adds a Reminder through the "Add Reminder" sheet. */
export async function addReminder(page: Page, r: NewReminder) {
  await page.getByRole("button", { name: "Add Reminder" }).click();
  const sheet = page.getByRole("dialog", { name: "New Reminder" });
  await sheet.getByLabel("What is it?").fill(r.title);
  if (r.category) await pickCategory(page, r.category);
  if (r.date) await sheet.getByLabel("Date", { exact: true }).fill(r.date);
  if (r.time) await sheet.getByLabel(/^Time/).fill(r.time);
  if (r.important !== undefined) {
    const toggle = sheet.getByRole("switch", { name: "Important" });
    if ((await toggle.getAttribute("aria-checked")) !== String(r.important)) await toggle.click();
  }
  if (r.forWhom) await sheet.getByLabel("Who’s it for?").selectOption({ label: r.forWhom });
  if (r.isPrivate) await sheet.getByRole("switch", { name: "Private" }).click();
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet).toBeHidden();
}

export async function pickCategory(page: Page, label: string) {
  // The radio button itself is visually hidden; people tap its chip (the label).
  const radio = page.getByRole("radio", { name: label, exact: true });
  await page.getByRole("dialog").locator("label", { has: radio }).click();
  await expect(page.getByRole("dialog").getByRole("radio", { name: label, exact: true })).toBeChecked();
}

/** One of Today's groups, e.g. "Needs attention". */
export function group(page: Page, name: string) {
  return page.getByRole("region", { name: new RegExp(`^${name}`) });
}

/** A Reminder's tile, found by its title. */
export function tile(scope: Page | Locator, title: string) {
  const page = "keyboard" in scope ? scope : scope.page();
  return scope.getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
}
