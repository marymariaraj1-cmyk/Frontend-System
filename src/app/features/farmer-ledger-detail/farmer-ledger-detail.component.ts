import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

import {
  FarmerLedgerDetailRow,
  FarmerSalesByDateData,
  FarmerSalesItem,
  FarmerSalesSummary,
  LedgerDetailData,
} from '../../core/models/ledger';
import { calculateLedgerSummary, latestLedgerRow } from '../../core/utils/ledger-summary.util';
import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { DateFormatPipe } from '../../core/pipes/date-format.pipe';
import { ReceiptPrintButtonsComponent } from '../../core/components/receipt-print-buttons/receipt-print-buttons.component';
import { DataTableComponent, DataTableColumn } from '../../core/components/data-table/data-table.component';
import { DraggableDirective } from '../../core/directives/draggable.directive';
import { FarmerLedgerService } from '../../core/services/farmer-ledger.service';
import { FarmerCommissionConfigService } from '../../core/services/farmer-commission-config.service';
import { I18nService } from '../../core/services/i18n.service';
import { LedgerNavService } from '../../core/services/ledger-nav.service';
import { ReceiptFormat, ReceiptService } from '../../core/services/receipt.service';
import { ToastService } from '../../core/services/toast.service';
import { formatCurrency } from '../../core/utils/currency-format.util';
import { formatDate } from '../../core/utils/date.util';
import { extractErrorMessage } from '../../core/utils/http-error.util';
import { formatWeightFixed } from '../../core/utils/round-off.util';

@Component({
  selector: 'app-farmer-ledger-detail',
  standalone: true,
  imports: [I18nPipe, DateFormatPipe, DraggableDirective, FormsModule, ReceiptPrintButtonsComponent, DataTableComponent],
  templateUrl: './farmer-ledger-detail.html',
  styleUrl: './farmer-ledger-detail.css',
})
export class FarmerLedgerDetailComponent implements OnInit {
  private readonly service = inject(FarmerLedgerService);
  private readonly router = inject(Router);
  private readonly ledgerNav = inject(LedgerNavService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly receipt = inject(ReceiptService);
  protected readonly commissionConfig = inject(FarmerCommissionConfigService);

  protected readonly formatCurrency = formatCurrency;
  protected readonly formatWeightFixed = formatWeightFixed;
  protected readonly farmerId = signal('');
  protected readonly farmerName = signal('');
  protected readonly rows = signal<FarmerLedgerDetailRow[]>([]);
  /** Opening carried into the displayed set when it has no rows (backend fallback). */
  protected readonly carriedOpening = signal(0);
  protected readonly loading = signal(false);
  protected readonly loaded = signal(false);

  protected readonly popupOpen = signal(false);
  protected readonly popupLoading = signal(false);
  protected readonly popupTitle = signal('');
  protected readonly popupItems = signal<FarmerSalesItem[]>([]);
  protected readonly popupSummary = signal<FarmerSalesSummary | null>(null);
  protected readonly popupAdjustment = signal(0);
  protected readonly currentSalesDate = signal('');
  protected readonly popupLedgerActive = signal<string | undefined>(undefined);
  protected readonly popupCreditAmt = signal<number | undefined>(undefined);
  protected readonly source = signal<'ledger' | 'report'>('ledger');
  protected readonly showClosed = signal(false);

  protected readonly displayRows = computed<FarmerLedgerDetailRow[]>(() => {
    if (this.isReport()) {
      return this.rows();
    }
    return this.showClosed() ? this.rows() : this.rows().filter((row) => this.isActive(row));
  });

  /** Single source of truth for the summary, the header cards and the print. */
  protected readonly summary = computed(() =>
    calculateLedgerSummary(this.totalBase(), 'farmer', this.openingForEmptyBase()),
  );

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
            key: 'sales',
            header: 'ledger.report.col.credit.amt',
            type: 'currency',
            className: 'amount-col',
          },
          {
            key: 'creditAmount',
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
            key: 'sales',
            header: 'farmer.ledger.detail.col.sales',
            type: 'currency',
            className: 'amount-col',
          },
          {
            key: 'creditAmount',
            header: 'farmer.ledger.detail.col.received',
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
      key: 'custName',
      header: 'buyer.sales.report.detail.buyer',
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

  protected readonly period = signal<'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'>('monthly');
  protected readonly fromDate = signal(this.toDateStr(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  protected readonly toDate = signal(this.toDateStr(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)));

  private applyingPeriod = false;

  ngOnInit(): void {
    this.commissionConfig.load();
    const ctx = this.ledgerNav.farmer();
    if (ctx) {
      this.farmerId.set(ctx.id);
      this.farmerName.set(ctx.name);
      this.source.set(ctx.source);
    }
    // Fallback to sessionStorage so a refreshed page (no in-memory context) still restores correctly.
    if (!this.farmerId() && !ctx) {
      const stored = sessionStorage.getItem('bb_farmer_ledger');
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as { farmerId?: string; farmerName?: string; source?: string };
          this.farmerId.set(parsed.farmerId ?? '');
          this.farmerName.set(parsed.farmerName ?? '');
          this.source.set(parsed.source === 'report' ? 'report' : 'ledger');
        } catch {
          // ignore
        }
      }
    }
    if (this.farmerId()) {
      this.loadDetail();
    }
  }

