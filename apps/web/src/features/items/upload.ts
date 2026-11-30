"use client";

import { documentProblem } from "@calendy/core";
import { createClient } from "@/lib/supabase/client";
import { finishDocument, startDocument } from "./actions";

/** Adds a file to an Item or a Reminder: its record first, then the file straight to storage. */
export async function uploadDocument(
  file: File,
  target: { householdId: string; itemId?: string | null; reminderId?: string | null },
): Promise<{ ok: true } | { ok: false; message: string }> {
  const problem = documentProblem({ type: file.type, size: file.size });
  if (problem) return { ok: false, message: problem };
  const started = await startDocument({ ...target, fileName: file.name || "photo.jpg", mimeType: file.type, size: file.size });
  if (!started.ok) return started;
  const { error } = await createClient().storage.from("documents").upload(started.path, file, { contentType: file.type, upsert: false });
  await finishDocument(started.id, !error);
  return error ? { ok: false, message: "The upload didn’t finish. Check your connection and try again." } : { ok: true };
}
