import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { BuyerLedgerDetailRow, BuyerSalesItem, LedgerDetailData } from '../../core/models/ledger';
import { calculateLedgerSummary, latestLedgerRow } from '../../core/utils/ledger-summary.util';
import { ReceiptPrintButtonsComponent } from '../../core/components/receipt-print-buttons/receipt-print-buttons.component';
import { DataTableComponent, DataTableColumn } from '../../core/components/data-table/data-table.component';
import { DraggableDirective } from '../../core/directives/draggable.directive';
import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { DateFormatPipe } from '../../core/pipes/date-format.pipe';
import { BuyerLedgerService } from '../../core/services/buyer-ledger.service';
import { I18nService } from '../../core/services/i18n.service';
import { LedgerNavService } from '../../core/services/ledger-nav.service';
import { ReceiptFormat, ReceiptService } from '../../core/services/receipt.service';
import { ToastService } from '../../core/services/toast.service';
import { formatCurrency } from '../../core/utils/currency-format.util';
import { formatDate } from '../../core/utils/date.util';
import { extractErrorMessage } from '../../core/utils/http-error.util';
import { formatWeightFixed } from '../../core/utils/round-off.util';

@Component({
  selector: 'app-buyer-ledger-detail',
  standalone: true,
  imports: [I18nPipe, DateFormatPipe, DraggableDirective, FormsModule, ReceiptPrintButtonsComponent, DataTableComponent],
  templateUrl: './buyer-ledger-detail.html',
  styleUrl: './buyer-ledger-detail.css',
})
export class BuyerLedgerDetailComponent implements OnInit {
  private readonly service = inject(BuyerLedgerService);
  private readonly router = inject(Router);
  private readonly ledgerNav = inject(LedgerNavService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly receipt = inject(ReceiptService);

  protected readonly formatCurrency = formatCurrency;
  protected readonly formatWeightFixed = formatWeightFixed;
  protected readonly buyerId = signal('');
  protected readonly buyerName = signal('');
  protected readonly rows = signal<BuyerLedgerDetailRow[]>([]);
  /** Opening carried into the displayed set when it has no rows (backend fallback). */
  protected readonly carriedOpening = signal(0);
  protected readonly loading = signal(false);
  protected readonly loaded = signal(false);

  protected readonly popupOpen = signal(false);
  protected readonly popupLoading = signal(false);
  protected readonly popupTitle = signal('');
  protected readonly popupItems = signal<BuyerSalesItem[]>([]);
  protected readonly currentSalesDate = signal('');
  protected readonly popupLedgerActive = signal<string | undefined>(undefined);
  protected readonly source = signal<'ledger' | 'report'>('ledger');
  protected readonly showClosed = signal(false);

  protected readonly period = signal<'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'>('monthly');
  protected readonly fromDate = signal(this.toDateStr(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  protected readonly toDate = signal(this.toDateStr(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)));

  private applyingPeriod = false;

  ngOnInit(): void {
    const ctx = this.ledgerNav.buyer();
    if (ctx) {
      this.buyerId.set(ctx.id);
      this.buyerName.set(ctx.name);
      this.source.set(ctx.source);
    }
    // Fallback to sessionStorage so a refreshed page (no in-memory context) still restores correctly.
    if (!this.buyerId() && !ctx) {
      const stored = sessionStorage.getItem('bb_buyer_ledger');
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as { buyerId?: string; buyerName?: string; source?: string };
          this.buyerId.set(parsed.buyerId ?? '');
          this.buyerName.set(parsed.buyerName ?? '');
          this.source.set(parsed.source === 'report' ? 'report' : 'ledger');
        } catch {
          // ignore
        }
      }
    }
    if (this.buyerId()) {
      this.loadDetail();
    }
  }

  protected isReport(): boolean {
    return this.source() === 'report';
  }

