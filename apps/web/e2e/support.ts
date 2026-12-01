import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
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

/** The local Supabase's address and its service key (a standard local-only key). */
let local: { url: string; key: string } | undefined;
function localSupabase() {
  if (!local) {
    let root = process.cwd();
    while (!existsSync(join(root, "supabase", "config.jsonc")) && dirname(root) !== root) root = dirname(root);
    const status = JSON.parse(
      execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
    ) as { API_URL: string; SECRET_KEY: string };
    local = { url: status.API_URL, key: status.SECRET_KEY };
  }
  return local;
}

async function asService(path: string, init: RequestInit = {}) {
  const { url, key } = localSupabase();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=representation", ...init.headers },
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

/** A fresh invite link's secret, as if the Admin had made one (issue #4). */
export async function newInviteToken(): Promise<string> {
  return (await asService("rpc/issue_invite", { method: "POST", body: JSON.stringify({ by_person: null }) })) as string;
}

/** Makes someone Calendy's Admin. */
export async function makeAdmin(username: string) {
  const [person] = (await asService(`profiles?username=eq.${username}&select=id`)) as { id: string }[];
  await asService("admins", { method: "POST", body: JSON.stringify({ person_id: person.id }) });
}

/**
 * Asks for a sign-in code on the sign-in screen and types it in. New people open an
 * invite link first (issue #4), unless `invited` is false.
 */
export async function signInWithCode(page: Page, email: string, { invited = true } = {}) {
  if (invited) await page.goto(`/invite/${await newInviteToken()}`);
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
  repeat?: { every: number; unit: "day" | "week" | "month" | "year"; fromLastDone?: boolean };
  /** Medicines: the dose, each time of day, doses left, and a Course in days. */
  medicine?: { dose?: string; times: string[]; stock?: number; courseDays?: number };
}

/** Adds a Reminder through the "Add Reminder" sheet. */
export async function addReminder(page: Page, r: NewReminder) {
  await page.getByRole("button", { name: "Add Reminder" }).click();
  const sheet = page.getByRole("dialog", { name: "New Reminder" });
  await sheet.getByLabel("What is it?").fill(r.title);
  if (r.category) await pickCategory(page, r.category);
  if (r.date) await sheet.getByLabel("Date", { exact: true }).fill(r.date);
  if (r.time) await sheet.getByLabel(/^Time/).filter({ visible: true }).fill(r.time);
  if (r.important !== undefined) {
    const toggle = sheet.getByRole("switch", { name: "Important" });
    if ((await toggle.getAttribute("aria-checked")) !== String(r.important)) await toggle.click();
  }
  if (r.repeat) {
    await sheet.getByRole("switch", { name: "Repeats" }).click();
    await sheet.getByLabel("Every", { exact: true }).fill(String(r.repeat.every));
    await sheet.getByLabel("Unit").selectOption(r.repeat.unit);
    if (r.repeat.fromLastDone !== undefined) {
      await sheet.getByRole("radio", { name: r.repeat.fromLastDone ? /When it was last done/ : /The calendar/ }).check();
    }
  }
  if (r.medicine) {
    if (r.medicine.dose) await sheet.getByLabel(/^Dose/).first().fill(r.medicine.dose);
    for (const [i, time] of r.medicine.times.entries()) {
      if (i > 0) await sheet.getByRole("button", { name: "Add another time" }).click();
      await sheet.getByLabel(`Dose ${i + 1} time`).fill(time);
    }
    if (r.medicine.stock !== undefined) await sheet.getByLabel(/^Doses left/).fill(String(r.medicine.stock));
    if (r.medicine.courseDays !== undefined) await sheet.getByLabel(/^Course/).fill(String(r.medicine.courseDays));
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

/** How a day is written in headings, e.g. "Monday, 30 November", `offset` days from today in India. */
export function dayName(offset: number): string {
  const date = new Date(`${dayFromToday(offset)}T12:00:00Z`);
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  const rest = date.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  return `${weekday}, ${rest}`;
}

/** A Reminder's id, found by its (unique) title. */
export async function reminderIdOf(title: string): Promise<string> {
  const rows = (await asService(`reminders?title=eq.${encodeURIComponent(title)}&select=id`)) as { id: string }[];
  if (rows.length !== 1) throw new Error(`Expected one Reminder called ${title}, found ${rows.length}`);
  return rows[0].id;
}

/** Runs the Alert sender as if it were `now`, for one Reminder, with a pretend sender. */
export async function runAlerts(now: string, reminderId: string): Promise<{ username: string; title: string; body: string }[]> {
  const res = await fetch(`http://localhost:3000/api/alerts/tick?fake=1&only=${reminderId}&now=${encodeURIComponent(now)}`, {
    method: "POST",
    headers: { Authorization: "Bearer local-alerts-secret" },
  });
  if (!res.ok) throw new Error(`Alert sender answered ${res.status}`);
  return ((await res.json()) as { sent: { username: string; title: string; body: string }[] }).sent;
}

/** Subjects of every email sent to `address`. */
export async function emailSubjectsTo(address: string): Promise<string[]> {
  const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`);
  const body = (await res.json()) as { messages: { Subject: string }[] };
  return body.messages.map((m) => m.Subject);
}

/** What the database holds for someone's AI key (the server's encrypted value). */
export async function storedAiKey(username: string): Promise<string | null> {
  const [person] = (await asService(`profiles?username=eq.${username}&select=id`)) as { id: string }[];
  const rows = (await asService(`ai_keys?person_id=eq.${person.id}&select=secret`)) as { secret: string }[];
  return rows[0]?.secret ?? null;
}

/** The words AI read from someone's uploaded file, as kept on its Document (issue #21). */
export async function aiTextOf(fileName: string): Promise<string | null> {
  const rows = (await asService(`documents?file_name=eq.${encodeURIComponent(fileName)}&select=ai_text&order=created_at.desc&limit=1`)) as { ai_text: string | null }[];
  return rows[0]?.ai_text ?? null;
}

/** Saves an AI key in Settings (local runs use pretend providers: keys containing "good" work). */
export async function saveAiKey(page: Page, provider: "Claude" | "ChatGPT" | "Gemini", key: string) {
  await page.goto("/settings");
  const ai = page.getByRole("region", { name: "AI" });
  const replace = ai.getByRole("button", { name: "Replace key" });
  await expect(ai.getByRole("button", { name: "Save key" }).or(replace)).toBeVisible();
  if (await replace.isVisible()) await replace.click();
  await ai.getByRole("group", { name: "Which AI" }).locator("label", { hasText: provider }).click();
  await ai.getByLabel(`Your ${provider} key`).fill(key);
  await ai.getByRole("button", { name: "Save key" }).click();
  await expect(ai).toContainText(`Your ${provider} key is saved`);
}

/** The Reminders on someone's Item, as the database holds them (issue #22). */
export async function remindersOnItem(username: string, itemName: string) {
  const [person] = (await asService(`profiles?username=eq.${username}&select=id`)) as { id: string }[];
  const [item] = (await asService(`items?created_by=eq.${person.id}&name=eq.${encodeURIComponent(itemName)}&select=id,warranty_until`)) as { id: string; warranty_until: string | null }[];
  const reminders = (await asService(`reminders?item_id=eq.${item.id}&select=title,category,due_date,repeat_kind,amount&order=title`)) as {
    title: string;
    category: string;
    due_date: string | null;
    repeat_kind: string | null;
    amount: number | null;
  }[];
  return { warrantyUntil: item.warranty_until, reminders };
}

/** The medicines someone takes, as the database holds them (issue #23). */
export async function medicinesFor(username: string) {
  const [person] = (await asService(`profiles?username=eq.${username}&select=id`)) as { id: string }[];
  return (await asService(
    `reminders?assignee_id=eq.${person.id}&category=eq.medicine&select=id,title,dose,dose_times,due_date,repeat_until,first_dose_after,notes&order=title`,
  )) as { id: string; title: string; dose: string; dose_times: string[]; due_date: string; repeat_until: string | null; first_dose_after: string | null; notes: string | null }[];
}

/** What an uploaded file was filed with, by its name (the newest such file). */
export async function filedWith(fileName: string): Promise<{ item_id: string | null; reminder_id: string | null; ai_text: string | null }> {
  const rows = (await asService(`documents?file_name=eq.${encodeURIComponent(fileName)}&select=item_id,reminder_id,ai_text&order=created_at.desc&limit=1`)) as {
    item_id: string | null;
    reminder_id: string | null;
    ai_text: string | null;
  }[];
  return rows[0];
}
