/**
 * Deterministic shop-logo color derived from the logo text.
 *
 * The backend SVG endpoint (GET /api/logo/{text}) must use the exact same
 * algorithm so the on-screen preview matches the stored/printed logo:
 *   - uppercase the text
 *   - hash = (hash * 31 + UTF-16 code unit) unsigned 32-bit
 *   - hue = hash % 360, saturation 62%, lightness 38%
 */
export function logoColor(text: string): string {
  const normalized = (text ?? '').trim().toUpperCase();
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (Math.imul(hash, 31) + normalized.charCodeAt(i)) >>> 0;
  }
  const hue = hash % 360;
  return hslToHex(hue, 62, 38);
}

export function shopLogoInitials(text: string): string {
  return (text ?? '').trim().toUpperCase();
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const s = saturation / 100;
  const l = lightness / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (value: number): string =>
    Math.round((value + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
