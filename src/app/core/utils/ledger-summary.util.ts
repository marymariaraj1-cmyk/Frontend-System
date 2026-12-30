import { BuyerLedgerDetailRow, FarmerLedgerDetailRow } from '../models/ledger';

/**
 * Shared ledger summary calculation.
 *
 * Used by the Farmer Ledger and Buyer Ledger summary blocks, their header
 * Balance cards, their Print PDF / Print Image output and the Buyer Ledger
 * "Latest Entry Ledger Summary" panel, so every one of them always shows the
 * same numbers.
 *
 * Sign convention (taken from the ledger rows, not re-invented here):
 *   Farmer: positive = owed to the farmer, negative = farmer owes (Debit)
 *   Buyer : positive = buyer owes (Debit),  negative = buyer has overpaid (Credit)
 *
 * Opening balance precedence:
 *   1. OPENING_BALANCE of the first (earliest SALES_DATE) row of the set
 *   2. the carried opening supplied by the backend when the set has no rows
 *   3. 0.00
 * The configured opening balance is already folded into the first row by the
 * backend, so it is never added here (no double counting).
 *
 * Arithmetic is done in paise (integer cents) so totals and balances stay
 * exact at scale 2 instead of accumulating floating point drift.
 */

export type LedgerKind = 'farmer' | 'buyer';

export interface LedgerSummaryRow {
  salesDate?: string;
  openingBalance?: number | string | null;
  /** Farmer Flower Credit Sale */
  sales?: number | string | null;
  /** Farmer Debit */
  creditAmount?: number | string | null;
  /** Buyer Flower Purchase */
  purchase?: number | string | null;
  /** Buyer Cash Received */
  cash?: number | string | null;
}

export interface LedgerSummary {
  /** Opening Balance of the displayed set (or the carried/configured value). */
  openingBalance: number;
  /** Farmer: Flower Credit Sale. Buyer: Flower Purchase. */
  increase: number;
  /** Farmer: Debit. Buyer: Cash Received. */
  decrease: number;
  /** (Opening Balance + increase) - decrease. */
  balance: number;
}

type LedgerRow = FarmerLedgerDetailRow | BuyerLedgerDetailRow;

function toPaise(value: number | string | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }
  const numeric = typeof value === 'string' ? Number(value.trim()) : value;
  return Number.isFinite(numeric) ? Math.round(numeric * 100) : 0;
}

/** First row of the set by earliest SALES_DATE, independent of UI sorting/paging. */
function earliestRow<T extends LedgerSummaryRow>(rows: readonly T[]): T | null {
  let earliest: T | null = null;
  for (const row of rows) {
    if (!earliest) {
      earliest = row;
      continue;
    }
    if (String(row.salesDate ?? '') < String(earliest.salesDate ?? '')) {
      earliest = row;
    }
  }
  return earliest;
}

export function calculateLedgerSummary<T extends LedgerSummaryRow>(
  rows: readonly T[],
  kind: LedgerKind,
  carriedOpeningBalance: number | string | null | undefined = 0,
): LedgerSummary {
  const first = earliestRow(rows);
  const openingPaise = first
    ? toPaise(first.openingBalance)
    : toPaise(carriedOpeningBalance);

  let increasePaise = 0;
  let decreasePaise = 0;
  for (const row of rows) {
    increasePaise += kind === 'farmer' ? toPaise(row.sales) : toPaise(row.purchase);
    decreasePaise += kind === 'farmer' ? toPaise(row.creditAmount) : toPaise(row.cash);
  }

  return {
    openingBalance: openingPaise / 100,
    increase: increasePaise / 100,
    decrease: decreasePaise / 100,
    balance: (openingPaise + increasePaise - decreasePaise) / 100,
  };
}

/** The latest (last by SALES_DATE) row of the set, matching the ledger walk order. */
export function latestLedgerRow<T extends LedgerRow>(rows: readonly T[]): T | null {
  let latest: T | null = null;
  for (const row of rows) {
    if (!latest || String(row.salesDate ?? '') >= String(latest.salesDate ?? '')) {
      latest = row;
    }
  }
  return latest;
}
