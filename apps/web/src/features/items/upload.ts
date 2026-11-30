"use client";

import { documentProblem } from "@calendy/core";
import { createClient } from "@/lib/supabase/client";
import { finishDocument, startDocument } from "./actions";

/** Longest side, in pixels, a photo is kept at: sharp enough to read any bill. */
const PHOTO_MAX_SIDE = 2400;
/** Photos smaller than this are kept exactly as they are. */
const PHOTO_KEEP_UNDER = 1.5 * 1024 * 1024;

/**
 * Phone photos are often 5 to 12 MB. A bill reads just as well at 2400 pixels, which keeps
 * uploads quick on mobile data and storage small, and stays inside what AI providers accept.
 * HEIC photos are turned into JPEG where the browser can open them (Safari can).
 */
export async function preparePhoto(file: File): Promise<File> {
  const heic = file.type === "image/heic" || file.type === "image/heif";
  if (!file.type.startsWith("image/") || (!heic && file.size <= PHOTO_KEEP_UNDER)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // transparent screenshots get a white page, like paper
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || (!heic && blob.size >= file.size)) return file;
    return new File([blob], `${file.name.replace(/\.[a-z0-9]+$/i, "") || "photo"}.jpg`, { type: "image/jpeg" });
  } catch {
    // A format this browser can't open (HEIC outside Safari): keep the original.
    return file;
  }
}

/** Adds a file to an Item or a Reminder, or for AI to read: its record first, then the file straight to storage. */
export async function uploadDocument(
  original: File,
  target: { householdId: string; itemId?: string | null; reminderId?: string | null; forAi?: boolean },
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const file = await preparePhoto(original);
  const problem = documentProblem({ type: file.type, size: file.size });
  if (problem) return { ok: false, message: problem };
  const started = await startDocument({ ...target, fileName: file.name || "photo.jpg", mimeType: file.type, size: file.size });
  if (!started.ok) return started;
  const { error } = await createClient().storage.from("documents").upload(started.path, file, { contentType: file.type, upsert: false });
  await finishDocument(started.id, !error);
  return error ? { ok: false, message: "The upload didn’t finish. Check your connection and try again." } : { ok: true, id: started.id };
}
