// Calendy's logo mark, "Month" (D-095): a calendar page whose last block of days is one bold
// tick, as if the days ahead are already taken care of. It is drawn once, here, on a 100 x 100
// grid. The web app draws it from these numbers, and `pnpm logo:assets` turns it into the icon
// files for both apps, so every copy of the logo matches.
//
// Only type imports here: scripts/logo-assets.mjs loads this file directly with Node.
import type { colours } from "./tokens";

const PAGE = { x: 12, y: 12, size: 76, radius: 18 } as const;
const HEADER_HEIGHT = 21;
const DAY = { size: 10.5, gap: 4.5, radius: 2.8 } as const;
const TICK_WIDTH = 8;
const HOLE_RADIUS = 3.2;

const round = (n: number) => Math.round(n * 100) / 100;
const fine = (n: number) => Math.round(n * 10000) / 10000;

// Four columns by three rows of days, under the header. The bottom-right two-by-two block of days
// is where the tick goes.
const gridLeft = 50 - (4 * DAY.size + 3 * DAY.gap) / 2;
const gridTop = PAGE.y + HEADER_HEIGHT + 8;
const step = DAY.size + DAY.gap;
const days: { x: number; y: number }[] = [];
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 4; col++) {
    if (row >= 1 && col >= 2) continue;
    days.push({ x: round(gridLeft + col * step), y: round(gridTop + row * step) });
  }
}
const block = { x: gridLeft + 2 * step, y: gridTop + step, size: 2 * DAY.size + DAY.gap };
const tick = (
  [
    [0.12, 0.52],
    [0.4, 0.8],
    [0.92, 0.18],
  ] as const
).map(([fx, fy]) => [round(block.x + block.size * fx), round(block.y + block.size * fy)] as const);

const { x: L, y: T, size: S, radius: R } = PAGE;

/** The mark's parts, in grid units. */
export const LOGO = {
  /** The box the mark fills; use it as the viewBox to draw the mark edge to edge. */
  box: { x: L, y: T, size: S },
  page: PAGE,
  /** The darker band across the top of the page. */
  header: `M${L} ${T + R}a${R} ${R} 0 0 1 ${R}-${R}h${S - 2 * R}a${R} ${R} 0 0 1 ${R} ${R}v${HEADER_HEIGHT - R}H${L}z`,
  headerHeight: HEADER_HEIGHT,
  /** The two binding holes in the header. */
  holes: [
    { cx: 34, cy: T + HEADER_HEIGHT / 2, r: HOLE_RADIUS },
    { cx: 66, cy: T + HEADER_HEIGHT / 2, r: HOLE_RADIUS },
  ],
  day: DAY,
  days,
  /** A round-capped line through these points. */
  tick: { points: tick.map(([x, y]) => `${x},${y}`).join(" "), width: TICK_WIDTH },
} as const;

/** What each part of the mark is filled with. */
export interface LogoPalette {
  page: string;
  header: string;
  day: string;
  tick: string;
}

type Colours = (typeof colours)[keyof typeof colours];

/** The mark's colours on the page background, for the light or dark design colours. */
export function logoPalette(c: Colours): LogoPalette {
  return { page: c.logoPage, header: c.logoHeader, day: c.logoDay, tick: c.logoTick };
}

/** The mark's colours on its forest app-icon tile (the same in light and dark). */
export function logoTilePalette(light: (typeof colours)["light"]): LogoPalette & { tile: string } {
  return { tile: light.accent, page: light.onAccent, header: light.sageDeep, day: light.sageDeep, tick: light.accent };
}

export interface LogoSvgOptions {
  /** Colours for each part. Leave out and pass `mono` for the one-colour version. */
  palette?: LogoPalette;
  /** One colour, with the header line, holes, days and tick cut out (for notification icons). */
  mono?: string;
  /** The mark's width as a share of the canvas, from 0 to 1. By default it fills the canvas. */
  scale?: number;
  /** A fill behind the mark, and its corner radius as a share of the canvas. */
  background?: string;
  radius?: number;
  /** Pixel width and height to write on the SVG. */
  size?: number;
  /** An accessible name. Without one the SVG is marked decorative. */
  title?: string;
}

/** The mark as a standalone SVG document on a 100 x 100 canvas. */
export function logoSvg(options: LogoSvgOptions): string {
  const { palette, mono, scale = 1, background, radius = 0, size, title } = options;
  if (!palette === !mono) throw new Error("Pass either a palette or a mono colour.");
  const k = (100 * scale) / S;
  const t = fine(50 - 50 * scale - L * k);
  const rect = (x: number, y: number, w: number, h: number, r: number, fill: string) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const holes = (fill: string) => LOGO.holes.map((h) => `<circle cx="${h.cx}" cy="${h.cy}" r="${h.r}" fill="${fill}"/>`).join("");
  const dayRects = (fill: string) => LOGO.days.map((d) => rect(d.x, d.y, DAY.size, DAY.size, DAY.radius, fill)).join("");
  const tickLine = (stroke: string) =>
    `<polyline points="${LOGO.tick.points}" fill="none" stroke="${stroke}" stroke-width="${TICK_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>`;

  let mark: string;
  if (palette) {
    mark =
      rect(L, T, S, S, R, palette.page) +
      `<path d="${LOGO.header}" fill="${palette.header}"/>` +
      holes(palette.page) +
      dayRects(palette.day) +
      tickLine(palette.tick);
  } else {
    // A thin gap under the header stands in for its change of colour.
    const cut =
      `<rect x="${L}" y="${T + HEADER_HEIGHT}" width="${S}" height="2.6" fill="#000"/>` + holes("#000") + dayRects("#000") + tickLine("#000");
    mark =
      `<mask id="calendy-logo-cut" maskUnits="userSpaceOnUse" x="${L}" y="${T}" width="${S}" height="${S}">` +
      rect(L, T, S, S, R, "#fff") +
      cut +
      `</mask>` +
      `<rect x="${L}" y="${T}" width="${S}" height="${S}" fill="${mono}" mask="url(#calendy-logo-cut)"/>`;
  }

  const attrs = [
    `xmlns="http://www.w3.org/2000/svg"`,
    `viewBox="0 0 100 100"`,
    size ? `width="${size}" height="${size}"` : "",
    title ? `role="img" aria-label="${title}"` : `aria-hidden="true"`,
  ].filter(Boolean);
  const back = background ? rect(0, 0, 100, 100, radius * 100, background) : "";
  return `<svg ${attrs.join(" ")}>${back}<g transform="translate(${t} ${t}) scale(${fine(k)})">${mark}</g></svg>`;
}
