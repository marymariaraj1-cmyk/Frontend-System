export interface FarmerSalesReportItem {
  farmerId: string;
  farmerName: string;
  salesDate: string;
  flowerType: string;
  totalWeight: number;
  perKgRate: number;
  price: number;
  custName: string;
}

export interface FarmerSalesReportRow {
  farmerId: string;
  farmerName: string;
  total: number;
  commission: number;
  debit: number;
  netAmount: number;
  totalNetAmt: number;
  finalTotal: number;
  /** Present on the legacy full-report endpoint; omitted by the paged endpoint. */
  items?: FarmerSalesReportItem[];
  debitBreakdown?: string;
  debitDetails?: number[];
}

export interface BuyerSalesReportItem {
  buyerId: string;
  farmerName: string;
  salesDate: string;
  flowerType: string;
  totalWeight: number;
  perKgRate: number;
  price: number;
  custName: string;
}

export interface BuyerSalesReportRow {
  buyerId: string;
  buyerName: string;
  totalWeight: number;
  discount: number;
  totalAmount: number;
  /** Present on the legacy full-report endpoint; omitted by the paged endpoint. */
  items?: BuyerSalesReportItem[];
}

export interface ReportPage<T> {
  rows: T[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
  totals: Record<string, number>;
}

export interface FarmerSalesDetail {
  items: FarmerSalesReportItem[];
  total: number;
  commission: number;
  netAmount: number;
  debit: number;
  finalTotal: number;
  debitBreakdown?: string;
  debitDetails?: number[];
}

export interface SalesDetailsPage {
  rows: CurrentDayProfitSalesDetail[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
  totals: { price?: number; commissionAmt?: number };
}

export interface CurrentDayProfitRow {
  farmerId: string;
  farmerName: string;
  totalSalesAmt: number;
  totalNetAmt: number;
  debitAmt: number;
  finalAmt: number;
  commissionAmt: number;
}

export interface CurrentDayProfitSalesDetail {
  salesDate?: string;
  farmerId: string;
  farmerName: string;
  custName: string;
  flowerType: string;
  totalWeight: number;
  perKgRate: number;
  price: number;
}
