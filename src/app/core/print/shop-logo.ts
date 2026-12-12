/**
 * ONE shop-logo generator used by the Logo Preview, the Live Preview and the
 * global print header. Every arm of the lockup is built from constants; the
 * user's text is only mapped to outlined glyph paths, never inserted as raw
 * markup and never rendered with a browser font.
 *
 * Artwork: original SVG drawn for this project. Wordmark outlines: Poppins
 * ExtraBold (SIL Open Font License 1.1), generated into shop-logo-glyphs.ts.
 */

import { WORDMARK_FALLBACK, WORDMARK_FONT } from './shop-logo-glyphs';

export type ShopLogoMode = 'color' | 'mono';

/** Where the emblem sits relative to the wordmark. Horizontal layout only. */
export type EmblemPosition = 'front' | 'back' | 'both' | 'none';

export interface ShopEmblemPosition {
  key: EmblemPosition;
  nameKey: string;
}

export interface ShopPalette {
  key: string;
  nameKey: string;
  primary: string;
  accent: string;
}

export interface ShopEmblem {
  key: string;
  nameKey: string;
  draw: (palette: ShopPalette) => string;
}

export interface ShopLayout {
  key: string;
  nameKey: string;
}

export interface ShopLogoOptions {
  text: string;
  emblemKey?: string | null;
  paletteKey?: string | null;
  layoutKey?: string | null;
  /** Horizontal layout only; stacked and badge ignore it. */
  emblemPosition?: string | null;
  mode?: ShopLogoMode;
}

export const SHOP_PALETTES: ShopPalette[] = [
  { key: 'forest-gold', nameKey: 'print.customization.palette.forest-gold', primary: '#1d5c3f', accent: '#e2b866' },
  { key: 'maroon-gold', nameKey: 'print.customization.palette.maroon-gold', primary: '#7a1f2b', accent: '#d9a441' },
  { key: 'navy-orange', nameKey: 'print.customization.palette.navy-orange', primary: '#1f3a5f', accent: '#f08a24' },
  { key: 'teal-coral', nameKey: 'print.customization.palette.teal-coral', primary: '#0f5f5c', accent: '#f08070' },
  { key: 'purple-pink', nameKey: 'print.customization.palette.purple-pink', primary: '#4b2a6f', accent: '#e78ab8' },
  { key: 'charcoal-silver', nameKey: 'print.customization.palette.charcoal-silver', primary: '#333a40', accent: '#c9ced4' },
];

export const MONO_PALETTE: ShopPalette = {
  key: 'mono',
  nameKey: 'print.customization.palette.mono',
  primary: '#000000',
  accent: '#ffffff',
};

export const SHOP_LAYOUTS: ShopLayout[] = [
  { key: 'horizontal', nameKey: 'print.customization.layout.horizontal' },
  { key: 'stacked', nameKey: 'print.customization.layout.stacked' },
  { key: 'badge', nameKey: 'print.customization.layout.badge' },
];

export const DEFAULT_EMBLEM_KEY = 'leaf-sprig';
export const DEFAULT_PALETTE_KEY = 'forest-gold';
export const DEFAULT_LAYOUT_KEY = 'horizontal';
export const DEFAULT_EMBLEM_POSITION: EmblemPosition = 'front';

export const SHOP_EMBLEM_POSITIONS: ShopEmblemPosition[] = [
  { key: 'front', nameKey: 'print.customization.emblem.position.front' },
  { key: 'back', nameKey: 'print.customization.emblem.position.back' },
  { key: 'both', nameKey: 'print.customization.emblem.position.both' },
  { key: 'none', nameKey: 'print.customization.emblem.position.none' },
];

const STROKE = 6;
const LINE_CAP = 'stroke-linecap="round" stroke-linejoin="round"';

