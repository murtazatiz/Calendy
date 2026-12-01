import "server-only";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { checkLink, isPrivateAddress, looksLikeSignIn, PAGE_MAX_BYTES, PAGE_MAX_REDIRECTS, PAGE_TIMEOUT_MS, pageText, type ReadProblem } from "@calendy/core";
import { Agent, fetch as undiciFetch } from "undici";
import { usingStubProvider } from "./keys";
import { recordedPage } from "./recorded-pages";

// Opening a pasted link (issue #24, D-024), safely. Only public web pages: every address is
// checked before connecting, including where each redirect leads and what a name resolves to
// (so a public-looking name can't point at this server or a private network), with time and
// size limits. Pages that need a sign-in, or can't be read, are reported so the person can
// add a screenshot or PDF instead.

export type PageResult =
  | { ok: true; url: string; title: string; text: string }
  | { ok: false; problem: Extract<ReadProblem, "needs_login" | "page_unreadable" | "page_too_big" | "blocked_link"> };

class BlockedAddress extends Error {}

/** Resolves a name, refusing it if any of its addresses is private (checked at connection time). */
function safeLookup(hostname: string, options: { all?: boolean; family?: number }, callback: (...args: unknown[]) => void) {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses: LookupAddress[]) => {
    if (error) return callback(error);
    if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) return callback(new BlockedAddress(`${hostname} is not a public address`));
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}

let agent: Agent | null = null;
const guardedAgent = () =>
  (agent ??= new Agent({
    connect: { lookup: safeLookup as never, timeout: PAGE_TIMEOUT_MS },
    headersTimeout: PAGE_TIMEOUT_MS,
    bodyTimeout: PAGE_TIMEOUT_MS,
  }));

type Fetcher = (url: string, init: { signal: AbortSignal; headers: Record<string, string> }) => Promise<Response>;

const realFetch: Fetcher = (url, init) => undiciFetch(url, { ...init, redirect: "manual", dispatcher: guardedAgent() }) as unknown as Promise<Response>;

const HEADERS = {
  "user-agent": "Mozilla/5.0 (compatible; CalendyBot/1.0; reads pages that people paste into Calendy)",
  accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
  "accept-language": "en-IN,en;q=0.9,hi;q=0.8",
};

/** Opens a pasted link and returns its words, or why a screenshot is needed instead. */
export async function fetchPage(link: string): Promise<PageResult> {
  const fetcher: Fetcher = usingStubProvider() ? recordedPage : realFetch;
  const signal = AbortSignal.timeout(PAGE_TIMEOUT_MS);
  let url = link;
  try {
    let res: Response | null = null;
    for (let hop = 0; hop <= PAGE_MAX_REDIRECTS; hop++) {
      const checked = checkLink(url);
      if (!checked.ok) return { ok: false, problem: "blocked_link" };
      url = checked.url;
      res = await fetcher(url, { signal, headers: HEADERS });
      const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!next) break;
      await res.body?.cancel();
      url = new URL(next, url).href;
      res = null;
    }
    if (!res) return { ok: false, problem: "page_unreadable" }; // too many redirects
    if (res.status === 401 || res.status === 407) return { ok: false, problem: "needs_login" };
    if (!res.ok) return { ok: false, problem: "page_unreadable" };

    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!/text\/html|application\/xhtml\+xml|text\/plain/.test(type)) return { ok: false, problem: "page_unreadable" };
    if (Number(res.headers.get("content-length") ?? 0) > PAGE_MAX_BYTES) return { ok: false, problem: "page_too_big" };
    const body = await readLimited(res);
    if (body === null) return { ok: false, problem: "page_too_big" };

    const charset = /charset=["']?([\w-]+)/.exec(type)?.[1] ?? "utf-8";
    let html: string;
    try {
      html = new TextDecoder(charset).decode(body);
    } catch {
      html = new TextDecoder("utf-8").decode(body);
    }
    const page = type.includes("text/plain") ? { ...pageText(`<pre>${html.replace(/</g, "&lt;")}</pre>`), hasPasswordField: false } : pageText(html);
    if (looksLikeSignIn(url, page)) return { ok: false, problem: "needs_login" };
    // Pages built only in the browser (and empty ones) have nothing for AI to read.
    if (page.words < 15) return { ok: false, problem: "page_unreadable" };
    return { ok: true, url, title: page.title, text: page.text };
  } catch (error) {
    const cause = (error as { cause?: unknown })?.cause;
    if (error instanceof BlockedAddress || cause instanceof BlockedAddress) return { ok: false, problem: "blocked_link" };
    return { ok: false, problem: "page_unreadable" };
  }
}

/** The body, up to the size limit; null when it's bigger. */
async function readLimited(res: Response): Promise<Uint8Array | null> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > PAGE_MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}