  // Cash / UPI payment buyers (credit-only entries) shown in the buyer ledger report alone.
  protected isPaymentBuyer(): boolean {
    const name = (this.buyerName() ?? '').trim().toLowerCase();
    if (!name) {
      return false;
    }
    const excluded = ['cash', 'upi', 'google pay', 'gpay', 'phonepe', 'paytm', 'online', 'card', 'neft', 'rtgs', 'imps'];
    return excluded.some((ex) => name.includes(ex));
  }

  protected toggleClosed(): void {
    this.showClosed.set(!this.showClosed());
  }

  protected displayRows = computed<BuyerLedgerDetailRow[]>(() => {
    if (this.isReport()) {
      return this.rows();
    }
    return this.showClosed() ? this.rows() : this.rows().filter((row) => this.isActive(row));
  });

  /** Single source of truth for the summary, the header cards and the print. */
  protected readonly summary = computed(() =>
    calculateLedgerSummary(this.totalBase(), 'buyer', this.openingForEmptyBase()),
  );

  /** Latest Entry panel values, calculated by the same shared function. */
  protected readonly latestSummary = computed(() => {
    const last = this.latestEntry();
    return last ? calculateLedgerSummary([last], 'buyer') : null;
  });

  protected readonly columns = computed<DataTableColumn[]>(() =>
    this.isReport()
      ? [
          {
            key: 'sno',
            header: 'txn.sno',
            type: 'text',
            align: 'center',
            width: '50px',
            sortable: false,
            filterable: false,
          },
          {
            key: 'salesDate',
            header: 'ledger.report.col.sales.date',
            type: 'date',
          },
          {
            key: 'cash',
            header: 'ledger.report.col.credit.amt',
            type: 'currency',
            className: 'amount-col',
          },
          {
            key: 'purchase',
            header: 'ledger.report.col.debit.amt',
            type: 'currency',
            className: 'amount-col',
          },
        ]
      : [
          {
            key: 'sno',
            header: 'txn.sno',
            type: 'text',
            align: 'center',
            width: '50px',
            sortable: false,
            filterable: false,
          },
          {
            key: 'salesDate',
            header: 'ledger.report.col.sales.date',
            type: 'date',
          },
          {
            key: 'openingBalance',
            header: 'ledger.detail.col.opening.balance',
            type: 'currency',
            className: 'amount-col',
          },
          {
            key: 'purchase',
            header: 'buyer.ledger.detail.col.purchase',
            type: 'currency',
            className: 'amount-col',
          },
          {
            key: 'cash',
            header: 'buyer.ledger.detail.col.cash',
            type: 'currency',
            className: 'amount-col',
          },
          {
            key: 'closingBalance',
            header: 'ledger.detail.col.closing.balance',
            type: 'currency',
            className: 'amount-col',
          },
        ],
  );

  protected readonly popupColumns: DataTableColumn[] = [
    {
      key: 'flowerType',
      header: 'buyer.sales.report.detail.flower.type',
      type: 'text',
    },
    {
      key: 'farmerName',
      header: 'farmer.sales.daily.report.detail.farmer',
      type: 'text',
    },
    {
      key: 'totalWeight',
      header: 'buyer.sales.report.detail.weight',
      type: 'number',
      className: 'amount-col',
    },
    {
      key: 'perKgRate',
      header: 'buyer.sales.report.detail.price',
      type: 'number',
      className: 'amount-col',
    },
    {
      key: 'price',
      header: 'buyer.sales.report.detail.total',
      type: 'number',
      className: 'amount-col',
    },
  ];

  protected hasActiveRows(): boolean {
    return this.rows().some((row) => this.isActive(row));
  }

  protected hasInactiveRows(): boolean {
    return this.rows().some((row) => row.ledgerActive === 'N');
  }