function bloom(p: ShopPalette, cx: number, cy: number, radius: number): string {
  return (
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${p.accent}" stroke="${p.primary}" stroke-width="4"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${Math.max(2, radius * 0.34)}" fill="${p.primary}"/>`
  );
}

export const SHOP_EMBLEMS: ShopEmblem[] = [
  {
    key: 'leaf-sprig',
    nameKey: 'print.customization.emblem.leaf-sprig',
    draw: (p) =>
      `<g ${LINE_CAP}>` +
      `<path d="M50 90 V32" fill="none" stroke="${p.primary}" stroke-width="${STROKE}"/>` +
      `<path d="M50 23 C41 21 35 27 33 36 C42 39 50 34 55 25 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M50 52 C38 46 27 48 19 56 C29 62 41 62 50 56 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M50 66 C62 60 73 62 81 70 C71 76 59 76 50 70 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M50 42 C58 36 67 36 74 42 C66 48 58 48 50 44 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M35 36 C42 39 47 39 50 38" fill="none" stroke="${p.primary}" stroke-width="2"/>` +
      `</g>`,
  },
  {
    key: 'lotus-bloom',
    nameKey: 'print.customization.emblem.lotus-bloom',
    draw: (p) =>
      `<g ${LINE_CAP}>` +
      `<path d="M50 82 C38 78 30 68 28 56 C40 57 48 64 50 82 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M50 82 C62 78 70 68 72 56 C60 57 52 64 50 82 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M50 80 C40 66 40 48 50 30 C60 48 60 66 50 80 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M50 82 C40 76 29 74 19 78 C27 87 40 90 50 82 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M50 82 C60 76 71 74 81 78 C73 87 60 90 50 82 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<circle cx="50" cy="64" r="6" fill="${p.primary}"/>` +
      `</g>`,
  },
  {
    key: 'five-petal',
    nameKey: 'print.customization.emblem.five-petal',
    draw: (p) =>
      `<g ${LINE_CAP}>` +
      `<g fill="${p.accent}" stroke="${p.primary}" stroke-width="5">` +
      [0, 72, 144, 216, 288]
        .map((angle) => `<ellipse cx="50" cy="31" rx="14" ry="21" transform="rotate(${angle} 50 50)"/>`)
        .join('') +
      `</g><circle cx="50" cy="50" r="13" fill="${p.primary}"/>` +
      `<circle cx="50" cy="50" r="5" fill="${p.accent}"/>` +
      `</g>`,
  },
  {
    key: 'marigold',
    nameKey: 'print.customization.emblem.marigold',
    draw: (p) =>
      `<g ${LINE_CAP}>` +
      `<circle cx="50" cy="50" r="30" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      [0, 45, 90, 135, 180, 225, 270, 315]
        .map((angle) => `<ellipse cx="50" cy="25" rx="9" ry="14" transform="rotate(${angle} 50 50)" fill="${p.accent}" stroke="${p.primary}" stroke-width="3"/>`)
        .join('') +
      `<circle cx="50" cy="50" r="12" fill="${p.primary}"/>` +
      `<circle cx="50" cy="50" r="5" fill="${p.accent}"/>` +
      `</g>`,
  },
  {
    key: 'jasmine-string',
    nameKey: 'print.customization.emblem.jasmine-string',
    draw: (p) => {
      const flowers: Array<[number, number]> = [
        [24, 32],
        [27, 48],
        [35, 61],
        [50, 68],
        [65, 61],
        [73, 48],
        [76, 32],
      ];
      return (
        `<g ${LINE_CAP}>` +
        `<path d="M22 24 C30 72 70 72 78 24" fill="none" stroke="${p.primary}" stroke-width="4"/>` +
        flowers.map(([x, y]) => bloom(p, x, y, 8)).join('') +
        `</g>`
      );
    },
  },
  {
    key: 'flower-basket',
    nameKey: 'print.customization.emblem.flower-basket',
    draw: (p) => {
      const flowers: Array<[number, number]> = [
        [34, 34],
        [50, 26],
        [66, 34],
      ];
      return (
        `<g ${LINE_CAP}>` +
        `<path d="M20 46 H80 L72 84 H28 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
        `<path d="M32 46 C32 22 68 22 68 46" fill="none" stroke="${p.primary}" stroke-width="5"/>` +
        `<path d="M28 58 H72 M32 70 H68" fill="none" stroke="${p.primary}" stroke-width="3"/>` +
        flowers.map(([x, y]) => bloom(p, x, y, 9)).join('') +
        `</g>`
      );
    },
  },
  {
    key: 'bouquet',
    nameKey: 'print.customization.emblem.bouquet',
    draw: (p) => {
      const flowers: Array<[number, number]> = [
        [34, 34],
        [50, 24],
        [66, 34],
      ];
      return (
        `<g ${LINE_CAP}>` +
        `<path d="M50 78 V42 M50 78 L35 48 M50 78 L65 48" fill="none" stroke="${p.primary}" stroke-width="4"/>` +
        `<path d="M37 74 L50 92 L63 74 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
        flowers.map(([x, y]) => bloom(p, x, y, 10)).join('') +
        `<path d="M35 48 C40 56 44 62 50 78 C56 62 60 56 65 48" fill="none" stroke="${p.primary}" stroke-width="3"/>` +
        `</g>`
      );
    },
  },
  {
    key: 'flower-sack',
    nameKey: 'print.customization.emblem.flower-sack',
    draw: (p) =>
      `<g ${LINE_CAP}>` +
      `<path d="M28 30 C22 40 20 52 24 66 C28 79 39 85 50 85 C61 85 72 79 76 66 C80 52 78 40 72 30 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M30 30 L36 20 H64 L70 30" fill="none" stroke="${p.primary}" stroke-width="5"/>` +
      `<path d="M36 30 C38 39 62 39 64 30" fill="none" stroke="${p.primary}" stroke-width="4"/>` +
      bloom(p, 50, 58, 13) +
      `</g>`,
  },
  {
    key: 'balance-scale',
    nameKey: 'print.customization.emblem.balance-scale',
    draw: (p) =>
      `<g ${LINE_CAP}>` +
      `<path d="M50 18 V76 M28 76 H72 M22 34 H78" fill="none" stroke="${p.primary}" stroke-width="6"/>` +
      `<path d="M22 34 L14 50 H30 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="4"/>` +
      `<path d="M78 34 L70 50 H86 Z" fill="${p.accent}" stroke="${p.primary}" stroke-width="4"/>` +
      bloom(p, 78, 24, 9) +
      `</g>`,
  },
];

export function paletteByKey(key: string | null | undefined): ShopPalette {
  return SHOP_PALETTES.find((palette) => palette.key === key) ?? SHOP_PALETTES[0];
}

export function emblemByKey(key: string | null | undefined): ShopEmblem {
  return SHOP_EMBLEMS.find((emblem) => emblem.key === key) ?? SHOP_EMBLEMS[0];
}

export function layoutByKey(key: string | null | undefined): ShopLayout {
  return SHOP_LAYOUTS.find((layout) => layout.key === key) ?? SHOP_LAYOUTS[0];
}

export function emblemPositionByKey(key: string | null | undefined): ShopEmblemPosition {
  return SHOP_EMBLEM_POSITIONS.find((position) => position.key === key) ?? SHOP_EMBLEM_POSITIONS[0];
}

function paletteFor(mode: ShopLogoMode, key: string | null | undefined): ShopPalette {
  return mode === 'mono' ? MONO_PALETTE : paletteByKey(key);
}

function svgDocument(width: number, height: number, body: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}" role="img">${body}</svg>`
  );
}

