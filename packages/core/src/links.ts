// Links (issue #24, D-006, D-024): which addresses Calendy will open, and what a web page says.
// Only public web pages are read: never anything on the server's own machine or a private
// network, which a link could otherwise be used to reach.

export const LINK_MAX_LENGTH = 2000;
/** The most of a page Calendy downloads. */
export const PAGE_MAX_BYTES = 2 * 1024 * 1024;
/** How long a page gets to answer, in all, including redirects. */
export const PAGE_TIMEOUT_MS = 10_000;
export const PAGE_MAX_REDIRECTS = 5;
/** The most of a page's words sent to AI. */
export const PAGE_TEXT_MAX = 15_000;

export type LinkCheck = { ok: true; url: string } | { ok: false; message: string };

const PRIVATE_MESSAGE = "That’s a private or local address. Calendy only opens public web pages.";

const PRIVATE_NAMES = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain|home\.arpa)$/i;

/**
 * A pasted link, tidied, or why Calendy won't open it: only http and https, on the usual
 * ports, with no password in it, and never a private or local address.
 */
export function checkLink(input: string): LinkCheck {
  let text = input.trim();
  if (!text) return { ok: false, message: "Paste a link first." };
  if (text.length > LINK_MAX_LENGTH) return { ok: false, message: "That link is too long." };
  // People often paste "bookmyshow.com/…" without the https:// in front.
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text) && /^[\w-]+(\.[\w-]+)+([/?#:]|$)/.test(text)) text = `https://${text}`;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, message: "That doesn’t look like a link. Copy the whole address from your browser." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, message: "Calendy only opens web pages: links that start with http or https." };
  if (url.username || url.password) return { ok: false, message: "Links with a sign-in name or password in them can’t be opened." };
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (isIpAddress(host)) {
    if (isPrivateAddress(host)) return { ok: false, message: PRIVATE_MESSAGE };
  } else if (!host.includes(".") || PRIVATE_NAMES.test(host)) {
    return { ok: false, message: PRIVATE_MESSAGE };
  }
  if (url.port && url.port !== "80" && url.port !== "443") return { ok: false, message: "Calendy only opens web pages on the usual ports." };
  url.hash = "";
  return { ok: true, url: url.href };
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export function isIpAddress(host: string): boolean {
  return IPV4.test(host) || host.includes(":");
}

function v4Parts(ip: string): number[] | null {
  const m = IPV4.exec(ip);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((p) => p <= 255) ? parts : null;
}

function privateV4([a, b, c]: number[]): boolean {
  return (
    a === 0 || // "this network"
    a === 10 ||
    a === 127 || // this machine
    (a === 100 && b >= 64 && b <= 127) || // shared address space
    (a === 169 && b === 254) || // link-local, including cloud metadata services
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224 // multicast, reserved and broadcast
  );
}

/** The 8 groups of an IPv6 address, or null when it isn't one. */
function v6Groups(ip: string): number[] | null {
  let s = ip.toLowerCase().split("%")[0];
  // A trailing IPv4 part ("::ffff:127.0.0.1") becomes two groups.
  const tail = /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(s);
  if (tail) {
    const v4 = v4Parts(tail[1]);
    if (!v4) return null;
    s = s.slice(0, -tail[1].length) + `${((v4[0] << 8) | v4[1]).toString(16)}:${((v4[2] << 8) | v4[3]).toString(16)}`;
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if ((halves.length === 1 && missing !== 0) || missing < 0) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...rest].map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  return groups.length === 8 && groups.every((g) => !Number.isNaN(g)) ? groups : null;
}

/**
 * Whether an IP address is on this machine, a private network or otherwise not the public
 * internet (IPv4 and IPv6, including IPv4 addresses written inside IPv6 ones).
 */
export function isPrivateAddress(ip: string): boolean {
  const v4 = v4Parts(ip);
  if (v4) return privateV4(v4);
  const g = v6Groups(ip);
  if (!g) return true; // not an address we understand: don't open it
  const embedded = [g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255];
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0xffff || g[5] === 0)) return g[5] === 0 && g[6] === 0 ? g[7] <= 1 || privateV4(embedded) : privateV4(embedded);
  if (g[0] === 0x64 && g[1] === 0xff9b) return privateV4(embedded); // NAT64
  return (
    (g[0] & 0xfe00) === 0xfc00 || // unique local
    (g[0] & 0xffc0) === 0xfe80 || // link-local
    (g[0] & 0xff00) === 0xff00 || // multicast
    (g[0] === 0x2001 && g[1] === 0x0db8) || // documentation
    (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) // discard
  );
}

/* ---------- what a page says ---------- */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", rupee: "₹" };

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

const squeeze = (s: string) =>
  s
    .replace(/[ \t\f\v ]+/g, " ")
    .replace(/ *\n[\s]*/g, "\n")
    .trim();

function meta(html: string, name: string): string {
  const tag = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*>`, "i").exec(html)?.[0];
  const content = tag && /content=["']([^"']*)["']/i.exec(tag)?.[1];
  return content ? squeeze(decodeEntities(content)) : "";
}

export interface PageText {
  title: string;
  /** Everything worth reading, for AI: title, description, structured event or product data, then the words. */
  text: string;
  /** The page asks for a password: a sign-in page. */
  hasPasswordField: boolean;
  /** How many words of real content it has, without menus' and scripts' noise. */
  words: number;
}

/** A web page's words, without its code, styling and markup. */
export function pageText(html: string): PageText {
  const title = squeeze(decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "")) || meta(html, "og:title");
  const description = meta(html, "og:description") || meta(html, "description");
  // Event and product pages often describe themselves in schema.org JSON: dates, places, prices.
  const structured = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => m[1].trim())
    .join("\n")
    .slice(0, 4000);
  const body = squeeze(
    decodeEntities(
      html
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<(script|style|noscript|svg|template|head|iframe|canvas)\b[\s\S]*?<\/\1>/gi, " ")
        .replace(/<(br|hr)\b[^>]*>/gi, "\n")
        .replace(/<\/(p|div|li|tr|h[1-6]|section|article|header|footer|dt|dd|table|blockquote)>/gi, "\n")
        .replace(/<[^>]+>/g, " "),
    ),
  );
  const text = [title && `Title: ${title}`, description && `Description: ${description}`, structured && `Structured data: ${structured}`, body]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, PAGE_TEXT_MAX);
  return {
    title,
    text,
    hasPasswordField: /<input\b[^>]*type\s*=\s*["']?password/i.test(html),
    words: body.split(/\s+/).filter((w) => w.length > 1).length,
  };
}

/** Where a page leads that only signed-in people can see: a sign-in or account page. */
export function looksLikeSignIn(url: string, page: Pick<PageText, "hasPasswordField" | "words">): boolean {
  let path = "";
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    // keep going with the page itself
  }
  if (/(^|\/)(ap\/signin|signin|sign-in|login|log-in|auth|sso|account\/login|oauth)(\/|$|\.)/.test(path)) return true;
  return page.hasPasswordField && page.words < 400;
}
