import "server-only";
import { type HistoryEntry, isItemKind, type ItemKind } from "@calendy/core";
import { REMINDER_COLUMNS, REMINDERS, type Reminder, toHistory, toReminder } from "@/features/reminders/queries";
import { createClient } from "@/lib/supabase/server";

export interface Item {
  id: string;
  householdId: string;
  createdBy: string | null;
  isPrivate: boolean;
  name: string;
  kind: ItemKind;
  brand: string | null;
  model: string | null;
  purchaseDate: string | null;
  warrantyUntil: string | null;
  policyNumber: string | null;
  notes: string | null;
}

export interface DocumentInfo {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  createdBy: string | null;
}

export interface ItemSummary extends Item {
  documents: number;
  reminders: Reminder[];
}

const ITEM_COLUMNS = "id, household_id, created_by, is_private, name, kind, brand, model, purchase_date, warranty_until, policy_number, notes";

type ItemRow = {
  id: string;
  household_id: string;
  created_by: string | null;
  is_private: boolean;
  name: string;
  kind: string;
  brand: string | null;
  model: string | null;
  purchase_date: string | null;
  warranty_until: string | null;
  policy_number: string | null;
  notes: string | null;
};

function toItem(r: ItemRow): Item {
  return {
    id: r.id,
    householdId: r.household_id,
    createdBy: r.created_by,
    isPrivate: r.is_private,
    name: r.name,
    kind: isItemKind(r.kind) ? r.kind : "other",
    brand: r.brand,
    model: r.model,
    purchaseDate: r.purchase_date,
    warrantyUntil: r.warranty_until,
    policyNumber: r.policy_number,
    notes: r.notes,
  };
}

/** My Stuff: every Item the person can see, with its Reminders and how many Documents it holds. */
export async function getItems(): Promise<ItemSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select(`${ITEM_COLUMNS}, documents(count), reminders:reminders_with_rules(${REMINDER_COLUMNS})`)
    .order("name");
  if (error) throw error;
  return data.map((row) => ({
    ...toItem(row),
    documents: row.documents[0]?.count ?? 0,
    reminders: row.reminders.flatMap((r) => toReminder(r) ?? []),
  }));
}

export interface ItemPage {
  item: Item;
  documents: DocumentInfo[];
  reminders: Reminder[];
  /** What was done on its repeating Reminders (e.g. each AC service), newest first. */
  history: (HistoryEntry & { reminderTitle: string })[];
}

export async function getItem(id: string): Promise<ItemPage | null> {
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("items").select(ITEM_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!row) return null;
  const [{ data: docs }, { data: reminderRows }] = await Promise.all([
    supabase.from("documents").select("id, file_name, mime_type, size_bytes, created_at, created_by").eq("item_id", id).order("created_at", { ascending: false }),
    supabase.from(REMINDERS).select(REMINDER_COLUMNS).eq("item_id", id).order("due_date"),
  ]);
  const reminders = (reminderRows ?? []).flatMap((r) => toReminder(r) ?? []);
  const { data: historyRows } = reminders.length
    ? await supabase
        .from("reminder_history")
        .select("id, reminder_id, due_date, due_time, outcome, at, by")
        .in("reminder_id", reminders.map((r) => r.id))
        .eq("outcome", "done")
        .order("at", { ascending: false })
        .limit(30)
    : { data: [] };
  const titles = new Map(reminders.map((r) => [r.id, r.title]));
  return {
    item: toItem(row),
    documents: (docs ?? []).map((d) => ({
      id: d.id,
      fileName: d.file_name,
      mimeType: d.mime_type,
      sizeBytes: d.size_bytes,
      createdAt: d.created_at,
      createdBy: d.created_by,
    })),
    reminders,
    history: (historyRows ?? []).flatMap((h) => {
      const entry = toHistory(h);
      return entry ? [{ ...entry, reminderTitle: titles.get(h.reminder_id) ?? "" }] : [];
    }),
  };
}

/** Documents attached to one Reminder. */
export async function getReminderDocuments(reminderId: string): Promise<DocumentInfo[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select("id, file_name, mime_type, size_bytes, created_at, created_by")
    .eq("reminder_id", reminderId)
    .order("created_at", { ascending: false });
  return (data ?? []).map((d) => ({ id: d.id, fileName: d.file_name, mimeType: d.mime_type, sizeBytes: d.size_bytes, createdAt: d.created_at, createdBy: d.created_by }));
}
