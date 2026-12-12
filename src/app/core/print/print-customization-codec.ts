/**
 * One helper for the two existing print-customization string columns.
 *
 * The database has no room for four extra choice columns (and this change is
 * not allowed to run DDL), so the choices ride inside the existing fields:
 *
 *   RELIGION_LOGO : "CHRISTIAN|LC"  (religion + stable 2-char symbol code)
 *   SHOP_LOGO_TEXT: "YMM|1161"     (text + emblem + palette + layout + emblem position)
 *
 * Every reader goes through this module. Old 3-digit values decode to the new
 * default look (first symbol, leaf sprig, Forest & Gold, Horizontal, emblem in
 * front). The 4th digit is only meaningful for the Horizontal layout; Stacked
 * and Badge ignore it.
 */

import {
  RELIGIONS,
  ReligionKey,
  defaultSymbol,
  religionByKey,
  symbolByCode,
} from './religion-symbols';
import {
  DEFAULT_EMBLEM_KEY,
  DEFAULT_EMBLEM_POSITION,
  DEFAULT_LAYOUT_KEY,
  DEFAULT_PALETTE_KEY,
  EmblemPosition,
  SHOP_EMBLEMS,
  SHOP_EMBLEM_POSITIONS,
  SHOP_LAYOUTS,
  SHOP_PALETTES,
  emblemByKey,
  emblemPositionByKey,
  layoutByKey,
  paletteByKey,
} from './shop-logo';

export interface ReligionChoice {
  religion: ReligionKey | '';
  symbolKey: string;
}

export interface ShopLogoChoice {
  text: string;
  emblemKey: string;
  paletteKey: string;
  layoutKey: string;
  /** Horizontal layout only. */
  emblemPosition: EmblemPosition;
}

export function decodeReligionValue(raw: string | null | undefined): ReligionChoice {
  const value = (raw ?? '').trim();
  if (!value) {
    return { religion: '', symbolKey: '' };
  }
  const [religionPart, code] = value.split('|', 2);
  const religion = (religionPart ?? '').trim().toUpperCase();
  const definition = religionByKey(religion);
  if (!definition) {
    return { religion: '', symbolKey: '' };
  }
  return {
    religion: definition.key,
    symbolKey: (symbolByCode(definition.key, code) ?? defaultSymbol(definition.key))!.key,
  };
}

export function encodeReligionValue(religion: string | null | undefined, symbolKey: string | null | undefined): string | null {
  const key = (religion ?? '').trim().toUpperCase();
  if (!religionByKey(key)) {
    return null;
  }
  const symbol = (religionByKey(key)?.symbols ?? []).find((item) => item.key === symbolKey)
    ?? defaultSymbol(key);
  return symbol ? `${key}|${symbol.code}` : key;
}

export function decodeShopLogoValue(raw: string | null | undefined): ShopLogoChoice {
  const value = (raw ?? '').trim();
  if (!value) {
    return {
      text: '',
      emblemKey: DEFAULT_EMBLEM_KEY,
      paletteKey: DEFAULT_PALETTE_KEY,
      layoutKey: DEFAULT_LAYOUT_KEY,
      emblemPosition: DEFAULT_EMBLEM_POSITION,
    };
  }
  const [textPart, codePart] = value.split('|', 2);
  const text = (textPart ?? '').trim().toUpperCase();
  const code = /^\d{3,4}$/.test((codePart ?? '').trim()) ? (codePart ?? '').trim() : '111';
  const emblemIndex = Number(code[0]) - 1;
  const paletteIndex = Number(code[1]) - 1;
  const layoutIndex = Number(code[2]) - 1;
  // Old 3-digit codes have no position digit: default to "front".
  const positionIndex = Number(code[3] ?? '1') - 1;
  return {
    text,
    emblemKey: SHOP_EMBLEMS[emblemIndex]?.key ?? DEFAULT_EMBLEM_KEY,
    paletteKey: SHOP_PALETTES[paletteIndex]?.key ?? DEFAULT_PALETTE_KEY,
    layoutKey: SHOP_LAYOUTS[layoutIndex]?.key ?? DEFAULT_LAYOUT_KEY,
    emblemPosition: SHOP_EMBLEM_POSITIONS[positionIndex]?.key ?? DEFAULT_EMBLEM_POSITION,
  };
}

export function encodeShopLogoValue(
  text: string | null | undefined,
  emblemKey: string | null | undefined,
  paletteKey: string | null | undefined,
  layoutKey: string | null | undefined,
  emblemPosition?: string | null,
): string | null {
  const normalized = (text ?? '').trim().toUpperCase();
  if (!normalized) {
    return null;
  }
  const emblemIndex = Math.max(0, SHOP_EMBLEMS.findIndex((item) => item.key === emblemByKey(emblemKey).key));
  const paletteIndex = Math.max(0, SHOP_PALETTES.findIndex((item) => item.key === paletteByKey(paletteKey).key));
  const layoutIndex = Math.max(0, SHOP_LAYOUTS.findIndex((item) => item.key === layoutByKey(layoutKey).key));
  const positionIndex = Math.max(
    0,
    SHOP_EMBLEM_POSITIONS.findIndex((item) => item.key === emblemPositionByKey(emblemPosition).key),
  );
  return `${normalized}|${emblemIndex + 1}${paletteIndex + 1}${layoutIndex + 1}${positionIndex + 1}`;
}

/** All religions in their existing dropdown order. */
export const RELIGION_OPTIONS = RELIGIONS.map((religion) => ({
  value: religion.key,
  labelKey: religion.labelKey,
}));
