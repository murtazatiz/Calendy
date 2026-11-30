// Items and Documents (issue #18, D-011, D-022, D-039).

import { daysBetween, isoDate, type Tone } from "./reminder-rules/status";
import { localDateIn } from "./reminder-rules/today";

export const ITEM_KINDS = [
  { id: "appliance", label: "Appliance", example: "AC, fridge, washing machine" },
  { id: "gadget", label: "Gadget", example: "phone, laptop, TV" },
  { id: "vehicle", label: "Vehicle", example: "car, scooter" },
  { id: "id_document", label: "ID document", example: "passport, driving licence" },
  { id: "insurance", label: "Insurance", example: "health, car, home" },
  { id: "subscription", label: "Subscription", example: "internet, streaming, gym" },
  { id: "other", label: "Other", example: "anything else with papers or dates" },
] as const;

export type ItemKind = (typeof ITEM_KINDS)[number]["id"];

export function isItemKind(v: unknown): v is ItemKind {
  return ITEM_KINDS.some((k) => k.id === v);
}

export function itemKindLabel(kind: ItemKind): string {
  return ITEM_KINDS.find((k) => k.id === kind)?.label ?? "Other";
}

export interface ItemDraft {
  name: string;
  kind: string;
  brand: string;
  model: string;
  purchaseDate: string;
  warrantyUntil: string;
  policyNumber: string;
  notes: string;
  householdId: string;
  isPrivate: boolean;
}

export interface CleanItem {
  name: string;
  kind: ItemKind;
  brand: string | null;
  model: string | null;
  purchase_date: string | null;
  warranty_until: string | null;
  policy_number: string | null;
  notes: string | null;
  household_id: string;
  is_private: boolean;
}

export function newItemDraft(householdId: string): ItemDraft {
  return { name: "", kind: "appliance", brand: "", model: "", purchaseDate: "", warrantyUntil: "", policyNumber: "", notes: "", householdId, isPrivate: false };
}

const tidy = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max) || null;
const realDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export function checkItem(d: ItemDraft): { ok: true; value: CleanItem } | { ok: false; field: keyof ItemDraft; message: string } {
  const name = tidy(d.name, 100);
  if (!name) return { ok: false, field: "name", message: "Give it a name, like “Bedroom AC”." };
  if (!isItemKind(d.kind)) return { ok: false, field: "kind", message: "Pick what kind of thing it is." };
  for (const field of ["purchaseDate", "warrantyUntil"] as const) {
    if (d[field] && !realDate(d[field])) return { ok: false, field, message: "That date doesn’t look right." };
  }
  if (d.purchaseDate && d.warrantyUntil && d.warrantyUntil < d.purchaseDate) {
    return { ok: false, field: "warrantyUntil", message: "The warranty can’t end before it was bought." };
  }
  if (!d.householdId) return { ok: false, field: "householdId", message: "Pick a Household." };
  return {
    ok: true,
    value: {
      name,
      kind: d.kind,
      brand: tidy(d.brand, 80),
      model: tidy(d.model, 80),
      purchase_date: d.purchaseDate || null,
      warranty_until: d.warrantyUntil || null,
      policy_number: tidy(d.policyNumber, 80),
      notes: d.notes.trim().slice(0, 2000) || null,
      household_id: d.householdId,
      is_private: d.isPrivate,
    },
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "10 Mar 2027". */
export function shortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** A warranty's status for My Stuff, in words and a tone (colour always comes with words, D-047). */
export function warrantyStatus(until: string | null, now: Date, timeZone: string): { text: string; tone: Tone } | null {
  if (!until) return null;
  const left = daysBetween(isoDate(localDateIn(now, timeZone)), until);
  if (left < 0) return { text: `Warranty ended ${shortDate(until)}`, tone: "done" };
  if (left <= 30) return { text: `Warranty ends in ${left === 0 ? "less than a day" : left === 1 ? "1 day" : `${left} days`}`, tone: "amber" };
  return { text: `Warranty till ${shortDate(until)}`, tone: "neutral" };
}

/* ---------- Documents (D-022) ---------- */

export const DOCUMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"] as const;
export const DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;

export function documentProblem(file: { type: string; size: number }): string | null {
  if (!(DOCUMENT_TYPES as readonly string[]).includes(file.type)) return "Calendy keeps photos (JPEG, PNG, WebP, HEIC) and PDFs.";
  if (file.size > DOCUMENT_MAX_BYTES) return "That file is over 20 MB. Try a smaller photo or PDF.";
  if (file.size === 0) return "That file is empty.";
  return null;
}

/** A safe file name for storage, keeping what people recognise. */
export function storageFileName(name: string): string {
  const cleaned = name.normalize("NFKD").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").slice(-120);
  return cleaned.replace(/^[.-]+/, "") || "document";
}

/** Where a Document's file lives: under its Household, then its own id (the storage rules check this). */
export function documentPath(householdId: string, documentId: string, fileName: string): string {
  return `${householdId}/${documentId}/${storageFileName(fileName)}`;
}
