import { describe, expect, it } from "vitest";
import { cleanAiKey, isAiProvider, keyCheckMessage, providerLabel } from "./ai";

describe("AI keys", () => {
  it("knows the three providers by the names people use", () => {
    expect(["anthropic", "openai", "google"].map((p) => (isAiProvider(p) ? providerLabel(p) : null))).toEqual(["Claude", "ChatGPT", "Gemini"]);
    expect(isAiProvider("mistral")).toBe(false);
  });

  it("tidies a pasted key and catches obvious slips", () => {
    expect(cleanAiKey("  sk-ant-abcdefghijklmnopqrstuvwxyz \n")).toEqual({ ok: true, key: "sk-ant-abcdefghijklmnopqrstuvwxyz" });
    expect(cleanAiKey("")).toMatchObject({ ok: false });
    expect(cleanAiKey("sk ant abc def ghi jkl mno pqr")).toMatchObject({ ok: false, message: /no spaces/ });
    expect(cleanAiKey("short")).toMatchObject({ ok: false, message: /whole key/ });
  });

  it("explains a failed check in plain words", () => {
    expect(keyCheckMessage("invalid", "openai")).toMatch(/^That key didn’t work with ChatGPT\..*platform\.openai\.com/);
    expect(keyCheckMessage("unreachable", "google")).toBe("Couldn’t reach Gemini to check the key. Try again in a minute.");
  });
});
