/**
 * ONE religion-symbol registry used by the Print Customization screen and the
 * global print header. Keys are stable and saved (through a short storage code
 * that maps back to the key). The first symbol of every religion is the logo
 * that religion showed before this change, so existing shops look the same
 * until they pick another symbol.
 *
 * Artwork: original SVG drawn for this project (MIT-style project code). No
 * third-party or stock artwork was copied.
 */

export type ReligionKey = 'CHRISTIAN' | 'HINDU' | 'MUSLIM';

export interface ReligionSymbol {
  /** Stable key. Never rename: saved values reference it. */
  key: string;
  /** Short stable code stored in the existing RELIGION_LOGO column. */
  code: string;
  nameKey: string;
  /** Complete 64x64 SVG with explicit width/height. */
  svg: string;
  /** True for the additional no-circle version of a symbol. */
  outline?: boolean;
}

export interface ReligionDef {
  key: ReligionKey;
  labelKey: string;
  symbols: ReligionSymbol[];
}

const BADGE = (background: string, stroke: string, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" role="img">` +
  `<circle cx="32" cy="32" r="30" fill="${background}" stroke="${stroke}" stroke-width="2"/>` +
  `${body}</svg>`;

const TAMIL_FONT = `'Nirmala UI','Latha','Noto Sans Tamil',sans-serif`;

export const RELIGIONS: ReligionDef[] = [
  {
    key: 'CHRISTIAN',
    labelKey: 'print.customization.label.religion.christian',
    symbols: [
      {
        key: 'christian.latin-cross',
        code: 'LC',
        nameKey: 'print.customization.symbol.christian.latin-cross',
        svg: BADGE(
          '#fff7e6',
          '#d4a017',
          '<rect x="28" y="12" width="8" height="40" rx="2" fill="#c98a00"/>' +
            '<rect x="17" y="24" width="30" height="8" rx="2" fill="#c98a00"/>',
        ),
      },
      {
        key: 'christian.budded-cross',
        code: 'BC',
        nameKey: 'print.customization.symbol.christian.budded-cross',
        svg: BADGE(
          '#fff7e6',
          '#d4a017',
          '<g fill="#c98a00">' +
            '<rect x="28" y="12" width="8" height="40" rx="2"/>' +
            '<rect x="17" y="24" width="30" height="8" rx="2"/>' +
            '<circle cx="32" cy="13" r="3"/><circle cx="32" cy="51" r="3"/>' +
            '<circle cx="18" cy="28" r="3"/><circle cx="46" cy="28" r="3"/>' +
            '</g>',
        ),
      },
      {
        key: 'christian.celtic-cross',
        code: 'CC',
        nameKey: 'print.customization.symbol.christian.celtic-cross',
        svg: BADGE(
          '#f3f8f2',
          '#6b8f5a',
          '<circle cx="32" cy="28" r="10" fill="none" stroke="#5d7f4f" stroke-width="3"/>' +
            '<g fill="#5d7f4f">' +
            '<rect x="28.5" y="12" width="7" height="40" rx="1.5"/>' +
            '<rect x="16" y="24.5" width="32" height="7" rx="1.5"/>' +
            '</g>',
        ),
      },
      {
        key: 'christian.orthodox-cross',
        code: 'OC',
        nameKey: 'print.customization.symbol.christian.orthodox-cross',
        svg: BADGE(
          '#f7f3ee',
          '#9b7b5a',
          '<g fill="#8b5e3c">' +
            '<rect x="28.5" y="10" width="7" height="44" rx="1.5"/>' +
            '<rect x="20" y="18" width="24" height="5.5" rx="1.5"/>' +
            '<rect x="16" y="28" width="32" height="6" rx="1.5"/>' +
            '<rect x="20" y="41" width="24" height="5" rx="1.5" transform="rotate(-18 32 43.5)"/>' +
            '</g>',
        ),
      },
      {
        key: 'christian.jerusalem-cross',
        code: 'JC',
        nameKey: 'print.customization.symbol.christian.jerusalem-cross',
        svg: BADGE(
          '#fff7e6',
          '#d4a017',
          '<g fill="#c98a00">' +
            '<rect x="29" y="14" width="6" height="36" rx="1.5"/>' +
            '<rect x="17" y="26" width="30" height="6" rx="1.5"/>' +
            '<g transform="translate(17,17)"><rect x="3" y="0" width="2.5" height="8" rx="1"/><rect x="0" y="3" width="8" height="2.5" rx="1"/></g>' +
            '<g transform="translate(39,17)"><rect x="3" y="0" width="2.5" height="8" rx="1"/><rect x="0" y="3" width="8" height="2.5" rx="1"/></g>' +
            '<g transform="translate(17,39)"><rect x="3" y="0" width="2.5" height="8" rx="1"/><rect x="0" y="3" width="8" height="2.5" rx="1"/></g>' +
            '<g transform="translate(39,39)"><rect x="3" y="0" width="2.5" height="8" rx="1"/><rect x="0" y="3" width="8" height="2.5" rx="1"/></g>' +
            '</g>',
        ),
      },
      {
        key: 'christian.cross-pattee',
        code: 'CP',
        nameKey: 'print.customization.symbol.christian.cross-pattee',
        svg: BADGE(
          '#f8f3ea',
          '#b08a4a',
          '<path d="M28 14 L36 14 L35 25 L46 24 L46 32 L35 31 L36 50 L28 50 L29 31 L18 32 L18 24 L29 25 Z" fill="#a06a2b" stroke="#8a5620" stroke-width="1"/>',
        ),
      },
      {
        key: 'christian.ichthys',
        code: 'IC',
        nameKey: 'print.customization.symbol.christian.ichthys',
        svg: BADGE(
          '#eef7ff',
          '#5a8fc0',
          '<g fill="none" stroke="#3b78a8" stroke-width="2.5" stroke-linecap="round">' +
            '<path d="M12 32 Q24 16 42 20 L50 14 M12 32 Q24 48 42 44 L50 50 M42 20 Q36 32 42 44"/>' +
            '<circle cx="22" cy="30" r="1.8" fill="#3b78a8" stroke="none"/>' +
            '</g>',
        ),
      },
      {
        key: 'christian.dove',
        code: 'DV',
        nameKey: 'print.customization.symbol.christian.dove',
        svg: BADGE(
          '#f3f9ff',
          '#7aa7d1',
          '<g fill="#6a9ac6">' +
            '<path d="M16 38 C20 30 28 28 34 30 C38 24 44 22 48 24 C44 26 42 30 42 34 C46 36 48 40 46 44 C42 42 38 42 34 44 C28 48 20 46 16 38 Z"/>' +
            '<path d="M34 30 L28 36 L34 38 Z" fill="#f3f9ff"/>' +
            '</g><circle cx="40" cy="30" r="1.2" fill="#2f5f8f"/>',
        ),
      },
      {
        key: 'christian.praying-hands',
        code: 'PH',
        nameKey: 'print.customization.symbol.christian.praying-hands',
        svg: BADGE(
          '#fff8ef',
          '#c9a06a',
          '<g fill="none" stroke="#b07a45" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M32 16 L32 44 M27 20 L24 40 L28 46 M37 20 L40 40 L36 46 M22 28 L20 42 M42 28 L44 42"/>' +
            '<path d="M28 18 L32 14 L36 18" fill="#f2d7b8"/>' +
            '</g>',
        ),
      },
      {
        key: 'christian.holy-spirit-dove',
        code: 'HD',
        nameKey: 'print.customization.symbol.christian.holy-spirit-dove',
        svg: BADGE(
          '#eef7ff',
          '#5f93c4',
          '<g fill="none" stroke="#c98a00" stroke-width="1.6" stroke-linecap="round">' +
            '<path d="M44 15 V11 M37 18 L34 16 M51 18 L54 16"/>' +
            '<ellipse cx="44" cy="23" rx="6" ry="2"/>' +
            '</g>' +
            '<g transform="translate(0,4)">' +
            '<path d="M16 38 C20 30 28 28 34 30 C38 24 44 22 48 24 C44 26 42 30 42 34 C46 36 48 40 46 44 C42 42 38 42 34 44 C28 48 20 46 16 38 Z" fill="#cfe6fa" stroke="#2f5f8f" stroke-width="1.8" stroke-linejoin="round"/>' +
            '<path d="M34 30 L28 36 L34 38 Z" fill="#eef7ff"/>' +
            '<circle cx="40" cy="30" r="1.2" fill="#1f4f7a"/>' +
            '</g>',
        ),
      },
    ],
  },
  {
    key: 'HINDU',
    labelKey: 'print.customization.label.religion.hindu',
    symbols: [
      {
        key: 'hindu.om',
        code: 'OM',
        nameKey: 'print.customization.symbol.hindu.om',
        svg: BADGE(
          '#fff4e8',
          '#e07b00',
          '<text x="32" y="45" text-anchor="middle" font-family="\'Noto Sans Devanagari\',\'Nirmala UI\',\'Segoe UI Symbol\',serif" font-size="38" font-weight="600" fill="#d96600">\u0950</text>',
        ),
      },
      {
        key: 'hindu.namachivaya',
        code: 'NC',
        nameKey: 'print.customization.symbol.hindu.namachivaya',
        svg: BADGE(
          '#fff7e8',
          '#d97706',
          `<text x="32" y="36" text-anchor="middle" font-family="${TAMIL_FONT}" font-size="11" font-weight="700" fill="#b45309">\u0ba8\u0bae\u0b9a\u0bbf\u0bb5\u0bbe\u0baf</text>`,
        ),
      },
      {
        key: 'hindu.swastika',
        code: 'SW',
        nameKey: 'print.customization.symbol.hindu.swastika',
        svg: BADGE(
          '#fff6e6',
          '#e07b00',
          '<g fill="none" stroke="#d96a00" stroke-width="3" stroke-linecap="round">' +
            '<path d="M20 20 H32 V32 H44 M20 20 V32 H32 V44 M44 20 V28 M20 44 H28 M32 20 V28 M36 44 H44 V32"/>' +
            '</g><circle cx="32" cy="32" r="1.8" fill="#d96a00"/>',
        ),
      },
      {
        key: 'hindu.trishul',
        code: 'TR',
        nameKey: 'print.customization.symbol.hindu.trishul',
        svg: BADGE(
          '#f8f4ff',
          '#8b5cf6',
          '<g fill="none" stroke="#7c3aed" stroke-width="2.4" stroke-linecap="round">' +
            '<path d="M32 14 V50 M24 18 C24 24 28 26 32 26 C36 26 40 24 40 18 M24 18 L20 14 M40 18 L44 14 M32 26 L26 34 M32 26 L38 34 M26 34 C26 38 28 40 32 42 C36 40 38 38 38 34"/>' +
            '</g>',
        ),
      },
      {
        key: 'hindu.lotus',
        code: 'LT',
        nameKey: 'print.customization.symbol.hindu.lotus',
        svg: BADGE(
          '#fff1f5',
          '#e879a0',
          '<g fill="#f3a6bf" stroke="#d86b8f" stroke-width="1.5">' +
            '<path d="M32 18 C36 24 38 30 32 40 C26 30 28 24 32 18 Z"/>' +
            '<path d="M20 28 C26 28 30 32 32 40 C24 40 20 36 20 28 Z"/>' +
            '<path d="M44 28 C44 36 40 40 32 40 C34 32 38 28 44 28 Z"/>' +
            '<path d="M16 38 C22 34 28 36 32 42 C24 44 18 44 16 38 Z"/>' +
            '<path d="M48 38 C46 44 40 44 32 42 C36 36 42 34 48 38 Z"/>' +
            '</g>',
        ),
      },
      {
        key: 'hindu.diya',
        code: 'DY',
        nameKey: 'print.customization.symbol.hindu.diya',
        svg: BADGE(
          '#fff8e8',
          '#f59e0b',
          '<g>' +
            '<path d="M18 36 C20 44 26 48 32 48 C38 48 44 44 46 36 Z" fill="#d97706"/>' +
            '<path d="M32 16 C36 22 36 28 32 34 C28 28 28 22 32 16 Z" fill="#fb923c"/>' +
            '<path d="M32 22 C34 26 34 29 32 32 C30 29 30 26 32 22 Z" fill="#fde68a"/>' +
            '</g>',
        ),
      },
      {
        key: 'hindu.kalash',
        code: 'KL',
        nameKey: 'print.customization.symbol.hindu.kalash',
        svg: BADGE(
          '#fff7ed',
          '#ea580c',
          '<g fill="none" stroke="#c2410c" stroke-width="2" stroke-linecap="round">' +
            '<path d="M26 18 H38 L36 24 H28 Z" fill="#fed7aa"/>' +
            '<path d="M24 28 C20 32 20 42 28 46 L36 46 C44 42 44 32 40 28 Z" fill="#fdba74"/>' +
            '<path d="M28 14 C30 12 34 12 36 14 L36 18 L28 18 Z" fill="#86efac"/>' +
            '<path d="M30 10 C32 8 34 8 36 10"/>' +
            '</g>',
        ),
      },
      {
        key: 'hindu.shankh',
        code: 'SH',
        nameKey: 'print.customization.symbol.hindu.shankh',
        svg: BADGE(
          '#f0f9ff',
          '#60a5fa',
          '<g fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round">' +
            '<path d="M18 36 C18 28 26 22 38 22 C44 22 48 26 48 32 C48 40 40 46 30 46 C22 46 18 42 18 36 Z" fill="#dbeafe"/>' +
            '<path d="M28 28 C32 26 38 28 40 32 M24 36 C28 40 36 40 42 36"/>' +
            '</g>',
        ),
      },
      {
        key: 'hindu.namaste',
        code: 'NM',
        nameKey: 'print.customization.symbol.hindu.namaste',
        svg: BADGE(
          '#fff7ed',
          '#f59e0b',
          '<g fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M26 46 L26 30 L32 18 L38 30 L38 46"/>' +
            '<path d="M22 46 L26 36 M42 46 L38 36"/>' +
            '<path d="M30 24 L32 18 L34 24"/>' +
            '<path d="M20 50 H44"/>' +
            '</g>',
        ),
      },
      {
        key: 'hindu.murugan-vel',
        code: 'MV',
        nameKey: 'print.customization.symbol.hindu.murugan-vel',
        svg: BADGE(
          '#fff7e8',
          '#d97706',
          '<g fill="none" stroke="#c2410c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M32 9 C38 15 40 22 36 29 L32 32 L28 29 C24 22 26 15 32 9 Z" fill="#f59e0b"/>' +
            '<path d="M32 12 V29" stroke="#9a3412" stroke-width="1.2"/>' +
            '<path d="M32 32 V54"/>' +
            '<path d="M24 38 C27 40 30 41 32 41 C34 41 37 40 40 38"/>' +
            '<path d="M27 54 H37"/>' +
            '</g>' +
            '<circle cx="32" cy="21" r="2" fill="#9a3412"/>' +
            '<path d="M32 35 L28 39 L32 43 L36 39 Z" fill="#ea580c"/>',
        ),
      },
      {
        key: 'hindu.amman-sulam',
        code: 'AS',
        nameKey: 'print.customization.symbol.hindu.amman-sulam',
        svg: BADGE(
          '#fff1f2',
          '#e11d48',
          '<g fill="none" stroke="#be123c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M32 22 V54"/>' +
            '<path d="M30 34 C24 34 20 30 20 24 M34 34 C40 34 44 30 44 24"/>' +
            '<path d="M24 41 H40 M26 47 H38"/>' +
            '</g>' +
            '<path d="M32 8 C35 12 35 17 32 22 C29 17 29 12 32 8 Z" fill="#fb7185" stroke="#be123c" stroke-width="1.5"/>' +
            '<path d="M20 24 L17 30 L23 30 Z" fill="#be123c"/>' +
            '<path d="M44 24 L41 30 L47 30 Z" fill="#be123c"/>' +
            '<circle cx="32" cy="32" r="2" fill="#f59e0b"/>' +
            '<path d="M32 44 L29 47 L32 50 L35 47 Z" fill="#f59e0b"/>',
        ),
      },
    ],
  },
  {
    key: 'MUSLIM',
    labelKey: 'print.customization.label.religion.muslim',
    symbols: [
      {
        key: 'muslim.crescent-star',
        code: 'CS',
        nameKey: 'print.customization.symbol.muslim.crescent-star',
        svg: BADGE(
          '#eef8ef',
          '#1f8a4c',
          '<path d="M40 17 A16 16 0 1 0 40 47 A12 12 0 1 1 40 17 Z" fill="#1f8a4c"/>' +
            '<path d="M48 26 L49.1 29.8 L53 30 L49.9 32.4 L51 36.2 L48 34 L45 36.2 L46.1 32.4 L43 30 L46.9 29.8 Z" fill="#1f8a4c"/>',
        ),
      },
      {
        key: 'muslim.crescent',
        code: 'CR',
        nameKey: 'print.customization.symbol.muslim.crescent',
        svg: BADGE(
          '#eef8ef',
          '#1f8a4c',
          '<path d="M40 16 A17 17 0 1 0 40 48 A13 13 0 1 1 40 16 Z" fill="#1f8a4c"/>',
        ),
      },
      {
        key: 'muslim.eight-point-star',
        code: 'EP',
        nameKey: 'print.customization.symbol.muslim.eight-point-star',
        svg: BADGE(
          '#f0fbf4',
          '#2f9e63',
          '<g fill="#1f8a4c">' +
            '<path d="M32 14 L36 24 L46 24 L38 30 L41 40 L32 34 L23 40 L26 30 L18 24 L28 24 Z"/>' +
            '<path d="M32 18 L24 26 L24 38 L32 46 L40 38 L40 26 Z" opacity="0.9"/>' +
            '</g>',
        ),
      },
      {
        key: 'muslim.mosque-dome',
        code: 'MD',
        nameKey: 'print.customization.symbol.muslim.mosque-dome',
        svg: BADGE(
          '#f0f9f4',
          '#2f855a',
          '<g fill="#2f855a">' +
            '<path d="M22 44 V34 C22 26 27 22 32 20 C37 22 42 26 42 34 V44 Z"/>' +
            '<rect x="18" y="44" width="28" height="4" rx="1"/>' +
            '<path d="M32 14 L34 18 L30 18 Z"/>' +
            '</g>',
        ),
      },
      {
        key: 'muslim.mosque-minarets',
        code: 'MM',
        nameKey: 'print.customization.symbol.muslim.mosque-minarets',
        svg: BADGE(
          '#f0f9f4',
          '#2f855a',
          '<g fill="#2f855a">' +
            '<rect x="16" y="24" width="4" height="22"/>' +
            '<rect x="44" y="24" width="4" height="22"/>' +
            '<path d="M24 46 V34 C24 28 28 24 32 22 C36 24 40 28 40 34 V46 Z"/>' +
            '<rect x="14" y="46" width="36" height="3" rx="1"/>' +
            '<circle cx="18" cy="22" r="2"/><circle cx="46" cy="22" r="2"/>' +
            '<path d="M32 16 L33.5 20 L30.5 20 Z"/>' +
            '</g>',
        ),
      },
      {
        key: 'muslim.kaaba',
        code: 'KB',
        nameKey: 'print.customization.symbol.muslim.kaaba',
        svg: BADGE(
          '#f6f6f6',
          '#555',
          '<g>' +
            '<rect x="22" y="24" width="20" height="22" rx="1" fill="#2d2d2d"/>' +
            '<rect x="22" y="28" width="20" height="3" fill="#d4af37"/>' +
            '<rect x="30" y="36" width="4" height="6" rx="1" fill="#d4af37"/>' +
            '</g>',
        ),
      },
      {
        key: 'muslim.crescent-mosque-stars',
        code: 'CM',
        nameKey: 'print.customization.symbol.muslim.crescent-mosque-stars',
        svg: BADGE(
          '#ecfdf5',
          '#2f855a',
          '<path d="M44 14 A7 7 0 1 0 44 28 A5.5 5.5 0 1 1 44 14 Z" fill="#1f8a4c"/>' +
            '<path d="M18 48 V38 C18 32 23 28 28 26 C33 28 38 32 38 38 V48 Z" fill="#2f855a"/>' +
            '<rect x="16" y="48" width="24" height="2.5" rx="1" fill="#2f855a"/>' +
            '<circle cx="46" cy="34" r="1.5" fill="#d4af37"/>' +
            '<circle cx="50" cy="40" r="1" fill="#d4af37"/>',
        ),
      },
      {
        key: 'muslim.786',
        code: '78',
        nameKey: 'print.customization.symbol.muslim.786',
        svg: BADGE(
          '#f0fbf4',
          '#2f855a',
          '<text x="32" y="38" text-anchor="middle" font-family="Georgia,\'Times New Roman\',serif" font-size="22" font-weight="700" fill="#1f7a45">786</text>',
        ),
      },
    ],
  },
];

/**
 * Additional circle-free version of every symbol above.
 *
 * <p>They are appended after the existing symbols, so the first symbol (and
 * therefore every saved value) still resolves exactly as before. Codes are the
 * stable values N1, N2, N3... in registry order; new symbols can therefore add
 * N10, N11 and so on without changing any earlier code.</p>
 */
const BADGE_CIRCLE = /^<svg[^>]*><circle cx="32" cy="32" r="30"[^>]*\/>/;

function withoutBadge(svg: string): string {
  const body = svg.replace(BADGE_CIRCLE, '').replace(/<\/svg>$/, '');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" ` +
    `viewBox="0 0 64 64" role="img">${body}</svg>`
  );
}

