import "server-only";

// Recorded web pages for local runs and the automatic tests (AI_PROVIDER_STUB=1): links are
// "opened" here instead of on the internet. Words in the address pick the page:
//   "event" a concert page · "notice" a water-cut notice · "login" an order page that sends you
//   to sign in · "otp-login" a sign-in page without a password box · "blocked" a 403 ·
//   "huge" a page over the size limit · "pdf" a PDF · "to-internal" a redirect to a private
//   address · "empty-app" a page built only in the browser · anything else: a blog post.

const html = (status: number, body: string, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", ...headers } });

const EVENT = `<!doctype html><html lang="en"><head><title>Sunburn Arena ft. Alan Walker | Mumbai | BookMyShow</title>
<meta property="og:description" content="Sunburn Arena ft. Alan Walker live at Jio World Garden, BKC, Mumbai. Sat, 20 Dec 2026, 6:00 PM.">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"MusicEvent","name":"Sunburn Arena ft. Alan Walker","startDate":"2026-12-20T18:00:00+05:30","location":{"@type":"Place","name":"Jio World Garden","address":"BKC, Mumbai"},"offers":{"price":"1499","priceCurrency":"INR"}}</script>
<script>window.__analytics = {page: "event"};</script></head>
<body><header><nav>Movies Stream Events Plays Sports</nav></header>
<main><h1>Sunburn Arena ft. Alan Walker</h1><p>Sat, 20 Dec 2026 · 6:00 PM onwards</p><p>Jio World Garden, BKC, Mumbai</p>
<p>Get ready for a night of electronic music as Alan Walker brings his Walkerworld tour to Mumbai. Gates open at 4:30 PM. Age 18+.</p>
<p>Tickets from &#8377;1,499</p></main><footer>Terms and conditions apply.</footer></body></html>`;

const NOTICE = `<!doctype html><html><head><title>Water supply notice: K-East ward | BMC</title></head><body>
<h1>Brihanmumbai Municipal Corporation</h1><h2>Water supply notice</h2>
<p>Water supply will remain shut in K-East ward (Andheri East) on Wednesday, 9 December 2026, from 10 am to 10 pm, for urgent pipeline repairs at Marol.</p>
<p>Citizens in the affected areas are requested to store sufficient water a day in advance and use it sparingly. Inconvenience caused is regretted.</p>
<p>Hydraulic Engineer, BMC</p></body></html>`;

const BLOG = `<!doctype html><html><head><title>Five easy monsoon recipes | Ghar Ka Khana</title></head><body>
<article><h1>Five easy monsoon recipes</h1><p>Nothing beats hot pakoras and chai when it rains. Here are five of our family favourites,
from onion bhajiyas to masala corn, each ready in under thirty minutes with things you already have at home.</p></article></body></html>`;

const SIGN_IN = `<!doctype html><html><head><title>Amazon Sign-In</title></head><body><form method="post">
<label>Email or mobile phone number<input type="email" name="email"></label><label>Password<input type="password" name="password"></label>
<button>Sign in</button></form><p>New to Amazon? Create your Amazon account</p></body></html>`;

const OTP_SIGN_IN = `<!doctype html><html><head><title>Welcome back</title></head><body><h1>Welcome back</h1>
<p>Enter your mobile number and we will send you a one time password to continue to your orders and saved addresses.</p>
<form><input type="tel" name="mobile"><button>Send OTP</button></form><p>By continuing you agree to our terms of use and privacy policy.</p></body></html>`;

/** Stands in for fetching a page from the internet. */
export async function recordedPage(url: string): Promise<Response> {
  const u = new URL(url);
  const at = `${u.hostname}${u.pathname}${u.search}`.toLowerCase();
  if (at.includes("to-internal")) return new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest/meta-data/" } });
  if (at.includes("otp-login")) return html(200, OTP_SIGN_IN);
  if (at.includes("login")) {
    return u.pathname.startsWith("/ap/signin")
      ? html(200, SIGN_IN)
      : new Response(null, { status: 302, headers: { location: `/ap/signin?openid.return_to=${encodeURIComponent(url)}` } });
  }
  if (at.includes("blocked")) return html(403, "<h1>Access denied</h1>");
  if (at.includes("pdf")) return new Response("%PDF-1.7 ...", { status: 200, headers: { "content-type": "application/pdf" } });
  if (at.includes("empty-app")) return html(200, `<!doctype html><html><head><title>App</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>`);
  if (at.includes("huge")) {
    // Sent in pieces with no stated length, as many servers do: the limit applies as it arrives.
    const chunk = new TextEncoder().encode(`<p>${"Lots of words. ".repeat(4000)}</p>`);
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent > 3 * 1024 * 1024) return controller.close();
        sent += chunk.byteLength;
        controller.enqueue(chunk);
      },
    });
    return new Response(stream, { status: 200, headers: { "content-type": "text/html" } });
  }
  if (at.includes("event")) return html(200, EVENT);
  if (at.includes("notice")) return html(200, NOTICE);
  return html(200, BLOG);
}
