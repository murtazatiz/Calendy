import "server-only";
import { type CategoryId, isCategory } from "@calendy/core";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export interface Reminder {
  id: string;
  householdId: string;
  createdBy: string | null;
  assigneeId: string | null;
  isPrivate: boolean;
  title: string;
  notes: string | null;
  category: CategoryId;
  important: boolean;
  dueDate: string | null;
  dueTime: string | null;
  doneAt: string | null;
  doneBy: string | null;
}

/**
 * The Reminders the signed-in person can see (the database applies the visibility rule),
 * leaving out those done more than two days ago: Today shows only what was done today.
 */
export async function getReminders(): Promise<Reminder[]> {
  await connection();
  const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reminders")
    .select("id, household_id, created_by, assignee_id, is_private, title, notes, category, important, due_date, due_time, done_at, done_by")
    .or(`done_at.is.null,done_at.gte."${since}"`)
    .order("created_at");
  if (error) throw error;
  return data.flatMap((r) =>
    isCategory(r.category)
      ? [
          {
            id: r.id,
            householdId: r.household_id,
            createdBy: r.created_by,
            assigneeId: r.assignee_id,
            isPrivate: r.is_private,
            title: r.title,
            notes: r.notes,
            category: r.category,
            important: r.important,
            dueDate: r.due_date,
            dueTime: r.due_time,
            doneAt: r.done_at,
            doneBy: r.done_by,
          },
        ]
      : [],
  );
}