for (const religion of RELIGIONS) {
  const badgeSymbols = [...religion.symbols];
  religion.symbols.push(
    ...badgeSymbols.map((symbol, index) => ({
      key: `${symbol.key}.plain`,
      code: `N${index + 1}`,
      nameKey: symbol.nameKey,
      outline: true,
      svg: withoutBadge(symbol.svg),
    })),
  );
}

export function religionByKey(key: string | null | undefined): ReligionDef | undefined {
  return RELIGIONS.find((religion) => religion.key === key);
}

export function defaultSymbol(religion: string | null | undefined): ReligionSymbol | undefined {
  return religionByKey(religion)?.symbols[0];
}

export function symbolByKey(
  religion: string | null | undefined,
  symbolKey: string | null | undefined,
): ReligionSymbol | undefined {
  const definition = religionByKey(religion);
  if (!definition) {
    return undefined;
  }
  return definition.symbols.find((symbol) => symbol.key === symbolKey) ?? definition.symbols[0];
}

export function symbolByCode(
  religion: string | null | undefined,
  code: string | null | undefined,
): ReligionSymbol | undefined {
  const definition = religionByKey(religion);
  if (!definition) {
    return undefined;
  }
  const normalized = (code ?? '').trim().toUpperCase();
  return definition.symbols.find((symbol) => symbol.code === normalized) ?? definition.symbols[0];
}
