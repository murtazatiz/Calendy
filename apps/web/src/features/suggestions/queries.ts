import "server-only";
import { type AiProvider, cleanLines, isAiProvider, type SuggestionLine, type SuggestionStatus } from "@calendy/core";
import { createClient } from "@/lib/supabase/server";

export interface SuggestionView {
  id: string;
  householdId: string;
  status: SuggestionStatus;
  problem: string | null;
  provider: AiProvider | null;
  updatedAt: string;
  /** What the AI proposes, once it has read the file. */
  lines: SuggestionLine[] | null;
  seller: string;
  document: { id: string; fileName: string; mimeType: string; url: string | null } | null;
}

const STATUSES: SuggestionStatus[] = ["reading", "ready", "failed", "approved"];

/** The person's To review (D-050): Suggestions still waiting, newest first, with their photos. */
export async function getSuggestions(): Promise<SuggestionView[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("suggestions")
    .select("id, household_id, status, problem, provider, proposal, updated_at, documents (id, file_name, file_path, mime_type)")
    .neq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(50);
  const rows = data ?? [];
  const paths = rows.flatMap((r) => (r.documents ? [r.documents.file_path] : []));
  const { data: signed } = paths.length ? await supabase.storage.from("documents").createSignedUrls(paths, 3600) : { data: [] };
  const urlFor = new Map((signed ?? []).flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [])));

  return rows.map((r) => {
    const proposal = (r.proposal ?? null) as { lines?: unknown; reading?: { seller?: unknown } } | null;
    return {
      id: r.id,
      householdId: r.household_id,
      status: STATUSES.includes(r.status as SuggestionStatus) ? (r.status as SuggestionStatus) : "failed",
      problem: r.problem,
      provider: isAiProvider(r.provider) ? r.provider : null,
      updatedAt: r.updated_at,
      lines: proposal ? cleanLines(proposal.lines) : null,
      seller: typeof proposal?.reading?.seller === "string" ? proposal.reading.seller : "",
      document: r.documents
        ? { id: r.documents.id, fileName: r.documents.file_name, mimeType: r.documents.mime_type, url: urlFor.get(r.documents.file_path) ?? null }
        : null,
    };
  });
}

/** How many Suggestions wait in To review, for the link at the top of every screen. */
export async function countToReview(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("suggestions").select("id", { count: "exact", head: true }).neq("status", "approved");
  return count ?? 0;
}
