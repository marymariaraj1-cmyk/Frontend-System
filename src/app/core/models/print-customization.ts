export interface PrintCustomization {
  printCustomizationId?: string;
  clientId?: number;
  groupId?: number;
  clientUsername?: string | null;
  religionLogo?: string | null;
  religionSentence?: string | null;
  shopLogoText?: string | null;
  shopLogoColor?: string | null;
  shopName: string;
  shopAddress?: string | null;
  shopDistrict?: string | null;
  shopState?: string | null;
  mobileNumbers?: string | null;
  /** Thermal paper width for every print of this group. */
  paperSize?: '3in' | '4in' | null;
  createdBy?: string | null;
  createdDate?: string | null;
  updatedBy?: string | null;
  updatedDate?: string | null;
}

export interface PrintCustomizationRequest {
  religionLogo?: string | null;
  religionSentence?: string | null;
  shopLogoText?: string | null;
  shopLogoColor?: string | null;
  shopName: string;
  shopAddress?: string | null;
  shopDistrict?: string | null;
  shopState?: string | null;
  mobileNumbers?: string | null;
  /** Thermal paper width for every print of this group. */
  paperSize?: '3in' | '4in' | null;
}
