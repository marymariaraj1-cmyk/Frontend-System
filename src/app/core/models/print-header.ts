/**
 * Ready-to-render header returned by GET /api/print-header.
 * The backend has already split the mobile numbers and built the logo data
 * URIs, so prints never rebuild them.
 */
export interface PrintHeader {
  configured: boolean;
  religionLogo?: string | null;
  /** Stable short code for the selected religion symbol. */
  religionSymbol?: string | null;
  religionSentence?: string | null;
  religionLogoPath?: string | null;
  religionLogoDataUri?: string | null;
  shopLogoText?: string | null;
  /** 1-9 emblem index, 1-6 palette index, 1-3 layout index. */
  shopLogoEmblem?: string | null;
  shopLogoPalette?: string | null;
  shopLogoLayout?: string | null;
  /** 1-4 emblem position (1=front, 2=back, 3=both, 4=none). Horizontal only. */
  shopLogoEmblemPosition?: string | null;
  shopLogoColor?: string | null;
  shopLogoDataUri?: string | null;
  shopName?: string | null;
  shopAddress?: string | null;
  shopDistrict?: string | null;
  shopState?: string | null;
  /** Thermal paper width for every print of this group. */
  paperSize?: '3in' | '4in' | null;
  mobileNumbers?: string[];
}

export const EMPTY_PRINT_HEADER: PrintHeader = {
  configured: false,
  mobileNumbers: [],
};
