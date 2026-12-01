import { describe, expect, it } from "vitest";
import { checkLink, isPrivateAddress, looksLikeSignIn, pageText } from "./links";

describe("checkLink", () => {
  it("accepts public web pages, adding https:// when it was left off", () => {
    expect(checkLink(" https://in.bookmyshow.com/events/sunburn#tickets ")).toEqual({ ok: true, url: "https://in.bookmyshow.com/events/sunburn" });
    expect(checkLink("mcgm.gov.in/notices/water-cut")).toEqual({ ok: true, url: "https://mcgm.gov.in/notices/water-cut" });
    expect(checkLink("http://example.com:80/a")).toMatchObject({ ok: true });
    expect(checkLink("http://8.8.8.8/")).toMatchObject({ ok: true });
  });

  it("refuses anything that isn't a web page", () => {
    for (const link of ["ftp://files.example.com/a", "file:///etc/passwd", "javascript:alert(1)", "data:text/html,hi", "mailto:a@b.com"]) {
      expect(checkLink(link)).toMatchObject({ ok: false, message: expect.stringContaining("http or https") });
    }
    expect(checkLink("")).toMatchObject({ ok: false });
    expect(checkLink("not a link at all")).toMatchObject({ ok: false });
  });

  it("refuses private and local addresses, however they're written", () => {
    for (const link of [
      "http://localhost:3000/admin",
      "http://127.0.0.1/",
      "http://2130706433/", // 127.0.0.1 as one number
      "http://0x7f.0.0.1/",
      "http://169.254.169.254/latest/meta-data/", // cloud metadata
      "http://10.0.0.5/",
      "http://192.168.1.1/",
      "http://172.20.3.4/",
      "http://[::1]/",
      "http://[::ffff:127.0.0.1]/",
      "http://[fd00::1]/",
      "http://router/",
      "http://printer.local/",
      "http://db.internal/",
    ]) {
      expect(checkLink(link), link).toMatchObject({ ok: false, message: expect.stringContaining("private or local") });
    }
  });

  it("refuses passwords in links and unusual ports", () => {
    expect(checkLink("https://asha:secret@example.com/")).toMatchObject({ ok: false, message: expect.stringContaining("password") });
    expect(checkLink("https://example.com:8443/")).toMatchObject({ ok: false, message: expect.stringContaining("ports") });
    expect(checkLink(`https://example.com/${"a".repeat(2100)}`)).toMatchObject({ ok: false, message: "That link is too long." });
  });
});

describe("isPrivateAddress", () => {
  it("knows public addresses from private ones", () => {
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
    expect(isPrivateAddress("13.234.1.2")).toBe(false);
    expect(isPrivateAddress("2606:4700::6810:84e5")).toBe(false);
    expect(isPrivateAddress("100.63.255.255")).toBe(false);
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.31.0.1", "192.168.0.10", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["::1", "::", "fe80::1", "fc00::2", "ff02::1", "::ffff:10.0.0.1", "::ffff:7f00:1", "64:ff9b::a9fe:a9fe", "2001:db8::1", "nonsense"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
  });
});

describe("pageText", () => {
  const html = `<!doctype html><html><head><title>Sunburn Arena ft. Alan Walker | Mumbai</title>
    <meta property="og:description" content="Live at Jio World Garden &amp; more">
    <script>window.tracking = "ignore me"</script><style>.x{color:red}</style>
    <script type="application/ld+json">{"@type":"Event","startDate":"2026-12-20T18:00:00+05:30"}</script></head>
    <body><nav>Home</nav><h1>Sunburn&nbsp;Arena</h1><p>Sat, 20 Dec 2026<br>6:00 PM onwards</p><p>Tickets from &#8377;1,499</p></body></html>`;

  it("keeps the words, the title, the description and the event data, without code", () => {
    const page = pageText(html);
    expect(page.title).toBe("Sunburn Arena ft. Alan Walker | Mumbai");
    expect(page.text).toContain("Description: Live at Jio World Garden & more");
    expect(page.text).toContain('"startDate":"2026-12-20T18:00:00+05:30"');
    expect(page.text).toContain("Sunburn Arena\nSat, 20 Dec 2026\n6:00 PM onwards\nTickets from ₹1,499");
    expect(page.text).not.toContain("ignore me");
    expect(page.text).not.toContain("color:red");
    expect(page.hasPasswordField).toBe(false);
  });

  it("spots sign-in pages", () => {
    const signIn = pageText(`<form><input type="email" name="email"><input type=password name="pw"></form><p>Sign in to see your orders</p>`);
    expect(signIn.hasPasswordField).toBe(true);
    expect(looksLikeSignIn("https://www.amazon.in/gp/your-account/order-details", signIn)).toBe(true);
    expect(looksLikeSignIn("https://www.amazon.in/ap/signin?openid.return_to=x", pageText("<p>Hello</p>"))).toBe(true);
    expect(looksLikeSignIn("https://in.bookmyshow.com/events/sunburn", pageText(html))).toBe(false);
  });
});
