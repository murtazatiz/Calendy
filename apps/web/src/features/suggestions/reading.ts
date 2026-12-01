import "server-only";
import { AI_IMAGE_MAX_BYTES, AI_PDF_MAX_BYTES, type Database, type ItemRef, isItemKind, isoDate, linesFromReading, localDateIn, readableByAi } from "@calendy/core";
import { fetchPage } from "@/features/ai/fetch-page";
import { type FileToRead, type PageToRead, readDocument } from "@/features/ai/read";
import { keyFor } from "@/features/ai/keys";
import { createAdminClient } from "@/lib/supabase/admin";

// Reads a Suggestion's file, or the web page it was pasted from (issue #24), with the AI and
// writes down what it found (issue #21). Runs on the server after the person's request has been
// answered, so they can leave the page meanwhile; To review shows the result when it's ready.

export async function runReading(suggestionId: string): Promise<void> {
  const db = createAdminClient();
  const { data: s } = await db.from("suggestions").select("household_id, created_by, document_id, source_url, status").eq("id", suggestionId).maybeSingle();
  if (!s || s.status !== "reading") return;

  // Only a read that's still waiting is finished, so a Suggestion dismissed or filled in by
  // hand meanwhile stays as the person left it.
  const finish = async (patch: { status: "ready" | "failed"; provider?: string; problem?: string; proposal?: Database["public"]["Tables"]["suggestions"]["Update"]["proposal"] }) => {
    await db.from("suggestions").update(patch).eq("id", suggestionId).eq("status", "reading");
  };

  const key = await keyFor(s.created_by, s.household_id);
  if (!key) return finish({ status: "failed", problem: "no_key" });
  const provider = key.provider;

  let input: FileToRead | PageToRead;
  if (s.source_url) {
    // A pasted link: open it safely, or say why a screenshot is needed instead.
    const page = await fetchPage(s.source_url);
    if (!page.ok) return finish({ status: "failed", provider, problem: page.problem });
    input = { url: page.url, text: page.text };
  } else {
    const { data: doc } = s.document_id
      ? await db.from("documents").select("file_path, file_name, mime_type, size_bytes").eq("id", s.document_id).maybeSingle()
      : { data: null };
    if (!doc || !s.document_id) return finish({ status: "failed", provider, problem: "failed" });
    if (!readableByAi(doc.mime_type)) return finish({ status: "failed", provider, problem: "unsupported" });
    if (doc.size_bytes > (doc.mime_type === "application/pdf" ? AI_PDF_MAX_BYTES : AI_IMAGE_MAX_BYTES)) {
      return finish({ status: "failed", provider, problem: "too_big" });
    }
    const { data: blob } = await db.storage.from("documents").download(doc.file_path);
    if (!blob) return finish({ status: "failed", provider, problem: "failed" });
    input = { bytes: Buffer.from(await blob.arrayBuffer()), mimeType: doc.mime_type, fileName: doc.file_name };
  }

  // "Today" where the person is, so the first service lands on the right date for them.
  const { data: profile } = await db.from("profiles").select("time_zone").eq("id", s.created_by).maybeSingle();
  const today = isoDate(localDateIn(new Date(), profile?.time_zone || "Asia/Kolkata"));

  const result = await readDocument(provider, key.apiKey, input, today);
  if (!result.ok) return finish({ status: "failed", provider, problem: result.problem });
  // AI can tell a sign-in or error page that looked like a real one.
  if (s.source_url && result.reading.needsLogin) return finish({ status: "failed", provider, problem: "needs_login" });

  // What it read stays with the file, for search (#25).
  if (result.reading.text && s.document_id) await db.from("documents").update({ ai_text: result.reading.text }).eq("id", s.document_id);
  // The Household's Items this person can see, so a warranty card or receipt finds the right one.
  const { data: itemRows } = await db
    .from("items")
    .select("id, household_id, name, kind, brand, model, policy_number, is_private, created_by")
    .eq("household_id", s.household_id);
  const items: ItemRef[] = (itemRows ?? [])
    .filter((i) => !i.is_private || i.created_by === s.created_by)
    .map((i) => ({ id: i.id, householdId: i.household_id, name: i.name, kind: isItemKind(i.kind) ? i.kind : "other", brand: i.brand, model: i.model, policyNumber: i.policy_number }));
  // Plain JSON: a Reading and its lines are strings, numbers and booleans only.
  const proposal = JSON.parse(JSON.stringify({ reading: result.reading, lines: linesFromReading(result.reading, today, items) }));
  await finish({ status: "ready", provider, proposal });
}
