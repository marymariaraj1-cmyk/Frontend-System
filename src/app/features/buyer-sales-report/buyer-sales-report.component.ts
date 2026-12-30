import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { BuyerSalesReportItem, BuyerSalesReportRow } from '../../core/models/report';
import { ReceiptPrintButtonsComponent } from '../../core/components/receipt-print-buttons/receipt-print-buttons.component';
import { DataTableComponent, DataTableColumn, DataTableServerQuery } from '../../core/components/data-table/data-table.component';
import { DraggableDirective } from '../../core/directives/draggable.directive';
import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { DateFormatPipe } from '../../core/pipes/date-format.pipe';
import { ReceiptFormat, ReceiptService } from '../../core/services/receipt.service';
import { SalesReportService } from '../../core/services/sales-report.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { formatCurrency } from '../../core/utils/currency-format.util';
import { formatDate } from '../../core/utils/date.util';
import { extractErrorMessage } from '../../core/utils/http-error.util';
import { formatWeightFixed } from '../../core/utils/round-off.util';
import { formatApiDate } from '../../core/utils/sales.util';

type ReportPeriod = 'daily' | 'monthly' | 'yearly' | 'custom';

@Component({
  selector: 'app-buyer-sales-report',
  standalone: true,
  imports: [FormsModule, DraggableDirective, I18nPipe, DateFormatPipe, ReceiptPrintButtonsComponent, DataTableComponent],
  templateUrl: './buyer-sales-report.html',
  styleUrl: './buyer-sales-report.css',
})
export class BuyerSalesReportComponent {
  private readonly service = inject(SalesReportService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly receipt = inject(ReceiptService);

  protected readonly formatCurrency = formatCurrency;
  protected readonly formatWeightFixed = formatWeightFixed;
  protected readonly fromDate = signal(formatApiDate(this.daysAgo(7)));
  protected readonly toDate = signal(formatApiDate(new Date()));
  protected readonly period = signal<ReportPeriod>('custom');
  protected readonly buyerSearch = signal('');
  protected readonly rows = signal<BuyerSalesReportRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly searched = signal(false);
  protected readonly loadError = signal('');
  protected readonly totalElements = signal(0);
  protected readonly pageIndex = signal(0);
  protected readonly serverTotals = signal<Record<string, number>>({});

  private reportSub?: Subscription;
  private detailSub?: Subscription;
  private lastTableQuery: DataTableServerQuery = { page: 0, size: 10, filters: {} };
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly gridColumns: DataTableColumn[] = [
    { key: 'sno', header: 'txn.sno', type: 'text', align: 'center', width: '50px', sortable: false, filterable: false },
    { key: 'buyerName', header: 'buyer.sales.report.col.buyer', type: 'text' },
    { key: 'totalWeight', header: 'buyer.sales.report.col.total.weight', type: 'number', className: 'amount-col' },
    { key: 'discount', header: 'buyer.sales.report.col.discount', type: 'number', className: 'amount-col' },
    { key: 'totalAmount', header: 'buyer.sales.report.col.total.amount', type: 'number', className: 'amount-col' },
  ];

  protected readonly detailColumns: DataTableColumn[] = [
    { key: 'salesDate', header: 'buyer.sales.report.detail.sales.date', type: 'date' },
    { key: 'flowerType', header: 'buyer.sales.report.detail.flower.type', type: 'text' },
    { key: 'farmerName', header: 'farmer.sales.daily.report.detail.farmer', type: 'text' },
    { key: 'totalWeight', header: 'buyer.sales.report.detail.weight', type: 'number', className: 'amount-col' },
    { key: 'perKgRate', header: 'buyer.sales.report.detail.price', type: 'number', className: 'amount-col' },
    { key: 'price', header: 'buyer.sales.report.detail.total', type: 'number', className: 'amount-col' },
  ];

  protected readonly sourceRows = computed<BuyerSalesReportRow[]>(() => this.rows());

  protected onBuyerSearch(event: Event): void {
    this.buyerSearch.set((event.target as HTMLInputElement).value);
    if (this.searchTimer) { clearTimeout(this.searchTimer); }
    this.searchTimer = setTimeout(() => { if (this.searched()) { this.search(); } }, 400);
  }

  protected readonly popupOpen = signal(false);
  protected readonly popupTitle = signal('');
  protected readonly popupBuyer = signal<BuyerSalesReportRow | null>(null);
  protected readonly popupItems = signal<BuyerSalesReportItem[]>([]);
  protected readonly popupLoading = signal(false);
  protected readonly popupError = signal('');
  protected readonly popupAll = signal(false);
  protected readonly popupAllTotals = signal<Record<string, number>>({});
  protected readonly popupPageIndex = signal(0);
  protected readonly popupTotalElements = signal(0);
  private lastPopupQuery: DataTableServerQuery = { page: 0, size: 10, filters: {} };

  private applyingPeriod = false;

  protected setPeriod(period: ReportPeriod): void {
    this.applyingPeriod = true;
    this.period.set(period);
    const today = new Date();
    if (period === 'daily') {
      this.fromDate.set(formatApiDate(today));
      this.toDate.set(formatApiDate(today));
    } else if (period === 'monthly') {
      this.fromDate.set(formatApiDate(new Date(today.getFullYear(), today.getMonth(), 1)));
      this.toDate.set(formatApiDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)));
    } else if (period === 'yearly') {
      this.fromDate.set(formatApiDate(new Date(today.getFullYear(), 0, 1)));
      this.toDate.set(formatApiDate(new Date(today.getFullYear(), 11, 31)));
    }
    this.applyingPeriod = false;
    this.search();
  }

  protected onFromDateChange(value: string): void { this.fromDate.set(value); if (!this.applyingPeriod) { this.period.set('custom'); } }
  protected onToDateChange(value: string): void { this.toDate.set(value); if (!this.applyingPeriod) { this.period.set('custom'); } }
  protected searchCustom(): void { this.period.set('custom'); this.search(); }

  protected onQueryChange(query: DataTableServerQuery): void {
    this.lastTableQuery = query;
    if (this.searched()) { this.loadPage(query); }
  }

  protected search(): void {
    if (this.loading()) { return; }
    this.lastTableQuery = { ...this.lastTableQuery, page: 0 };
    this.pageIndex.set(0);
    this.loadPage(this.lastTableQuery);
  }

  private loadPage(query: DataTableServerQuery): void {
    const fromDate = this.fromDate();
    const toDate = this.toDate();
    if (!fromDate) { this.toast.error(this.i18n.translate('buyer.sales.report.error.from.date.required')); return; }
    if (!toDate) { this.toast.error(this.i18n.translate('buyer.sales.report.error.to.date.required')); return; }
    if (fromDate > toDate) { this.toast.error(this.i18n.translate('buyer.sales.report.error.dates.invalid')); return; }

    this.reportSub?.unsubscribe();
    this.loading.set(true);
    this.loadError.set('');
    const search = this.buyerSearch().trim();
    const body: Record<string, unknown> = {
      fromDate, toDate, page: query.page, size: query.size,
      sortField: query.sortField, sortDir: query.sortDir, filters: query.filters,
    };
    if (search) { body['search'] = search; }
    this.reportSub = this.service.getBuyerSalesReportPage(body).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.searched.set(true);
        if (response.success) {
          const data = response.data;
          this.rows.set(data?.rows ?? []);
          this.totalElements.set(Number(data?.totalElements ?? 0));
          this.pageIndex.set(Number(data?.page ?? 0));
          this.serverTotals.set((data?.totals as Record<string, number>) ?? {});
        } else {
          this.rows.set([]); this.totalElements.set(0); this.serverTotals.set({});
          this.loadError.set(response.message || this.i18n.translate('common.load.failed'));
          this.toast.error(response.message);
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.searched.set(true);
        this.rows.set([]); this.totalElements.set(0); this.serverTotals.set({});
        const msg = extractErrorMessage(error, this.i18n.translate('common.load.failed'));
        this.loadError.set(msg);
        this.toast.error(msg);
      },
    });
  }

  protected retry(): void { this.loadPage(this.lastTableQuery); }

  protected totalWeight(_rows?: BuyerSalesReportRow[]): number { return Number(this.serverTotals()['totalWeight'] ?? 0); }
  protected totalDiscount(_rows?: BuyerSalesReportRow[]): number { return Number(this.serverTotals()['discount'] ?? 0); }
  protected totalAmount(_rows?: BuyerSalesReportRow[]): number { return Number(this.serverTotals()['totalAmount'] ?? 0); }

  protected initials(name: string | undefined): string {
    if (!name) { return '?'; }
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
    return (first + last).toUpperCase();
  }

  protected openPopup(buyerId: string): void {
    const buyer = this.rows().find((row) => row.buyerId === buyerId);
    if (!buyer) { return; }
    this.popupAll.set(false);
    this.popupAllTotals.set({});
    this.popupPageIndex.set(0);
    this.popupTotalElements.set(0);
    this.popupBuyer.set(buyer);
    this.popupItems.set([]);
    this.popupError.set('');
    this.popupTitle.set(`${this.i18n.translate('buyer.sales.report.detail.buyer')}: ${buyer.buyerName || ''}`);
    this.popupOpen.set(true);
    this.loadPopupDetails(buyer);
  }

  /** Total-row eye: server-paged detail rows over the exact same filtered set as the report. */
  protected openTotalPopup(): void {
    this.popupAll.set(true);
    this.popupBuyer.set(null);
    this.popupItems.set([]);
    this.popupAllTotals.set({});
    this.popupError.set('');
    this.popupTotalElements.set(0);
    this.popupPageIndex.set(0);
    this.lastPopupQuery = { page: 0, size: 10, filters: {} };
    this.popupTitle.set(this.i18n.translate('buyer.sales.report.detail.popup.title'));
    this.popupOpen.set(true);
    this.loadPopupAllPage(this.lastPopupQuery);
  }

  protected onPopupQueryChange(query: DataTableServerQuery): void {
    if (this.popupAll()) { this.loadPopupAllPage(query); }
  }

  private loadPopupAllPage(query: DataTableServerQuery): void {
    this.lastPopupQuery = query;
    this.detailSub?.unsubscribe();
    this.popupLoading.set(true);
    this.popupError.set('');
    const search = this.buyerSearch().trim();
    const body: Record<string, unknown> = {
      fromDate: this.fromDate(), toDate: this.toDate(),
      page: query.page, size: query.size,
      sortField: query.sortField, sortDir: query.sortDir,
      filters: { ...this.lastTableQuery.filters, ...query.filters },
    };
    if (search) { body['search'] = search; }
    this.detailSub = this.service.getBuyerSalesAllDetailsPage(body).subscribe({
      next: (response) => {
        this.popupLoading.set(false);
        if (response.success) {
          const data = response.data;
          this.popupItems.set((data?.rows ?? []) as BuyerSalesReportItem[]);
          this.popupTotalElements.set(Number(data?.totalElements ?? 0));
          this.popupPageIndex.set(Number(data?.page ?? 0));
          this.popupAllTotals.set((data?.totals as Record<string, number>) ?? {});
        } else {
          this.popupItems.set([]);
          this.popupAllTotals.set({});
          this.popupError.set(response.message || this.i18n.translate('common.load.failed'));
        }
      },
      error: (error) => {
        this.popupLoading.set(false);
        this.popupItems.set([]);
        this.popupAllTotals.set({});
        this.popupError.set(extractErrorMessage(error, this.i18n.translate('common.load.failed')));
      },
    });
  }

  private loadPopupDetails(buyer: BuyerSalesReportRow): void {
    this.detailSub?.unsubscribe();
    this.popupLoading.set(true);
    this.popupError.set('');
    this.detailSub = this.service.getBuyerSalesDetails(buyer.buyerId, this.fromDate(), this.toDate()).subscribe({
      next: (response) => {
        this.popupLoading.set(false);
        if (response.success) { this.popupItems.set(response.data ?? []); }
        else { this.popupError.set(response.message || this.i18n.translate('common.load.failed')); }
      },
      error: (error) => {
        this.popupLoading.set(false);
        this.popupError.set(extractErrorMessage(error, this.i18n.translate('common.load.failed')));
      },
    });
  }

  protected retryPopup(): void {
    if (this.popupAll()) { this.loadPopupAllPage(this.lastPopupQuery); return; }
    const b = this.popupBuyer(); if (b) { this.loadPopupDetails(b); }
  }

  protected closePopup(): void {
    this.detailSub?.unsubscribe();
    this.popupOpen.set(false);
    this.popupAll.set(false);
    this.popupAllTotals.set({});
    this.popupPageIndex.set(0);
    this.popupTotalElements.set(0);
    this.popupBuyer.set(null);
    this.popupItems.set([]);
    this.popupError.set('');
    this.popupLoading.set(false);
  }

  protected onOverlayClick(event: Event): void { if (event.target === event.currentTarget) { this.closePopup(); } }

  protected popupTotal(): number {
    return this.popupAll()
      ? Number(this.popupAllTotals()['totalAmount'] ?? 0)
      : this.popupBuyer()?.totalAmount ?? 0;
  }

  protected async printPopup(format: ReceiptFormat): Promise<void> {
    if (this.popupAll()) { return; }
    const buyer = this.popupBuyer();
    if (!buyer) { return; }
    const items = this.popupItems() ?? [];
    if (!items.length && this.popupLoading()) { return; }
    const rowsHtml = items
      .map((item) =>
          `<tr>` +
          `<td class="left">${this.escapeHtml(item.salesDate ? formatDate(item.salesDate) : '-')}</td>` +
          `<td class="left">${this.escapeHtml(item.flowerType || '-')}</td>` +
          `<td class="right">${this.formatWeightFixed(item.totalWeight)}</td>` +
          `<td class="right">${this.formatNum(item.perKgRate)}</td>` +
          `<td class="right">${this.formatNum(item.price)}</td>` +
          `</tr>`)
      .join('');
    const content =
      `<div class="print-header">` +
      `<h2>${this.escapeHtml(this.i18n.translate('buyer.sales.report.detail.buyer'))}: ${this.escapeHtml(buyer.buyerName || '')}</h2>` +
      `</div>` +
      `<div class="print-info">` +
      `<span><strong>${this.escapeHtml(this.i18n.translate('txn.from.date'))}</strong> ${this.formatDateStr(this.fromDate())} &nbsp; ` +
      `<strong>${this.escapeHtml(this.i18n.translate('txn.to.date'))}</strong> ${this.formatDateStr(this.toDate())}</span>` +
      `</div>` +
      `<table class="rcpt-items-compact">` +
      `<thead><tr>` +
      `<th class="left">${this.escapeHtml(this.i18n.translate('buyer.sales.report.detail.sales.date'))}</th>` +
      `<th class="left">${this.escapeHtml(this.i18n.translate('report.col.flower.type'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.weight'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.price'))}</th>` +
      `<th class="right">${this.escapeHtml(this.i18n.translate('report.col.total'))}</th>` +
      `</tr></thead><tbody>${rowsHtml}</tbody></table>` +
      `<table class="summary-table">` +
      `<tr class="final"><td class="lbl">${this.escapeHtml(this.i18n.translate('buyer.sales.report.detail.total'))}</td><td class="wgt"></td><td class="amt">${this.formatNum(this.popupTotal())}</td></tr>` +
      `</table>`;
    const result = await this.receipt.output(content, { title: this.i18n.translate('buyer.sales.report.detail.buyer'), fileBase: 'buyer-sales-report', format });
    if (result.status !== 'ok') { this.toast.error(result.message); }
  }

  private formatNum(value: number | null | undefined | string): string { return formatCurrency(value); }
  private formatDateStr(dateStr: string): string { return formatDate(dateStr); }
  private escapeHtml(value: string | null | undefined): string {
    if (value === null || value === undefined) { return ''; }
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  private daysAgo(days: number): Date { const date = new Date(); date.setDate(date.getDate() - days); return date; }
}