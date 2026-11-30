// AI (issues #20 to #24, D-007, D-014, D-015, D-038): the providers people can bring a key for.

export const AI_PROVIDERS = [
  { id: "anthropic", label: "Claude", company: "Anthropic", where: "console.anthropic.com, under API keys" },
  { id: "openai", label: "ChatGPT", company: "OpenAI", where: "platform.openai.com, under API keys" },
  { id: "google", label: "Gemini", company: "Google", where: "aistudio.google.com, under Get API key" },
] as const;

export type AiProvider = (typeof AI_PROVIDERS)[number]["id"];

export function isAiProvider(v: unknown): v is AiProvider {
  return AI_PROVIDERS.some((p) => p.id === v);
}

export function providerLabel(id: AiProvider): string {
  return AI_PROVIDERS.find((p) => p.id === id)?.label ?? id;
}

/** A pasted key, tidied, or a plain reason it can't be one. */
export function cleanAiKey(input: string): { ok: true; key: string } | { ok: false; message: string } {
  const key = input.trim();
  if (!key) return { ok: false, message: "Paste your key first." };
  if (/\s/.test(key)) return { ok: false, message: "A key has no spaces in it. Check you copied just the key." };
  if (key.length < 20 || key.length > 300) return { ok: false, message: "That doesn’t look like a whole key. Check you copied all of it." };
  return { ok: true, key };
}

export type KeyCheck = "ok" | "invalid" | "unreachable";

export function keyCheckMessage(check: Exclude<KeyCheck, "ok">, provider: AiProvider): string {
  const p = AI_PROVIDERS.find((x) => x.id === provider)!;
  return check === "invalid"
    ? `That key didn’t work with ${p.label}. Check you copied all of it, or make a new one at ${p.where}.`
    : `Couldn’t reach ${p.label} to check the key. Try again in a minute.`;
}
