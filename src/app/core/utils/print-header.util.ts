import { PrintHeader } from '../models/print-header';
import { ShopProfile } from '../models/shop-profile';
import { symbolByCode } from '../print/religion-symbols';
import {
  DEFAULT_EMBLEM_KEY,
  DEFAULT_EMBLEM_POSITION,
  DEFAULT_LAYOUT_KEY,
  DEFAULT_PALETTE_KEY,
  SHOP_EMBLEMS,
  SHOP_EMBLEM_POSITIONS,
  SHOP_LAYOUTS,
  SHOP_PALETTES,
  generateShopLogoSvg,
} from '../print/shop-logo';
import { svgToDataUri } from '../print/print-svg.util';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function indexKey<T extends { key: string }>(items: T[], raw: string | null | undefined, fallback: string): string {
  const index = Number.parseInt((raw ?? '').trim(), 10) - 1;
  return items[index]?.key ?? fallback;
}

function emblemPositionKey(raw: string | null | undefined): string {
  return indexKey(SHOP_EMBLEM_POSITIONS, raw, DEFAULT_EMBLEM_POSITION);
}

/**
 * ONE shared shop-header builder for every print in the app.
 *
 * <p>All print screens go through ReceiptService, which calls this function.
 * It renders the eight optional lines from the saved Print Customization and
 * skips empty fields completely. When the group has no configuration (or the
 * backend could not load one) it falls back to the old shop-profile header, so
 * no print ever loses its shop name.</p>
 *
 * <p>Only this block is header-specific; title/bill/date/table/totals/footer
 * HTML stays in each screen and is untouched.</p>
 */
export function buildPrintHeaderHtml(
  header: PrintHeader | null | undefined,
  profile: ShopProfile,
  mobileLabel: string,
): string {
  const shopName = text(header?.shopName);
  if (header?.configured && shopName) {
    return customHeaderHtml(header, shopName);
  }
  return legacyHeaderHtml(profile, mobileLabel);
}

function customHeaderHtml(header: PrintHeader, shopName: string): string {
  let html = `<div class="rcpt-shop">`;

  const religionSymbol = symbolByCode(header.religionLogo, header.religionSymbol);
  const religionLogo = religionSymbol
    ? svgToDataUri(religionSymbol.svg)
    : text(header.religionLogoDataUri) || text(header.religionLogoPath);
  if (religionLogo) {
    html += `<img class="rcpt-religion-logo" src="${escape(religionLogo)}" alt="">`;
  }

  const sentence = text(header.religionSentence);
  if (sentence) {
    html += `<div class="rcpt-religion-sentence">${escape(sentence)}</div>`;
  }

  const logoText = text(header.shopLogoText);
  const logoDataUri = text(header.shopLogoDataUri);
  const hasChoices =
    !!text(header.shopLogoEmblem) ||
    !!text(header.shopLogoPalette) ||
    !!text(header.shopLogoLayout);
  if (logoText && (hasChoices || !logoDataUri)) {
    const layoutKey = indexKey(SHOP_LAYOUTS, header.shopLogoLayout, DEFAULT_LAYOUT_KEY);
    const svg = generateShopLogoSvg({
      text: logoText,
      emblemKey: indexKey(SHOP_EMBLEMS, header.shopLogoEmblem, DEFAULT_EMBLEM_KEY),
      paletteKey: indexKey(SHOP_PALETTES, header.shopLogoPalette, DEFAULT_PALETTE_KEY),
      layoutKey,
      emblemPosition: emblemPositionKey(header.shopLogoEmblemPosition),
      mode: 'color',
    });
    if (svg) {
      html += `<img class="rcpt-shop-logo rcpt-shop-logo-${escape(layoutKey)}" src="${escape(svgToDataUri(svg))}" alt="">`;
    }
  } else if (logoDataUri) {
    html += `<img class="rcpt-shop-logo" src="${escape(logoDataUri)}" alt="">`;
  } else if (logoText) {
    const color = text(header.shopLogoColor);
    const style = color && HEX_COLOR.test(color) ? ` style="background:${color}"` : '';
    html += `<div class="rcpt-shop-logo rcpt-shop-logo-text"${style}>${escape(logoText)}</div>`;
  }

  html += `<h2>${escape(shopName)}</h2>`;

  const addLine = (value: string | null | undefined, cssClass = 'rcpt-shop-line'): void => {
    const line = text(value);
    if (line) {
      html += `<div class="${cssClass}">${escape(line)}</div>`;
    }
  };
  addLine(header.shopAddress);
  addLine(header.shopDistrict);
  addLine(header.shopState);

  const mobiles = (header.mobileNumbers ?? []).map((number) => text(number)).filter((n) => !!n);
  if (mobiles.length > 0) {
    html += `<div class="rcpt-shop-line rcpt-shop-mobile">${escape(mobiles.join(' / '))}</div>`;
  }

  return `${html}</div>`;
}

/** Pre-Phase-2 header, kept as the safe fallback when no configuration exists. */
function legacyHeaderHtml(profile: ShopProfile, mobileLabel: string): string {
  let html = `<div class="rcpt-shop"><h2>${escape(profile.shopName)}</h2>`;
  const address = text(profile.shopAddress);
  if (address) {
    html += `<p>${escape(address)}</p>`;
  }
  const contact = text(profile.contactNo);
  if (contact) {
    html += `<p>${escape(`${mobileLabel}: ${contact}`)}</p>`;
  }
  return `${html}</div>`;
}

function text(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function escape(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
