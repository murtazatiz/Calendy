import "server-only";
import { type AiProvider, cleanLines, DOCUMENT_KINDS, type DocumentKind, isAiProvider, isItemKind, type ItemRef, type SuggestionLine, type SuggestionStatus } from "@calendy/core";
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
  /** What the AI took the file to be, and its language (e.g. "Hindi"). */
  documentKind: DocumentKind | null;
  language: string;
  /** For a prescription: the patient's name on it. */
  patientName: string;
  document: { id: string; fileName: string; mimeType: string; url: string | null } | null;
  /** The web page it was read from, when it came from a pasted link (issue #24). */
  sourceUrl: string | null;
}

const STATUSES: SuggestionStatus[] = ["reading", "ready", "failed", "approved"];

/** The person's To review (D-050): Suggestions still waiting, newest first, with their photos. */
export async function getSuggestions(): Promise<SuggestionView[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("suggestions")
    .select("id, household_id, status, problem, provider, proposal, updated_at, source_url, documents (id, file_name, file_path, mime_type)")
    .neq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(50);
  const rows = data ?? [];
  const paths = rows.flatMap((r) => (r.documents ? [r.documents.file_path] : []));
  const { data: signed } = paths.length ? await supabase.storage.from("documents").createSignedUrls(paths, 3600) : { data: [] };
  const urlFor = new Map((signed ?? []).flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [])));

  return rows.map((r) => {
    const proposal = (r.proposal ?? null) as { lines?: unknown; reading?: { seller?: unknown; documentKind?: unknown; language?: unknown; patientName?: unknown } } | null;
    const kind = proposal?.reading?.documentKind;
    return {
      id: r.id,
      householdId: r.household_id,
      status: STATUSES.includes(r.status as SuggestionStatus) ? (r.status as SuggestionStatus) : "failed",
      problem: r.problem,
      provider: isAiProvider(r.provider) ? r.provider : null,
      updatedAt: r.updated_at,
      lines: proposal ? cleanLines(proposal.lines) : null,
      seller: typeof proposal?.reading?.seller === "string" ? proposal.reading.seller : "",
      documentKind: DOCUMENT_KINDS.includes(kind as DocumentKind) ? (kind as DocumentKind) : null,
      language: typeof proposal?.reading?.language === "string" ? proposal.reading.language : "",
      patientName: typeof proposal?.reading?.patientName === "string" ? proposal.reading.patientName : "",
      document: r.documents
        ? { id: r.documents.id, fileName: r.documents.file_name, mimeType: r.documents.mime_type, url: urlFor.get(r.documents.file_path) ?? null }
        : null,
      sourceUrl: r.source_url,
    };
  });
}

/** How many Suggestions wait in To review, for the link at the top of every screen. */
export async function countToReview(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("suggestions").select("id", { count: "exact", head: true }).neq("status", "approved");
  return count ?? 0;
}

/** Items a Suggestion can be saved onto: what the person can see, in each of their Households. */
export async function getItemRefs(): Promise<ItemRef[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("items").select("id, household_id, name, kind, brand, model, policy_number").order("name");
  return (data ?? []).map((i) => ({
    id: i.id,
    householdId: i.household_id,
    name: i.name,
    kind: isItemKind(i.kind) ? i.kind : "other",
    brand: i.brand,
    model: i.model,
    policyNumber: i.policy_number,
  }));
}