  protected isReport(): boolean {
    return this.source() === 'report';
  }

  protected toggleClosed(): void {
    this.showClosed.set(!this.showClosed());
  }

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
      this.router.navigate(['/farmer-ledger-report']);
    } else {
      this.router.navigate(['/farmer-ledger-list']);
    }
  }

  protected openPopup(salesDate: string, ledgerActive?: string, creditAmt?: number): void {
    if (!this.farmerId()) {
      return;
    }
    this.currentSalesDate.set(salesDate);
    this.popupLedgerActive.set(ledgerActive);
    this.popupCreditAmt.set(creditAmt);
    this.popupLoading.set(true);
    this.popupOpen.set(true);
    this.popupTitle.set(`${this.i18n.translate('farmer.ledger.detail.title')} - ${this.formatDateStr(salesDate)}`);
    this.service.getFarmerSalesByDate(this.farmerId(), salesDate, ledgerActive, creditAmt).subscribe({
      next: (response) => {
        this.popupLoading.set(false);
        if (response.success) {
          const data = response.data as FarmerSalesByDateData;
          this.popupItems.set(data.data ?? []);
          this.popupSummary.set(data.summary ?? null);
          this.popupAdjustment.set(Number(data.summary?.adjustmentAmt) || 0);
        } else {
          this.popupItems.set([]);
          this.popupSummary.set(null);
          this.popupAdjustment.set(0);
          this.toast.error(response.message);
        }
      },
      error: (error) => {
        this.popupLoading.set(false);
        this.popupItems.set([]);
        this.popupSummary.set(null);
        this.popupAdjustment.set(0);
        this.toast.error(extractErrorMessage(error, this.i18n.translate('common.load.failed')));
      },
    });
  }

  protected closePopup(): void {
    this.popupOpen.set(false);
    this.popupItems.set([]);
    this.popupSummary.set(null);
    this.popupAdjustment.set(0);
    this.currentSalesDate.set('');
    this.popupLedgerActive.set(undefined);
    this.popupCreditAmt.set(undefined);
  }

  protected onOverlayClick(event: Event): void {
    if (event.target === event.currentTarget) {
      this.closePopup();
    }
  }

  protected popupTotal(): number {
    const sTotal = this.popupItems().reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    const base = this.popupSummary()?.total != null ? Number(this.popupSummary()!.total) : sTotal;
    return base + this.popupAdjustment();
  }

  protected popupCommission(): number {
    const sTotal = this.popupItems().reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    return this.popupSummary()?.commission != null
      ? Number(this.popupSummary()!.commission)
      : Math.round(sTotal * this.commissionConfig.rate());
  }

  protected popupNetAmount(): number {
    const sTotal = this.popupItems().reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    const base = this.popupSummary()?.netAmount != null
      ? Number(this.popupSummary()!.netAmount)
      : sTotal - this.popupCommission();
    return base + this.popupAdjustment();
  }

  protected popupDebit(): number {
    return this.popupSummary()?.debit ?? 0;
  }

  protected popupDebitBreakdown(): string {
    return this.popupSummary()?.debitBreakdown ?? '';
  }

  protected popupFinalTotal(): number {
    return this.popupSummary()?.finalTotal != null
      ? Number(this.popupSummary()!.finalTotal)
      : this.popupNetAmount() - this.popupDebit();
  }

  protected async printDetail(format: ReceiptFormat): Promise<void> {
    const currentRows = this.rows();
    if (!currentRows || currentRows.length === 0) {
      this.toast.error(this.i18n.translate('msg.no.records'));
      return;
    }
    const report = this.isReport();

    const printRows = this.isReport() ? currentRows.filter((row) => this.isActive(row)) : this.displayRows();
    if (!printRows || printRows.length === 0) {
      this.toast.error(this.i18n.translate('msg.no.records'));
      return;
    }

    const rowsHtml = printRows
      .map((row, idx) => {
        const base =
          `<tr>` +
          `<td class="left rcpt-date">${this.escapeHtml(formatDate(row.salesDate))}</td>`;
        const body = report
          ? `<td class="right rcpt-amt">${this.formatNumPlain(row.sales)}</td>` +
            `<td class="right rcpt-amt">${this.formatNumPlain(row.creditAmount)}</td>`
          : `<td class="right rcpt-amt">${this.formatNumPlain(row.openingBalance)}</td>` +
            `<td class="right rcpt-amt">${this.formatNumPlain(row.sales)}</td>` +
            `<td class="right rcpt-amt">${this.formatNumPlain(row.creditAmount)}</td>` +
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
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('farmer.ledger.detail.col.sales'))} (&#8377;)</th>` +
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('farmer.ledger.detail.col.received'))} (&#8377;)</th>` +
        `<th class="right rcpt-amt">${this.escapeHtml(this.i18n.translate('ledger.detail.col.closing.balance'))} (&#8377;)</th>`;

    const summary = this.summary();
    const openingPrint = summary.openingBalance;
    const totalSalesPrint = summary.increase;
    const totalDebitPrint = summary.decrease;
    const balancePrint = summary.balance;
    const balancePrintAbs = Math.abs(balancePrint);
    const balancePrintLabel =
      balancePrint < 0
        ? this.i18n.translate('ledger.summary.balance.debit')
        : balancePrint > 0
          ? this.i18n.translate('ledger.summary.balance.credit')
          : this.i18n.translate('ledger.summary.balance');
    const summaryHtml =
      `<div style="max-width:420px;margin:10px auto 0;background:#fff;border:1px solid #000;border-radius:0;padding:8px 10px;">` +
      `<div style="text-align:center;font-weight:700;font-size:9.5pt;letter-spacing:normal;text-transform:uppercase;padding-bottom:6px;margin-bottom:6px;border-bottom:1px solid #000;">&#9998; ${this.escapeHtml(this.i18n.translate('ledger.summary.title'))}</div>` +
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #000;font-size:10.5pt;"><span>&#9873; ${this.escapeHtml(this.i18n.translate('ledger.detail.col.opening.balance'))}</span><strong style="font-weight:700;">${this.formatNum(openingPrint)}</strong></div>` +
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #000;font-size:10.5pt;"><span>&#10022; ${this.escapeHtml(this.i18n.translate('ledger.summary.flower.credit.sale'))}</span><strong style="font-weight:700;">${this.formatNum(totalSalesPrint)}</strong></div>` +
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #000;font-size:10.5pt;"><span>&#9673; ${this.escapeHtml(this.i18n.translate('ledger.summary.debit'))}</span><strong style="font-weight:700;">${this.formatNum(totalDebitPrint)}</strong></div>` +
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 8px;margin-top:6px;background:#fff;border:1px solid #000;border-radius:0;font-size:11.5pt;font-weight:700;"><span>&#9670; ${this.escapeHtml(balancePrintLabel)}</span><span>${this.formatNum(balancePrintAbs)}</span></div>` +
      `</div>`;

    const dense = !report; // 5-column view has 4 numeric cols; 3-column report view fits comfortably
    const content =
      `<div class="print-header">` +
      `<h2 style="font-size:var(--rcpt-meta);">${this.escapeHtml(this.i18n.translate('farmer.ledger.detail.title'))}</h2>` +
      `<p style="font-size:var(--rcpt-title);font-weight:700;">${this.escapeHtml(this.farmerName() || '')}</p>` +
      `</div>` +
      `<table${dense ? ' class="rcpt-dense-table" data-rcpt-fit="dense"' : ''}>` +
      `<thead><tr>${headers}</tr></thead><tbody>${rowsHtml}</tbody></table>` +
      summaryHtml;

    const result = await this.receipt.output(content, {
      title: this.i18n.translate('farmer.ledger.detail.title'),
      fileBase: 'farmer-ledger',
      format,
    });
    if (result.status !== 'ok') {
      this.toast.error(result.message);
    }
  }

  protected async printPopup(format: ReceiptFormat): Promise<void> {
    const salesDate = this.currentSalesDate();
    if (!salesDate || !this.farmerId()) {
      return;
    }
    this.popupLoading.set(true);
    this.service.getFarmerSalesByDate(this.farmerId(), salesDate, this.popupLedgerActive(), this.popupCreditAmt()).subscribe({
      next: (response) => {
        this.popupLoading.set(false);
        if (response.success) {
          const data = response.data as FarmerSalesByDateData;
          this.popupSummary.set(data.summary ?? null);
          this.printSales(data.data ?? [], data.summary, format);
        } else {
          this.toast.error(response.message);
        }
      },
      error: (error) => {
        this.popupLoading.set(false);
        this.toast.error(extractErrorMessage(error, this.i18n.translate('common.load.failed')));
      },
    });
  }

  private async printSales(items: FarmerSalesItem[], summary: FarmerSalesSummary | null, format: ReceiptFormat): Promise<void> {
    const sTotal = items.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    const fAdjust = Number(summary?.adjustmentAmt) || 0;
    const fTotal = (summary?.total != null ? Number(summary.total) : sTotal) + fAdjust;
    const fCommission = summary?.commission != null ? Number(summary.commission) : Math.round(sTotal * this.commissionConfig.rate());
    const fNet = (summary?.netAmount != null ? Number(summary.netAmount) : sTotal - fCommission) + fAdjust;
    const fDebit = summary?.debit != null ? Number(summary.debit) : 0;
    const fDebitBreakdown = (summary as any)?.debitBreakdown ?? '';
    const fFinal = summary?.finalTotal != null ? Number(summary.finalTotal) : fNet - fDebit;

    const adjRow =
      fAdjust > 0
        ? `<tr>` +
          `<td class="left">${this.escapeHtml(this.i18n.translate('fac.adjustment.label'))}</td>` +
          `<td class="right">-</td>` +
          `<td class="right">-</td>` +
          `<td class="right">${this.formatNum(fAdjust)}</td>` +
          `</tr>`
        : '';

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
      .join('') + adjRow;

    const content =
      `<div class="print-header">` +
      `<h2 style="font-size:var(--rcpt-meta);">${this.escapeHtml(this.i18n.translate('farmer.ledger.detail.title'))}</h2>` +
      `<p style="font-size:var(--rcpt-title);font-weight:700;">${this.escapeHtml(this.farmerName() || '')} - ${this.escapeHtml(this.formatDateStr(this.currentSalesDate()))}</p>` +
      `</div>` +
      `<table class="rcpt-items-compact">` +
      `<thead><tr>` +
      `<th class="left">${this.escapeHtml(this.i18n.translate('report.col.flower.type'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.weight'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.price'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.total'))}</th>` +
      `</tr></thead><tbody>${rowsHtml}</tbody></table>` +
      // Line formation (prompt3/4): no line between flower rows; line only at end of flower list (last-row border).
      // Summary: line after Total YES; after Commission NO; after Net Amount NO; after Debit Amount NO; after Final Total ONE closing line only.
      `<table class="summary-table">` +
      `<tr class="sum-sep-bottom"><td class="lbl" style="font-weight:700;">${this.escapeHtml(this.i18n.translate('farmer.sales.daily.report.detail.total'))}</td><td class="amt" style="font-weight:700;">${this.formatNum(fTotal)}</td></tr>` +
      `<tr><td class="lbl">${this.escapeHtml(this.i18n.translate('farmer.sales.daily.report.detail.commission').replace('{pct}', this.commissionConfig.percentLabel()))}</td><td class="amt">${this.formatNum(fCommission)}</td></tr>` +
      `<tr><td class="lbl">${this.escapeHtml(this.i18n.translate('farmer.sales.daily.report.detail.net.amount'))}</td><td class="amt">${this.formatNum(fNet)}</td></tr>` +
      `<tr><td class="lbl">${this.escapeHtml(this.i18n.translate('farmer.sales.daily.report.detail.debit.amount'))}${fDebitBreakdown ? ' (' + this.escapeHtml(fDebitBreakdown) + ')' : ''}</td><td class="amt">${this.formatNum(fDebit)}</td></tr>` +
      `<tr><td class="lbl" style="font-weight:700;font-size:var(--rcpt-final);">${this.escapeHtml(this.i18n.translate('farmer.sales.daily.report.detail.final.total'))}</td><td class="amt" style="font-weight:700;font-size:var(--rcpt-final);">${this.formatNum(fFinal)}</td></tr>` +
      `</table>`;

    const result = await this.receipt.output(content, {
      title: this.i18n.translate('farmer.ledger.detail.title'),
      fileBase: 'farmer-sales-receipt',
      format,
    });
    if (result.status !== 'ok') {
      this.toast.error(result.message);
    }
  }

  private loadDetail(): void {
    if (!this.farmerId()) {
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
      ? this.service.getFarmerReportDetail(this.farmerId(), this.fromDate(), this.toDate())
      : this.service.getFarmerDetail(this.farmerId());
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
    data: LedgerDetailData<FarmerLedgerDetailRow> | FarmerLedgerDetailRow[] | null | undefined,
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

  private totalBase(): FarmerLedgerDetailRow[] {
    return this.isReport() ? this.rows().filter((row) => this.isActive(row)) : this.displayRows();
  }

  protected startOpening(): number {
    return this.summary().openingBalance;
  }

  protected totalSales(): number {
    return this.summary().increase;
  }

  protected totalReceived(): number {
    return this.summary().decrease;
  }

  protected currentDaySales(): number {
    const today = this.todayStr();
    return this.displayRows()
      .filter((row) => row.salesDate === today)
      .reduce((sum, row) => sum + (Number(row.sales) || 0), 0);
  }

  protected currentDayAdvance(): number {
    const today = this.todayStr();
    return this.displayRows()
      .filter((row) => row.salesDate === today)
      .reduce((sum, row) => sum + (Number(row.creditAmount) || 0), 0);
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
    return this.balance() < 0;
  }

  protected balanceIsCredit(): boolean {
    return this.balance() > 0;
  }

  protected balanceLabel(): string {
    if (this.balance() < 0) {
      return this.i18n.translate('ledger.summary.balance.debit');
    }
    if (this.balance() > 0) {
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

  private isActive(row: FarmerLedgerDetailRow): boolean {
    return row.ledgerActive === undefined || row.ledgerActive === null || row.ledgerActive === 'Y';
  }

  protected isAccountAdjustment(row: FarmerLedgerDetailRow): boolean {
    return row.salesIds === '0';
  }

  protected hasSaleDetail(row: FarmerLedgerDetailRow): boolean {
    return !!row.salesIds && row.salesIds !== '0';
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
