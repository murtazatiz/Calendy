import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { type AiProvider, pageRequestText, parseReading, type ReadProblem, type Reading, READING_INSTRUCTIONS, READING_SCHEMA, readingRequestText } from "@calendy/core";
import OpenAI from "openai";
import { usingStubProvider } from "./keys";
import { recordedFetch } from "./recordings";

// Reading a Document with the person's own AI key (issue #21, D-007, D-015). Each provider is
// called through its official SDK and asked for the same JSON (READING_SCHEMA); whatever comes
// back is checked again in packages/core before anyone sees it. Nothing here logs a key or a file.

/** The model each provider reads with. ChatGPT's and Gemini's can be changed in the server settings. */
export const READING_MODELS: Record<AiProvider, string> = {
  anthropic: "claude-opus-5-5",
  openai: process.env.OPENAI_READING_MODEL || "gpt-6.2-astra",
  google: process.env.GEMINI_READING_MODEL || "gemini-4-hydrogen",
};

export interface FileToRead {
  bytes: Buffer;
  mimeType: string;
  fileName: string;
}

/** A web page's words, from a pasted link (issue #24). */
export interface PageToRead {
  url: string;
  text: string;
}

const isFile = (input: FileToRead | PageToRead): input is FileToRead => "bytes" in input;

export type ReadResult = { ok: true; reading: Reading } | { ok: false; problem: ReadProblem };
type Answer = { ok: true; text: string } | { ok: false; problem: ReadProblem };

/** Well inside the 5 minutes a server request may take. */
const TIMEOUT_MS = 240_000;

export async function readDocument(provider: AiProvider, apiKey: string, file: FileToRead | PageToRead, today: string): Promise<ReadResult> {
  const fetchImpl = usingStubProvider() ? recordedFetch : undefined;
  const words = isFile(file) ? readingRequestText(file.fileName, today) : pageRequestText(file.url, today);
  try {
    const answer =
      provider === "anthropic"
        ? await askClaude(apiKey, file, words, fetchImpl)
        : provider === "openai"
          ? await askChatGpt(apiKey, file, words, fetchImpl)
          : await askGemini(apiKey, file, words, fetchImpl);
    if (!answer.ok) return answer;
    const reading = parseReading(answer.text);
    return reading ? { ok: true, reading } : { ok: false, problem: "unreadable" };
  } catch (error) {
    const problem = problemFrom(error);
    // Only the provider, the status and our verdict: provider messages can quote part of a key.
    console.error("AI reading failed", { provider, status: statusOf(error), problem });
    return { ok: false, problem };
  }
}

/* ---------- Claude ---------- */

async function askClaude(apiKey: string, file: FileToRead | PageToRead, words: string, fetchImpl?: typeof fetch): Promise<Answer> {
  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 1, ...(fetchImpl ? { fetch: fetchImpl } : {}) });
  const data = isFile(file) ? file.bytes.toString("base64") : "";
  const source = !isFile(file)
    ? { type: "text" as const, text: `<page>\n${file.text}\n</page>` }
    : file.mimeType === "application/pdf"
      ? { type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data } }
      : { type: "image" as const, source: { type: "base64" as const, media_type: file.mimeType as "image/jpeg" | "image/png" | "image/webp", data } };
  const message = await client.beta.messages.create({
    model: READING_MODELS.anthropic,
    max_tokens: 16000,
    // If Claude's safety checks decline a harmless bill, Anthropic retries it on the model it
    // recommends instead of returning the refusal.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: READING_INSTRUCTIONS,
    output_config: { effort: "medium", format: { type: "json_schema", schema: READING_SCHEMA } },
    messages: [{ role: "user", content: [source, { type: "text", text: words }] }],
  });
  if (message.stop_reason === "refusal") return { ok: false, problem: "refused" };
  if (message.stop_reason === "max_tokens") return { ok: false, problem: "unreadable" };
  const text = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  return { ok: true, text };
}

/* ---------- ChatGPT ---------- */

