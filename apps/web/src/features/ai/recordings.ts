import "server-only";
import { AI_SAMPLES, type SampleName } from "@calendy/core/ai-samples";

// Recorded provider answers for local runs and the automatic tests (AI_PROVIDER_STUB=1, D-078).
// The real SDKs send their requests to this pretend `fetch` instead of the internet, so the
// tests cover how each provider's answer is unpacked without any live (paid) AI calls.
//
// What comes back depends on words in the uploaded file's name, which every request includes:
//   "badkey" a rejected key · "nocredit" an empty account · "busy" an overloaded provider
//   "refuse" a declined request · "slow" a late answer
//   and the sample answer (packages/core/src/ai-samples.ts): "warranty-card", "service-receipt",
//   "electricity", "hindi", "credit-card", "insurance", "prescription", "nothing", or else the
//   LG split AC bill. For a web page (issue #24) its address picks: "event", "notice",
//   "otp-login", or else nothing to set up.

type Provider = "anthropic" | "openai" | "google";
type Failure = "badkey" | "nocredit" | "busy" | "refuse";

const SAMPLES: [string, SampleName][] = [
  ["warranty-card", "warrantyCard"],
  ["service-receipt", "serviceReceipt"],
  ["hindi", "hindiBill"],
  ["electricity", "electricityBill"],
  ["credit-card", "creditCardBill"],
  ["insurance", "insurancePolicy"],
  ["prescription", "prescription"],
  ["nothing", "nothing"],
];

/** For pasted links (issue #24): the page's address picks the answer; anything else has nothing to set up. */
const PAGE_SAMPLES: [string, SampleName][] = [
  ["otp-login", "signInPage"],
  ["event", "eventPage"],
  ["notice", "noticePage"],
];

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    // Errors say "don't retry", so tests don't wait out the SDKs' back-off.
    headers: { "content-type": "application/json", "x-should-retry": "false", "request-id": "req_recorded" },
  });

function answer(provider: Provider, reading: object): Response {
  const text = JSON.stringify(reading);
  if (provider === "anthropic") {
    return json(200, {
      id: "msg_01RecordedBillReading",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      content: [
        { type: "thinking", thinking: "", signature: "EqQBCkYIBRgCKkBrecorded" },
        { type: "text", text },
      ],
      stop_reason: "end_turn",
      stop_sequence: null,
      stop_details: null,
      usage: { input_tokens: 2311, output_tokens: 684, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, service_tier: "standard" },
    });
  }
  if (provider === "openai") {
    return json(200, {
      id: "resp_recorded_bill",
      object: "response",
      created_at: 1764500000,
      status: "completed",
      model: "gpt-6.2-astra",
      output: [
        { type: "reasoning", id: "rs_recorded", summary: [] },
        { type: "message", id: "msg_recorded", status: "completed", role: "assistant", content: [{ type: "output_text", text, annotations: [] }] },
      ],
      usage: { input_tokens: 1980, output_tokens: 702, total_tokens: 2682 },
    });
  }
  return json(200, {
    candidates: [{ content: { parts: [{ text }], role: "model" }, finishReason: "STOP", index: 0 }],
    usageMetadata: { promptTokenCount: 1840, candidatesTokenCount: 590, totalTokenCount: 2430 },
    modelVersion: "gemini-4-hydrogen",
    responseId: "recorded-bill",
  });
}

function refusal(provider: Provider): Response {
  if (provider === "anthropic") {
    return json(200, {
      id: "msg_01RecordedRefusal",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      content: [],
      stop_reason: "refusal",
      stop_sequence: null,
      stop_details: { type: "refusal", category: null, explanation: null },
      usage: { input_tokens: 2311, output_tokens: 0 },
    });
  }
  if (provider === "openai") {
    return json(200, {
      id: "resp_recorded_refusal",
      object: "response",
      created_at: 1764500000,
      status: "completed",
      model: "gpt-6.2-astra",
      output: [{ type: "message", id: "msg_r", status: "completed", role: "assistant", content: [{ type: "refusal", refusal: "I'm sorry, I can't help with that." }] }],
    });
  }
  return json(200, { promptFeedback: { blockReason: "PROHIBITED_CONTENT" }, usageMetadata: { promptTokenCount: 1840, totalTokenCount: 1840 } });
}

function failure(provider: Provider, which: "badkey" | "nocredit" | "busy"): Response {
  if (provider === "anthropic") {
    if (which === "badkey") return json(401, { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" }, request_id: "req_recorded" });
    if (which === "nocredit") {
      return json(400, {
        type: "error",
        error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits." },
      });
    }
    return json(529, { type: "error", error: { type: "overloaded_error", message: "Overloaded" } });
  }
  if (provider === "openai") {
    if (which === "badkey") return json(401, { error: { message: "Incorrect API key provided.", type: "invalid_request_error", param: null, code: "invalid_api_key" } });
    if (which === "nocredit") {
      return json(429, { error: { message: "You exceeded your current quota, please check your plan and billing details.", type: "insufficient_quota", param: null, code: "insufficient_quota" } });
    }
    return json(503, { error: { message: "The engine is currently overloaded, please try again later.", type: "server_error", param: null, code: null } });
  }
  if (which === "badkey") {
    return json(400, {
      error: { code: 400, message: "API key not valid. Please pass a valid API key.", status: "INVALID_ARGUMENT", details: [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "API_KEY_INVALID", domain: "googleapis.com" }] },
    });
  }
  if (which === "nocredit") return json(429, { error: { code: 429, message: "You exceeded your current quota, please check your plan and billing details.", status: "RESOURCE_EXHAUSTED" } });
  return json(503, { error: { code: 503, message: "The model is overloaded. Please try again later.", status: "UNAVAILABLE" } });
}

function providerOf(url: string): Provider | null {
  const host = new URL(url).hostname;
  return host === "api.anthropic.com" ? "anthropic" : host === "api.openai.com" ? "openai" : host === "generativelanguage.googleapis.com" ? "google" : null;
}

/** Stands in for `fetch` in the providers' SDKs. */
export const recordedFetch: typeof fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const provider = providerOf(url);
  if (!provider) throw new Error(`Recorded AI answers only cover the AI providers, not ${url}`);
  const body = typeof init?.body === "string" ? init.body : input instanceof Request ? await input.clone().text() : "";
  // The file name sits in the request's words; the file itself is base64 and can't match these.
  const page = /web page at “([^”]*)”/.exec(body)?.[1]?.toLowerCase();
  const name = page ?? /file is called “([^”]*)”/.exec(body)?.[1]?.toLowerCase() ?? "";
  if (name.includes("slow")) await new Promise((resolve) => setTimeout(resolve, 4000));
  const trouble = (["badkey", "nocredit", "busy", "refuse"] as const).find((w) => name.includes(w)) as Failure | undefined;
  if (trouble === "refuse") return refusal(provider);
  if (trouble) return failure(provider, trouble);
  const sample = page !== undefined ? (PAGE_SAMPLES.find(([word]) => page.includes(word))?.[1] ?? "nothing") : (SAMPLES.find(([word]) => name.includes(word))?.[1] ?? "acBill");
  return answer(provider, AI_SAMPLES[sample]);
};
