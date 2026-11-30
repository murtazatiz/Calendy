// Draws every logo file from the one mark in packages/core/src/logo.ts (D-101):
// the web app's tab icons, the Android app's icons and splash screens, and the master files in
// docs/brand. Run it after changing the mark or its colours:  pnpm logo:assets
//
// Needs Node 22.18 or later (it loads the TypeScript source directly) and Playwright's Chromium,
// which the web app's end-to-end tests already use.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { logoPalette, logoSvg, logoTilePalette, LOGO } from "../packages/core/src/logo.ts";
import { colours } from "../packages/core/src/tokens.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(root, "apps/web/src/app");
const mobile = join(root, "apps/mobile/assets/images");
const brand = join(root, "docs/brand");
mkdirSync(brand, { recursive: true });

const light = logoPalette(colours.light);
const dark = logoPalette(colours.dark);
const tile = logoTilePalette(colours.light);
const forest = colours.light.accent;

// The mark on its forest tile: rounded for browser tabs, square where the system rounds it.
const roundedTile = { palette: tile, background: forest, radius: 0.225, scale: 0.68 };
const squareTile = { palette: tile, background: forest, scale: 0.6 };
// Android crops adaptive icons to the phone's shape; the mark stays inside the central 66 of
// the layer's 108 units (its rounded corners reach about 61% of the way out at this size).
const adaptive = { scale: 0.5 };

const browser = await chromium.launch();
const page = await browser.newPage();

async function png(svg, size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

function write(path, data) {
  writeFileSync(path, data);
  console.log("wrote", path.slice(root.length + 1));
}

// An .ico file holding PNG images, which every current browser reads.
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, at);
    head.writeUInt8(size >= 256 ? 0 : size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((image) => image.data)]);
}

// Web app (Next.js picks these up by name).
const tabIcon = logoSvg(roundedTile);
write(join(web, "icon.svg"), tabIcon + "\n");
write(join(web, "favicon.ico"), ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(tabIcon, size) })))));
write(join(web, "apple-icon.png"), await png(logoSvg(squareTile), 180));

// Android app (see app.json).
write(join(mobile, "icon.png"), await png(logoSvg(squareTile), 1024));
write(join(mobile, "android-icon-foreground.png"), await png(logoSvg({ palette: tile, ...adaptive }), 512));
write(join(mobile, "android-icon-background.png"), await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="${forest}"/></svg>`, 512));
write(join(mobile, "android-icon-monochrome.png"), await png(logoSvg({ mono: "#000000", ...adaptive }), 512));
write(join(mobile, "splash-icon.png"), await png(logoSvg({ palette: light }), 1024));
write(join(mobile, "splash-icon-dark.png"), await png(logoSvg({ palette: dark }), 1024));
write(join(mobile, "favicon.png"), await png(tabIcon, 48));
write(join(mobile, "logo-mark.png"), await png(logoSvg({ palette: light }), 120));
write(join(mobile, "logo-mark-dark.png"), await png(logoSvg({ palette: dark }), 120));

// Master files for anything else: the Play Store listing, documents, slides.
const title = { title: "Calendy" };
write(join(brand, "calendy-mark.svg"), logoSvg({ palette: light, ...title }) + "\n");
write(join(brand, "calendy-mark-dark.svg"), logoSvg({ palette: dark, ...title }) + "\n");
write(join(brand, "calendy-mark-one-colour.svg"), logoSvg({ mono: colours.light.ink, ...title }) + "\n");
write(join(brand, "calendy-app-icon.svg"), logoSvg({ ...roundedTile, ...title }) + "\n");
write(join(brand, "calendy-play-store-icon-512.png"), await png(logoSvg(squareTile), 512));

// The lockup: the mark standing on the word's baseline, a little taller than its capitals.
const word = JSON.parse(readFileSync(join(root, "scripts/logo-wordmark.json"), "utf8"));
function lockup(palette, ink) {
  const k = 10.2; // word units (1000 per em) per grid unit of the mark
  const gap = 230;
  const { size } = LOGO.box;
  const markWidth = size * k;
  const [wx0, wy0, wx1, wy1] = word.bounds;
  const top = Math.min(-size * k, wy0);
  const pad = 60;
  const textX = markWidth + gap - wx0;
  const width = textX + wx1;
  const viewBox = [-pad, Math.round(top - pad), Math.round(width + 2 * pad), Math.round(wy1 - top + 2 * pad)];
  const mark = logoSvg({ palette }).replace(/^<svg[^>]*>|<\/svg>$/g, "");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.join(" ")}" role="img" aria-label="Calendy">` +
    // logoSvg draws on a 100-unit canvas with the mark filling it; place that canvas on the baseline.
    `<g transform="translate(0 ${-markWidth}) scale(${markWidth / 100})">${mark}</g>` +
    `<path transform="translate(${textX} 0)" d="${word.d}" fill="${ink}"/></svg>\n`
  );
}
write(join(brand, "calendy-lockup.svg"), lockup(light, colours.light.ink));
write(join(brand, "calendy-lockup-dark.svg"), lockup(dark, colours.dark.ink));

await browser.close();