interface WordmarkResult {
  markup: string;
  width: number;
  height: number;
}

/**
 * Convert text to outlined glyph paths and fit it inside the supplied box.
 * Uses only WORDMARK_FONT glyphs (A-Z, 0-9) and a fixed '?' fallback.
 */
function renderWordmark(
  text: string,
  box: { x: number; y: number; width: number; height: number },
  fill: string,
): WordmarkResult {
  const characters = Array.from(text.toUpperCase());
  if (characters.length === 0) {
    return { markup: '', width: 0, height: 0 };
  }
  const glyphs = characters.map(
    (character) => WORDMARK_FONT.glyphs[character] ?? WORDMARK_FONT.glyphs[WORDMARK_FALLBACK],
  );
  const tracking = 22;
  const unitsWidth =
    glyphs.reduce((sum, glyph) => sum + glyph.advance, 0) + tracking * Math.max(0, glyphs.length - 1);
  const textHeightUnits = 760;
  const scale = Math.min(box.height / textHeightUnits, box.width / Math.max(1, unitsWidth));
  const width = unitsWidth * scale;
  const height = textHeightUnits * scale;
  const startX = box.x + (box.width - width) / 2;
  const baseline = box.y + (box.height - height) / 2 + height;

  let cursor = startX;
  let markup = '';
  for (const glyph of glyphs) {
    markup +=
      `<path d="${glyph.d}" fill="${fill}" ` +
      `transform="translate(${cursor.toFixed(2)} ${baseline.toFixed(2)}) scale(${scale.toFixed(4)})"/>`;
    cursor += (glyph.advance + tracking) * scale;
  }
  return { markup, width, height };
}

