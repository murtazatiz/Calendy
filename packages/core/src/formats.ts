// Indian formats (D-026, D-053): rupee amounts written with lakhs (₹1,23,456.50), dates written
// day first (15/12/2026), and digits in Indian scripts (१५/१२/२०२६). Used to read what AI found
// on a bill, and to show amounts back the way people in India write them.

/** The first code point of "0" in each script whose digits Indian documents use. */
const DIGIT_ZEROS = [
  0x0966, // Devanagari: Hindi, Marathi, Nepali
  0x09e6, // Bengali and Assamese
  0x0a66, // Gurmukhi: Punjabi
  0x0ae6, // Gujarati
  0x0b66, // Odia
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
  0x0660, // Arabic-Indic
  0x06f0, // Extended Arabic-Indic: Urdu
];

/** Turns digits in any Indian script into 0 to 9; everything else stays as it is. */
export function normaliseDigits(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    const zero = DIGIT_ZEROS.find((z) => cp >= z && cp <= z + 9);
    out += zero === undefined ? ch : String(cp - zero);
  }
  return out;
}

export const AMOUNT_MAX = 9_999_999_999;

/**
 * An amount as printed on a bill, such as "₹2,340.50", "Rs. 1,23,456/-" or "₹१,८४५", or a plain
 * number. Null when it isn't one amount of money.
 */
export function parseAmount(input: unknown): number | null {
  let value: number;
  if (typeof input === "number") value = input;
  else if (typeof input === "string") {
    const bare = normaliseDigits(input)
      .replace(/\b(rs|inr|usd|eur|gbp|aed)\b\.?/gi, "")
      .replace(/[₹$€£]|\/-|\s|,/g, "");
    if (!/^\d+(\.\d+)?$/.test(bare)) return null;
    value = Number(bare);
  } else return null;
  if (!Number.isFinite(value) || value < 0 || value > AMOUNT_MAX) return null;
  return Math.round(value * 100) / 100;
}

const SYMBOLS: [RegExp, string][] = [
  [/₹|\brs\b|\binr\b/i, "INR"],
  [/\$|\busd\b/i, "USD"],
  [/€|\beur\b/i, "EUR"],
  [/£|\bgbp\b/i, "GBP"],
  [/\baed\b/i, "AED"],
];

/** The currency of an amount: as stated, from its symbol, or rupees (D-026). */
export function amountCurrency(printed: unknown, stated?: unknown): string {
  if (typeof stated === "string" && /^[A-Za-z]{3}$/.test(stated.trim())) return stated.trim().toUpperCase();
  if (typeof printed === "string") for (const [symbol, code] of SYMBOLS) if (symbol.test(printed)) return code;
  return "INR";
}

/** "₹2,340", "₹1,23,456.50": an amount the way it's written in India. */
export function formatAmount(amount: number, currency = "INR"): string {
  const pennies = Math.round(amount * 100) % 100 !== 0;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: pennies ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(pennies ? 2 : 0)}`;
  }
}

/** "₹" for INR, "$" for USD: the symbol to show beside an amount field. */
export function currencySymbol(currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency }).formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
}

/** An amount for a form field: "2340" or "2340.50", no symbols or commas. */
export function amountText(amount: number | null): string {
  if (amount === null) return "";
  return Math.round(amount * 100) % 100 ? amount.toFixed(2) : String(Math.round(amount));
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoIfReal(y: number, m: number, d: number): string {
  const date = new Date(Date.UTC(y, m - 1, d));
  const real = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return real && y >= 2000 && y <= 2200 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "";
}

const fullYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));
const monthNumber = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

/**
 * A date as "YYYY-MM-DD", read from how documents write it: "2026-12-15", "15/12/2026",
 * "15-12-26", "15.12.2026" (day first, as in India), "15 Dec 2026", "December 15, 2026", or in
 * Indian-script digits. Empty when it isn't a real date.
 */
export function readDate(input: unknown): string {
  if (typeof input !== "string") return "";
  const s = normaliseDigits(input).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return isoIfReal(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(s);
  if (m) return isoIfReal(fullYear(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{1,2})(?:st|nd|rd|th)?[\s/-]*([A-Za-z]{3,9})\.?[\s/,-]*(\d{4}|\d{2})$/.exec(s);
  if (m && monthNumber(m[2])) return isoIfReal(fullYear(m[3]), monthNumber(m[2]), Number(m[1]));
  m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(s);
  if (m && monthNumber(m[1])) return isoIfReal(Number(m[3]), monthNumber(m[1]), Number(m[2]));
  return "";
}
