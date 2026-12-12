import { Injectable, signal } from '@angular/core';

export type PaperSize = '3in' | '4in';

/** Accept the stored value, defaulting to the historical 3-inch paper. */
export function normalizePaperSize(value: string | null | undefined): PaperSize {
  return value === '4in' ? '4in' : '3in';
}

/**
 * Runtime paper width used by every print.
 *
 * <p>The value is NOT a browser preference: it is loaded per GROUP_ID from
 * BLOOMBUDDY_PRINT_CUSTOMIZATION (via the print header / print customization
 * APIs) and updated when the Print Customization screen saves. Keeping only a
 * signal avoids stale localStorage values overriding the database.</p>
 */
@Injectable({ providedIn: 'root' })
export class PaperSizeService {
  readonly size = signal<PaperSize>('3in');

  setSize(size: PaperSize | string | null | undefined): void {
    this.size.set(normalizePaperSize(size));
  }
}
