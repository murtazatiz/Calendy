// Reminder rules: what "today" is for a person, in their own time zone (D-026).
// Everything that decides whether a Reminder is due, Overdue or Carried over starts here.

export interface LocalDate {
  year: number;
  /** 1 to 12 */
  month: number;
  /** 1 to 31 */
  day: number;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** The calendar date it is at `now` for someone in `timeZone` (an IANA name such as "Asia/Kolkata"). */
export function localDateIn(now: Date, timeZone: string): LocalDate {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const year = part("year");
  const month = part("month");
  const day = part("day");
  // Weekday from the calendar date itself, so it never depends on the device's locale.
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month, day, weekday };
}

/** "Sunday, 29 November": the heading above Today. */
export function formatDayHeading(date: LocalDate): string {
  return `${WEEKDAYS[date.weekday]}, ${date.day} ${MONTHS[date.month - 1]}`;
}

/** The device's own time zone, falling back to India's (D-026: India first). */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  } catch {
    return "Asia/Kolkata";
  }
}