function horizontalLogo(
  text: string,
  emblem: ShopEmblem,
  palette: ShopPalette,
  position: EmblemPosition,
): string {
  const height = 120;
  if (position === 'none') {
    // Text only, centred in the same 3:1 box.
    const width = 360;
    const wordmark = renderWordmark(text, { x: 20, y: 18, width: 320, height: 84 }, palette.primary);
    return svgDocument(width, height, wordmark.markup);
  }
  if (position === 'both') {
    // Wider 4:1 box: emblem, wordmark, emblem.
    const width = 480;
    const wordmark = renderWordmark(text, { x: 110, y: 18, width: 260, height: 84 }, palette.primary);
    return svgDocument(
      width,
      height,
      `<g transform="translate(0 10)">${emblem.draw(palette)}</g>` +
        wordmark.markup +
        `<g transform="translate(380 10)">${emblem.draw(palette)}</g>`,
    );
  }
  if (position === 'back') {
    // Wordmark first, emblem on the right.
    const width = 360;
    const wordmark = renderWordmark(text, { x: 10, y: 18, width: 238, height: 84 }, palette.primary);
    return svgDocument(
      width,
      height,
      wordmark.markup + `<g transform="translate(260 10)">${emblem.draw(palette)}</g>`,
    );
  }
  // Front (default): emblem on the left, wordmark on the right.
  const width = 360;
  const wordmark = renderWordmark(text, { x: 112, y: 18, width: 238, height: 84 }, palette.primary);
  return svgDocument(
    width,
    height,
    `<g transform="translate(0 10)">${emblem.draw(palette)}</g>` + wordmark.markup,
  );
}

function stackedLogo(text: string, emblem: ShopEmblem, palette: ShopPalette): string {
  const width = 220;
  const height = 240;
  const wordmark = renderWordmark(text, { x: 20, y: 122, width: 180, height: 92 }, palette.primary);
  return svgDocument(
    width,
    height,
    `<g transform="translate(60 8)">${emblem.draw(palette)}</g>` + wordmark.markup,
  );
}

function badgeLogo(text: string, palette: ShopPalette): string {
  const width = 100;
  const height = 100;
  const wordmark = renderWordmark(
    text,
    { x: 16, y: 24, width: 68, height: 52 },
    '#ffffff',
  );
  return svgDocument(
    width,
    height,
    `<circle cx="50" cy="50" r="48" fill="${palette.primary}"/>` + wordmark.markup,
  );
}

export function generateShopLogoSvg(options: ShopLogoOptions): string {
  const text = (options.text ?? '').trim().toUpperCase();
  if (!text) {
    return '';
  }
  const mode: ShopLogoMode = options.mode === 'mono' ? 'mono' : 'color';
  const palette = paletteFor(mode, options.paletteKey);
  const emblem = emblemByKey(options.emblemKey);
  const layout = layoutByKey(options.layoutKey).key;
  if (layout === 'stacked') {
    return stackedLogo(text, emblem, palette);
  }
  if (layout === 'badge') {
    return badgeLogo(text, palette);
  }
  return horizontalLogo(text, emblem, palette, emblemPositionByKey(options.emblemPosition).key);
}

export function generateEmblemSvg(
  emblemKey: string | null | undefined,
  paletteKey: string | null | undefined,
  mode: ShopLogoMode = 'color',
): string {
  const palette = paletteFor(mode, paletteKey);
  const emblem = emblemByKey(emblemKey);
  return svgDocument(100, 100, emblem.draw(palette));
}
