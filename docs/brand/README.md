# Calendy's logo

The logo is **Month** (D-095): a calendar page whose last block of days is one bold tick, as if the days ahead are already taken care of. It sits beside the word "Calendy" in Newsreader, the font of the headings (D-088). The options the owner compared: https://claude.ai/artifact/LtGBci8Q3AHHrSfWEHeNLQ

The mark has no letters, so it survives a new name (D-027): only the word beside it changes.

## Files

| File | Use it for |
|---|---|
| `calendy-lockup.svg`, `calendy-lockup-dark.svg` | The mark and the word together, on light or dark backgrounds |
| `calendy-mark.svg`, `calendy-mark-dark.svg` | The mark alone, on light or dark backgrounds |
| `calendy-mark-one-colour.svg` | Anywhere only one colour is possible (stamps, faxes, embossing) |
| `calendy-app-icon.svg` | The mark on its forest tile, as on phones and browser tabs |
| `calendy-play-store-icon-512.png` | The Google Play listing's app icon (Play rounds the corners itself) |

The apps' own icons are made from the same drawing: the browser tab icons in `apps/web/src/app` (`favicon.ico`, `icon.svg`, `apple-icon.png`), and the Android app icon, themed icon, splash screens and header mark in `apps/mobile/assets/images`.

## Using it

- Keep clear space around the mark of at least a quarter of its width.
- The smallest size is 16 pixels across, which is a browser tab.
- Use only the colours in these files. They come from `packages/core/src/tokens.ts` (the `logo…` colours, and the forest, sage and cream of the tile).
- Don't stretch, rotate, outline or shadow the mark, and don't set the word in another font.

## Changing it

The mark is drawn once, in `packages/core/src/logo.ts`. After changing it or its colours, run:

```bash
pnpm logo:assets
```

That redraws every file listed above. If the name changes, outline the new word first (instructions at the top of `scripts/outline-wordmark.py`), then run `pnpm logo:assets`.