  protected applyPeriod(p: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'): void {
    this.applyingPeriod = true;
    this.period.set(p);
    const now = new Date();
    if (p === 'daily') {
      this.fromDate.set(this.toDateStr(now));
      this.toDate.set(this.toDateStr(now));
    } else if (p === 'weekly') {
      const mondayOffset = (now.getDay() + 6) % 7;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
      const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset + 6);
      this.fromDate.set(this.toDateStr(monday));
      this.toDate.set(this.toDateStr(sunday));
    } else if (p === 'monthly') {
      this.fromDate.set(this.toDateStr(new Date(now.getFullYear(), now.getMonth(), 1)));
      this.toDate.set(this.toDateStr(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    } else if (p === 'yearly') {
      this.fromDate.set(this.toDateStr(new Date(now.getFullYear(), 0, 1)));
      this.toDate.set(this.toDateStr(new Date(now.getFullYear(), 11, 31)));
    }
    this.applyingPeriod = false;
    this.loadDetail();
  }

  protected onFromDateChange(value: string): void {
    this.fromDate.set(value);
    if (!this.applyingPeriod) {
      this.period.set('custom');
    }
  }

  protected onToDateChange(value: string): void {
    this.toDate.set(value);
    if (!this.applyingPeriod) {
      this.period.set('custom');
    }
  }

  protected applyCustom(): void {
    this.period.set('custom');
    this.loadDetail();
  }

  protected goBack(): void {
    // Navigate based on source mode - if report, go to report; if ledger, go to list
    if (this.isReport()) {
      this.router.navigate(['/buyer-ledger-report']);
    } else {
      this.router.navigate(['/buyer-ledger-list']);
    }
  }

  protected openPopup(salesDate: string, ledgerActive?: string): void {
    if (!this.buyerId()) {
      return;
    }
    this.currentSalesDate.set(salesDate);
    this.popupLedgerActive.set(ledgerActive);
    this.popupLoading.set(true);
    this.popupOpen.set(true);
    this.popupTitle.set(
      `${this.i18n.translate('buyer.ledger.detail.title')} - ${this.formatDateStr(salesDate)}`,
    );
    this.service.getBuyerSalesByDate(this.buyerId(), salesDate, ledgerActive).subscribe({
      next: (response) => {
        this.popupLoading.set(false);
        if (response.success) {
          this.popupItems.set(response.data ?? []);
        } else {
          this.popupItems.set([]);
          this.toast.error(response.message);
        }
      },
      error: (error) => {
        this.popupLoading.set(false);
        this.popupItems.set([]);
        this.toast.error(extractErrorMessage(error, this.i18n.translate('common.load.failed')));
      },
    });
  }

  protected closePopup(): void {
    this.popupOpen.set(false);
    this.popupItems.set([]);
    this.currentSalesDate.set('');
    this.popupLedgerActive.set(undefined);
  }

  protected onOverlayClick(event: Event): void {
    if (event.target === event.currentTarget) {
      this.closePopup();
    }
  }

  protected popupTotal(): number {
    return this.popupItems().reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  }

  private selectedPopupRow(): BuyerLedgerDetailRow | undefined {
    const salesDate = this.currentSalesDate();
    const active = this.popupLedgerActive();
    if (active !== undefined && active !== null && active !== '') {
      const byActive = this.rows().find((r) => r.salesDate === salesDate && r.ledgerActive === active);
      if (byActive) return byActive;
    }
    return this.rows().find((r) => r.salesDate === salesDate);
  }

  protected popupDiscount(): number {
    const row = this.selectedPopupRow();
    return row ? Number(row.discount) || 0 : 0;
  }

  protected popupSummary(): {
    todayPurchase: number;
    discount: number;
    finalTodayPurchase: number;
    opening: number;
    total: number;
    received: number;
    balance: number;
    balanceBadge: 'debit' | 'credit' | null;
    balanceAbs: number;
  } {
    const todayPurchase = this.popupTotal();
    const discount = this.popupDiscount();
    const finalTodayPurchase = todayPurchase - discount;
    const row = this.selectedPopupRow();
    const opening = row ? Number(row.openingBalance) || 0 : 0;
    const received = row ? Number(row.cash) || 0 : 0;
    // Task3: total excludes discount; discount is applied in balance (after Amount Received).
    const total = todayPurchase + opening;
    const balance = total - received - discount;
    return {
      todayPurchase,
      discount,
      finalTodayPurchase,
      opening,
      total,
      received,
      balance,
      balanceBadge: balance > 0 ? 'debit' : balance < 0 ? 'credit' : null,
      balanceAbs: Math.abs(balance),
    };
  }

  protected async printDetail(format: ReceiptFormat): Promise<void> {
    const currentRows = this.rows();
    if (!currentRows || currentRows.length === 0) {
      this.toast.error(this.i18n.translate('msg.no.records'));
      return;
    }
    const printRows = this.isReport() ? currentRows.filter((row) => this.isActive(row)) : this.displayRows();
    if (!printRows || printRows.length === 0) {
      this.toast.error(this.i18n.translate('msg.no.records'));
      return;
    }
    const lastRow = printRows[printRows.length - 1];
    const report = this.isReport();

    const rowsHtml = printRows
      .map((row, idx) => {
        const base =
          `<tr>` +
          `<td class="left rcpt-date">${this.escapeHtml(formatDate(row.salesDate))}</td>`;
        const body = report
          ? `<td class="right rcpt-amt">${this.formatNumPlain(row.cash)}</td>` +
            `<td class="right rcpt-amt">${this.formatNumPlain(row.purchase)}</td>`
          : `<td class="right rcpt-amt">${this.formatNumPlain(row.openingBalance)}</td>` +
            `<td class="right rcpt-amt">${this.formatNumPlain(row.purchase)}</td>` +
            `<td class="right rcpt-amt">${this.formatNumPlain(row.cash)}</td>` +
            `<td class="right rcpt-amt">${this.formatNumPlain(row.closingBalance)}</td>`;
        return base + body + `</tr>`;
      })
      .join('');

    const headers = report
      ? `<th class="left rcpt-date">${this.escapeHtml(this.i18n.translate('ledger.report.col.sales.date'))}</th>` +
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('ledger.report.col.credit.amt'))} (&#8377;)</th>` +
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('ledger.report.col.debit.amt'))} (&#8377;)</th>`
      : `<th class="left rcpt-date">${this.escapeHtml(this.i18n.translate('ledger.report.col.sales.date'))}</th>` +
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('ledger.detail.col.opening.balance'))} (&#8377;)</th>` +
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('buyer.ledger.detail.col.purchase'))} (&#8377;)</th>` +
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('buyer.ledger.detail.col.cash'))} (&#8377;)</th>` +
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('ledger.detail.col.closing.balance'))} (&#8377;)</th>`;

    const summary = this.summary();
    const openingPrint = summary.openingBalance;
    const totalPurchasePrint = summary.increase;
    const totalCashPrint = summary.decrease;
    const balancePrint = summary.balance;
    const balancePrintAbs = Math.abs(balancePrint);
    const balancePrintLabel =
      balancePrint > 0
        ? this.i18n.translate('ledger.summary.balance.debit')
        : balancePrint < 0
          ? this.i18n.translate('ledger.summary.balance.credit')
          : this.i18n.translate('ledger.summary.balance');
    const summaryHtml =
      `<div style="max-width:420px;margin:10px auto 0;background:#fff;border:1px solid #000;border-radius:0;padding:8px 10px;">` +
      `<div style="text-align:center;font-weight:700;font-size:9.5pt;letter-spacing:normal;text-transform:uppercase;padding-bottom:6px;margin-bottom:6px;border-bottom:1px solid #000;">&#9998; ${this.escapeHtml(this.i18n.translate('ledger.summary.title'))}</div>` +
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #000;font-size:10.5pt;"><span>&#9873; ${this.escapeHtml(this.i18n.translate('ledger.detail.col.opening.balance'))}</span><strong style="font-weight:700;">${this.formatNum(openingPrint)}</strong></div>` +
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #000;font-size:10.5pt;"><span>&#10022; ${this.escapeHtml(this.i18n.translate('ledger.summary.flower.purchase'))}</span><strong style="font-weight:700;">${this.formatNum(totalPurchasePrint)}</strong></div>` +
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #000;font-size:10.5pt;"><span>&#9673; ${this.escapeHtml(this.i18n.translate('ledger.summary.cash.received'))}</span><strong style="font-weight:700;">${this.formatNum(totalCashPrint)}</strong></div>` +
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 8px;margin-top:6px;background:#fff;border:1px solid #000;border-radius:0;font-size:11.5pt;font-weight:700;"><span>&#9670; ${this.escapeHtml(balancePrintLabel)}</span><span>${this.formatNum(balancePrintAbs)}</span></div>` +
      `</div>`;

    const dense = !report; // 5-column view has 4 numeric cols; 3-column report view fits comfortably
    const content =
      `<div class="print-header">` +
      `<h2 style="font-size:var(--rcpt-meta);">${this.escapeHtml(this.i18n.translate('buyer.ledger.detail.title'))}</h2>` +
      `<p style="font-size:var(--rcpt-title);font-weight:700;">${this.escapeHtml(this.buyerName() || '')}</p>` +
      `</div>` +
      `<table${dense ? ' class="rcpt-dense-table" data-rcpt-fit="dense"' : ''}>` +
      `<thead><tr>${headers}</tr></thead><tbody>${rowsHtml}</tbody></table>` +
      summaryHtml +
      (report
        ? ``
        : `<div class="summary-line"><strong>${this.escapeHtml(this.i18n.translate('ledger.detail.col.closing.balance'))}</strong> ${this.formatNum(this.latestSummary()?.balance ?? lastRow.closingBalance)}</div>`);

    const result = await this.receipt.output(content, {
      title: this.i18n.translate('buyer.ledger.detail.title'),
      fileBase: 'buyer-ledger',
      format,
    });
    if (result.status !== 'ok') {
      this.toast.error(result.message);
    }
  }

  protected async printPopup(format: ReceiptFormat): Promise<void> {
    const items = this.popupItems();
    if (!items || items.length === 0) {
      this.toast.error(this.i18n.translate('msg.no.records'));
      return;
    }
    const s = this.popupSummary();

    const rowsHtml = items
      .map(
        (item, i) =>
          `<tr>` +
          `<td class="left">${this.escapeHtml(item.flowerType || '-')}</td>` +
          `<td class="right">${this.formatWeightFixed(item.totalWeight)}</td>` +
          `<td class="right">${this.formatNum(item.perKgRate)}</td>` +
          `<td class="right">${this.formatNum(item.price)}</td>` +
          `</tr>`,
      )
      .join('');

    const balanceBadgeHtml = s.balanceBadge
      ? ` <span style="border:1px solid #000;border-radius:6px;padding:0 3px;font-size:9pt;">${this.escapeHtml(
          this.i18n.translate(s.balanceBadge === 'debit' ? 'fac.debit' : 'fac.credit'),
        )}</span>`
      : '';

    const summaryRows =
      // Prompt3/4 line formation: end-of-items line comes from rcpt-items-compact last-row border (no extra top border here).
      // Task3: Discount moved below Credit/Amount Received; Total excludes discount, Balance includes discount.
      `<tr>` +
      `<td class="lbl" style="text-align:right;">${this.escapeHtml(this.i18n.translate('buyer.ledger.summary.today.purchase'))}</td>` +
      `<td class="amt">${this.formatNum(s.todayPurchase)}</td></tr>` +
      `<tr class="sum-sep-top">` +
      `<td class="lbl" style="text-align:right;">${this.escapeHtml(this.i18n.translate('buyer.ledger.summary.final.today.purchase'))}</td>` +
      `<td class="amt">${this.formatNum(s.finalTodayPurchase)}</td></tr>` +
      `<tr class="sum-sep-bottom">` +
      `<td class="lbl" style="text-align:right;">${this.escapeHtml(this.i18n.translate('buyer.ledger.summary.opening'))}</td>` +
      `<td class="amt">${this.formatNum(s.opening)}</td></tr>` +
      `<tr>` +
      `<td class="lbl" style="text-align:right;font-weight:700;">${this.escapeHtml(this.i18n.translate('buyer.ledger.summary.total'))}</td>` +
      `<td class="amt" style="font-weight:700;">${this.formatNum(s.total)}</td></tr>` +
      `<tr>` +
      `<td class="lbl" style="text-align:right;">${this.escapeHtml(this.i18n.translate('buyer.ledger.summary.received'))}</td>` +
      `<td class="amt">${this.formatNum(s.received)}</td></tr>` +
      `<tr>` +
      `<td class="lbl" style="text-align:right;">${this.escapeHtml(this.i18n.translate('buyer.ledger.detail.col.discount'))}</td>` +
      `<td class="amt">${this.formatNum(s.discount)}</td></tr>` +
      `<tr>` +
      `<td class="lbl" style="text-align:right;font-weight:700;font-size:var(--rcpt-final);">${this.escapeHtml(this.i18n.translate('buyer.ledger.summary.balance'))}${balanceBadgeHtml}</td>` +
      `<td class="amt" style="font-weight:700;font-size:var(--rcpt-final);">${this.formatNum(s.balanceAbs)}</td></tr>`;

    const content =
      `<div class="print-header">` +
      `<h2 style="font-size:var(--rcpt-meta);">${this.escapeHtml(this.i18n.translate('buyer.ledger.detail.title'))}</h2>` +
      `<p style="font-size:var(--rcpt-title);font-weight:700;">${this.escapeHtml(this.buyerName() || '')} - ${this.escapeHtml(this.formatDateStr(this.currentSalesDate()))}</p>` +
      `</div>` +
      `<table class="rcpt-items-compact">` +
      `<thead><tr>` +
      `<th class="left">${this.escapeHtml(this.i18n.translate('report.col.flower.type'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.weight'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.price'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.total'))}</th>` +
      `</tr></thead><tbody>${rowsHtml}</tbody></table>` +
      `<table class="summary-table">${summaryRows}</table>`;

    const result = await this.receipt.output(content, {
      title: this.i18n.translate('buyer.ledger.detail.title'),
      fileBase: 'buyer-sales-receipt',
      format,
    });
    if (result.status !== 'ok') {
      this.toast.error(result.message);
    }
  }

  private loadDetail(): void {
    if (!this.buyerId()) {
      return;
    }
    if (this.isReport()) {
      const from = this.fromDate();
      const to = this.toDate();
      if (from && to && from > to) {
        this.toast.error(this.i18n.translate('msg.invalid.date.range'));
        return;
      }
    }
    this.loading.set(true);
    const request = this.isReport()
      ? this.service.getBuyerReportDetail(this.buyerId(), this.fromDate(), this.toDate())
      : this.service.getBuyerDetail(this.buyerId());
    request.subscribe({
      next: (response) => {
        this.loading.set(false);
        this.loaded.set(true);
        if (response.success) {
          this.applyDetail(response.data);
        } else {
          this.rows.set([]);
          this.carriedOpening.set(0);
          this.toast.error(response.message);
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.loaded.set(true);
        this.rows.set([]);
        this.carriedOpening.set(0);
        this.toast.error(extractErrorMessage(error, this.i18n.translate('common.load.failed')));
      },
    });
  }

  private applyDetail(
    data: LedgerDetailData<BuyerLedgerDetailRow> | BuyerLedgerDetailRow[] | null | undefined,
  ): void {
    // Tolerate the previous array payload so a mixed deployment cannot blank the screen.
    if (Array.isArray(data)) {
      this.rows.set(data);
      this.carriedOpening.set(0);
      return;
    }
    this.rows.set(data?.rows ?? []);
    this.carriedOpening.set(Number(data?.openingBalance) || 0);
  }

  /**
   * Opening carried into a displayed set that has no rows.
   * In the all-ledger view an empty set usually means every row is settled and
   * hidden, so the balance carried in is the closing balance of the latest row
   * (rule 2). Otherwise the backend-supplied carried/configured value is used.
   */
  private openingForEmptyBase(): number {
    if (this.totalBase().length > 0) {
      return this.carriedOpening();
    }
    if (!this.isReport()) {
      const last = latestLedgerRow(this.rows());
      if (last) {
        return Number(last.closingBalance) || 0;
      }
    }
    return this.carriedOpening();
  }

  private totalBase(): BuyerLedgerDetailRow[] {
    return this.isReport() ? this.rows().filter((row) => this.isActive(row)) : this.displayRows();
  }

  protected latestEntry(): BuyerLedgerDetailRow | null {
    return latestLedgerRow(this.totalBase());
  }

  protected startOpening(): number {
    return this.summary().openingBalance;
  }

  protected totalPurchase(): number {
    return this.summary().increase;
  }

  protected totalCash(): number {
    return this.summary().decrease;
  }

  protected currentDayPurchase(): number {
    const today = this.todayStr();
    return this.displayRows()
      .filter((row) => row.salesDate === today)
      .reduce((sum, row) => sum + (Number(row.purchase) || 0), 0);
  }

  protected currentDayCash(): number {
    const today = this.todayStr();
    return this.displayRows()
      .filter((row) => row.salesDate === today)
      .reduce((sum, row) => sum + (Number(row.cash) || 0), 0);
  }

  protected totalClosing(): number {
    return this.totalBase().reduce((sum, row) => sum + (Number(row.closingBalance) || 0), 0);
  }

  protected balance(): number {
    return this.summary().balance;
  }

  protected balanceAbs(): number {
    return Math.abs(this.balance());
  }

  protected absValue(value: unknown): number {
    const num = Number(value);
    return Number.isFinite(num) ? Math.abs(num) : 0;
  }

  protected balanceIsDebit(): boolean {
    // Buyer convention: positive = the buyer owes (Debit).
    return this.balance() > 0;
  }

  protected balanceIsCredit(): boolean {
    return this.balance() < 0;
  }

  protected balanceLabel(): string {
    if (this.balance() > 0) {
      return this.i18n.translate('ledger.summary.balance.debit');
    }
    if (this.balance() < 0) {
      return this.i18n.translate('ledger.summary.balance.credit');
    }
    return this.i18n.translate('ledger.summary.balance');
  }

  protected initials(name: string | undefined): string {
    if (!name) {
      return '?';
    }
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
    return (first + last).toUpperCase();
  }

  private isActive(row: BuyerLedgerDetailRow): boolean {
    return row.ledgerActive === undefined || row.ledgerActive === null || row.ledgerActive === 'Y';
  }

  private formatNum(value: number | null | undefined | string): string {
    return formatCurrency(value);
  }

  /** Plain number for dense ledger print tables (no ₹ prefix), Indian grouping, 2 decimals. */
  private formatNumPlain(value: number | null | undefined | string): string {
    const n = Number(value ?? 0);
    const sign = n < 0 ? '-' : '';
    const abs = Math.abs(n);
    const fixed = abs.toFixed(2);
    const [intPart, decPart] = fixed.split('.');
    const last3 = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
    return sign + grouped + '.' + decPart;
  }

  private formatDateStr(dateStr: string): string {
    return formatDate(dateStr);
  }

  private toDateStr(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private todayStr(): string {
    return this.toDateStr(new Date());
  }

  private escapeHtml(value: string | null | undefined): string {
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

  }