async function askChatGpt(apiKey: string, file: FileToRead | PageToRead, words: string, fetchImpl?: typeof fetch): Promise<Answer> {
  const client = new OpenAI({ apiKey, timeout: TIMEOUT_MS, maxRetries: 1, ...(fetchImpl ? { fetch: fetchImpl } : {}) });
  const dataUrl = isFile(file) ? `data:${file.mimeType};base64,${file.bytes.toString("base64")}` : "";
  const part = !isFile(file)
    ? { type: "input_text" as const, text: `<page>\n${file.text}\n</page>` }
    : file.mimeType === "application/pdf"
      ? { type: "input_file" as const, filename: file.fileName, file_data: dataUrl }
      : { type: "input_image" as const, image_url: dataUrl, detail: "high" as const };
  const response = await client.responses.create({
    model: READING_MODELS.openai,
    instructions: READING_INSTRUCTIONS,
    input: [{ role: "user", content: [part, { type: "input_text", text: words }] }],
    text: { format: { type: "json_schema", name: "reading", strict: true, schema: READING_SCHEMA } },
    // The bill isn't kept on OpenAI's side for later.
    store: false,
  });
  const refused = response.output.some((o) => o.type === "message" && o.content.some((c) => c.type === "refusal"));
  if (refused) return { ok: false, problem: "refused" };
  if (response.status !== "completed") return { ok: false, problem: "unreadable" };
  return { ok: true, text: response.output_text };
}

/* ---------- Gemini ---------- */

const GEMINI_DECLINED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY"]);

async function askGemini(apiKey: string, file: FileToRead | PageToRead, words: string, fetchImpl?: typeof fetch): Promise<Answer> {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: TIMEOUT_MS, retryOptions: { attempts: 2 }, ...(fetchImpl ? { fetch: fetchImpl } : {}) } });
  const response = await ai.models.generateContent({
    model: READING_MODELS.google,
    contents: [
      {
        role: "user",
        parts: [isFile(file) ? { inlineData: { mimeType: file.mimeType, data: file.bytes.toString("base64") } } : { text: `<page>\n${file.text}\n</page>` }, { text: words }],
      },
    ],
    config: { systemInstruction: READING_INSTRUCTIONS, responseMimeType: "application/json", responseJsonSchema: READING_SCHEMA },
  });
  const candidate = response.candidates?.[0];
  if (response.promptFeedback?.blockReason || !candidate) return { ok: false, problem: "refused" };
  if (candidate.finishReason && GEMINI_DECLINED.has(candidate.finishReason)) return { ok: false, problem: "refused" };
  if (candidate.finishReason === "MAX_TOKENS") return { ok: false, problem: "unreadable" };
  return { ok: true, text: response.text ?? "" };
}

/* ---------- what went wrong, in the person's terms ---------- */

function statusOf(error: unknown): number | undefined {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" ? status : undefined;
}

/** Sorts a provider error into something the person can act on (D-014). */
export function problemFrom(error: unknown): ReadProblem {
  const status = statusOf(error);
  const e = error as { message?: unknown; code?: unknown; name?: unknown } | null;
  const said = `${String(e?.message ?? "")} ${String(e?.code ?? "")}`;
  if (error instanceof Anthropic.APIConnectionTimeoutError || error instanceof OpenAI.APIConnectionTimeoutError || /timed? ?out|TimeoutError|AbortError/i.test(String(e?.name ?? ""))) {
    return "timeout";
  }
  if (status === 401 || status === 403) return "bad_key";
  if (status === 402) return "no_credit";
  if (status === 413) return "too_big";
  if (status === 400 && /api key not valid|API_KEY_INVALID/i.test(said)) return "bad_key";
  if ((status === 400 || status === 429) && /credit balance|insufficient_quota|exceeded your current quota|billing/i.test(said)) return "no_credit";
  if (status === 400 && /too large|exceeds the maximum|image exceeds/i.test(said)) return "too_big";
  if (status === 429 || (status !== undefined && status >= 500)) return "busy";
  if (error instanceof Anthropic.APIConnectionError || error instanceof OpenAI.APIConnectionError) return "busy";
  return "failed";
}
