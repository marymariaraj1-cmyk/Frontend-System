import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { CurrentDayProfitRow, CurrentDayProfitSalesDetail } from '../../core/models/report';
import { DataTableComponent, DataTableColumn, DataTableServerQuery } from '../../core/components/data-table/data-table.component';
import { DraggableDirective } from '../../core/directives/draggable.directive';
import { DateFormatPipe } from '../../core/pipes/date-format.pipe';
import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { SalesReportService } from '../../core/services/sales-report.service';
import { FarmerCommissionConfigService } from '../../core/services/farmer-commission-config.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { formatCurrency } from '../../core/utils/currency-format.util';
import { formatDate } from '../../core/utils/date.util';
import { extractErrorMessage } from '../../core/utils/http-error.util';
import { formatDecimal, formatWeightFixed, roundOff } from '../../core/utils/round-off.util';
import { formatApiDate } from '../../core/utils/sales.util';

type ReportPeriod = 'daily' | 'monthly' | 'yearly' | 'custom';

@Component({
  selector: 'app-current-day-profit',
  standalone: true,
  imports: [FormsModule, DraggableDirective, DateFormatPipe, I18nPipe, DataTableComponent],
  templateUrl: './current-day-profit.html',
  styleUrl: './current-day-profit.css',
})
export class CurrentDayProfitComponent {
  private readonly service = inject(SalesReportService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  protected readonly commissionConfig = inject(FarmerCommissionConfigService);

  constructor() { this.commissionConfig.load(); }

  protected readonly formatCurrency = formatCurrency;
  protected readonly formatDate = formatDate;
  protected readonly formatWeightFixed = formatWeightFixed;

  protected readonly fromDate = signal(this.todayStr());
  protected readonly toDate = signal(this.todayStr());
  protected readonly period = signal<ReportPeriod>('daily');
  protected readonly maxDate = this.todayStr();

  protected readonly rows = signal<CurrentDayProfitRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly searched = signal(false);
  protected readonly loadError = signal('');
  protected readonly totalElements = signal(0);
  protected readonly pageIndex = signal(0);
  protected readonly serverTotals = signal<Record<string, number>>({});

  private reportSub?: Subscription;
  private detailSub?: Subscription;
  private lastTableQuery: DataTableServerQuery = { page: 0, size: 10, filters: {} };

  protected readonly rangeInvalid = computed(() => {
    const from = this.fromDate();
    const to = this.toDate();
    return !from || !to || from > to || from > this.maxDate || to > this.maxDate;
  });

  protected readonly isSingleDay = computed(() => !!this.fromDate() && this.fromDate() === this.toDate());
  protected readonly periodLabel = computed(() => {
    const from = this.fromDate();
    const to = this.toDate();
    if (!from || !to) { return ''; }
    return from === to ? formatDate(from) : `${formatDate(from)} - ${formatDate(to)}`;
  });

  protected salesNameLabel(value: string | undefined | null): string {
    return value && value.trim() ? value : this.i18n.translate('fls.sale.label');
  }

  protected readonly columns: DataTableColumn[] = [
    { key: 'sno', header: 'txn.sno', type: 'text', align: 'center', width: '56px', sortable: false, filterable: false },
    { key: 'farmerName', header: 'current.day.total.commission.col.farmer.name', type: 'text', width: '220px' },
    { key: 'totalSalesAmt', header: 'current.day.total.commission.col.total.sales.amt', type: 'number', className: 'amount-col', width: '140px' },
    { key: 'totalNetAmt', header: 'current.day.total.commission.col.total.net.amt', type: 'number', className: 'amount-col', width: '140px' },
    { key: 'debitAmt', header: 'current.day.total.commission.col.debit.amt', type: 'number', className: 'amount-col', width: '130px' },
    { key: 'finalAmt', header: 'current.day.total.commission.col.final.amt', type: 'number', className: 'amount-col', width: '130px' },
    { key: 'commissionAmt', header: 'current.day.total.commission.col.commission.amt', type: 'number', className: 'amount-col commission-col', width: '190px' },
  ];

  protected readonly popupOpen = signal(false);
  protected readonly popupLoading = signal(false);
  protected readonly popupTitle = signal('');
  protected readonly popupItems = signal<CurrentDayProfitSalesDetail[]>([]);
  protected readonly popupError = signal('');
  protected readonly popupTotalElements = signal(0);
  protected readonly popupPageIndex = signal(0);
  protected readonly popupServerTotal = signal(0);
  protected readonly popupServerCommission = signal(0);
  protected readonly popupExpectedSalesAmt = signal<number | null>(null);
  protected readonly popupNoteOpen = signal(false);
  private popupFarmerId = '';
  private lastPopupQuery: DataTableServerQuery = { page: 0, size: 10, filters: {} };

  private applyingPeriod = false;

  protected setPeriod(period: ReportPeriod): void {
    this.applyingPeriod = true;
    this.period.set(period);
    const today = new Date();
    const todayStr = formatApiDate(today);
    if (period === 'daily') {
      this.fromDate.set(todayStr);
      this.toDate.set(todayStr);
    } else if (period === 'monthly') {
      const monthStart = formatApiDate(new Date(today.getFullYear(), today.getMonth(), 1));
      const monthEnd = formatApiDate(new Date(today.getFullYear(), today.getMonth() + 1, 0));
      this.fromDate.set(monthStart);
      this.toDate.set(monthEnd > todayStr ? todayStr : monthEnd);
    } else if (period === 'yearly') {
      const yearStart = formatApiDate(new Date(today.getFullYear(), 0, 1));
      const yearEnd = formatApiDate(new Date(today.getFullYear(), 11, 31));
      this.fromDate.set(yearStart);
      this.toDate.set(yearEnd > todayStr ? todayStr : yearEnd);
    }
    this.applyingPeriod = false;
    this.search();
  }

  private todayStr(): string { return formatApiDate(new Date()); }
  protected onFromDateChange(value: string): void { this.fromDate.set(value); if (!this.applyingPeriod) { this.period.set('custom'); } }
  protected onToDateChange(value: string): void { this.toDate.set(value); if (!this.applyingPeriod) { this.period.set('custom'); } }
  protected searchCustom(): void { this.period.set('custom'); this.search(); }

  protected onQueryChange(query: DataTableServerQuery): void {
    this.lastTableQuery = query;
    if (this.searched()) { this.loadPage(query); }
  }

  protected search(): void {
    if (this.loading()) { return; }
    const fromDate = this.fromDate();
    const toDate = this.toDate();
    if (!fromDate) { this.toast.error(this.i18n.translate('farmer.sales.report.error.from.date.required')); return; }
    if (!toDate) { this.toast.error(this.i18n.translate('farmer.sales.report.error.to.date.required')); return; }
    if (fromDate > toDate) { this.toast.error(this.i18n.translate('farmer.sales.report.error.dates.invalid')); return; }
    if (fromDate > this.maxDate || toDate > this.maxDate) { this.toast.error(this.i18n.translate('report.error.future.date')); return; }
    this.lastTableQuery = { ...this.lastTableQuery, page: 0 };
    this.pageIndex.set(0);
    this.loadPage(this.lastTableQuery);
  }

  private loadPage(query: DataTableServerQuery): void {
    const fromDate = this.fromDate();
    const toDate = this.toDate();
    this.reportSub?.unsubscribe();
    this.loading.set(true);
    this.loadError.set('');
    const body: Record<string, unknown> = {
      fromDate, toDate, page: query.page, size: query.size,
      sortField: query.sortField, sortDir: query.sortDir, filters: query.filters,
    };
    this.reportSub = this.service.getCurrentDayProfitPage(body).subscribe({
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

  protected totalSales(_rows?: CurrentDayProfitRow[]): number { return Number(this.serverTotals()['totalSalesAmt'] ?? 0); }
  protected totalNet(_rows?: CurrentDayProfitRow[]): number { return Number(this.serverTotals()['totalNetAmt'] ?? 0); }
  protected totalDebit(_rows?: CurrentDayProfitRow[]): number { return Number(this.serverTotals()['debitAmt'] ?? 0); }
  protected totalFinal(_rows?: CurrentDayProfitRow[]): number { return Number(this.serverTotals()['finalAmt'] ?? 0); }
  protected totalCommission(_rows?: CurrentDayProfitRow[]): number { return Number(this.serverTotals()['commissionAmt'] ?? 0); }

  protected initials(name: string | undefined): string {
    if (!name) { return '?'; }
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
    return (first + last).toUpperCase();
  }

  protected openSalesDetail(farmerId: string, farmerName: string, expectedSalesAmt?: number): void {
    this.popupFarmerId = farmerId || '';
    this.lastPopupQuery = { page: 0, size: 10, filters: {} };
    this.popupPageIndex.set(0);
    this.popupItems.set([]);
    this.popupError.set('');
    this.popupServerTotal.set(0);
    this.popupServerCommission.set(0);
    this.popupExpectedSalesAmt.set(expectedSalesAmt ?? null);
    this.popupNoteOpen.set(false);
    this.popupTotalElements.set(0);
    this.popupTitle.set(
      farmerName
        ? `${this.i18n.translate('current.day.total.commission.popup.title')}: ${farmerName}`
        : this.i18n.translate('current.day.total.commission.popup.title'),
    );
    this.popupOpen.set(true);
    this.loadPopup(this.lastPopupQuery);
  }

  protected onPopupQueryChange(query: DataTableServerQuery): void {
    this.lastPopupQuery = query;
    if (this.popupOpen()) { this.loadPopup(query); }
  }

  private loadPopup(query: DataTableServerQuery): void {
    this.detailSub?.unsubscribe();
    this.popupLoading.set(true);
    this.popupError.set('');
    const body: Record<string, unknown> = {
      fromDate: this.fromDate(), toDate: this.toDate(), farmerId: this.popupFarmerId,
      page: query.page, size: query.size,
      sortField: query.sortField, sortDir: query.sortDir, filters: query.filters,
    };
    this.detailSub = this.service.getCurrentDayProfitSalesDetailsPage(body).subscribe({
      next: (response) => {
        this.popupLoading.set(false);
        if (response.success) {
          const data = response.data;
          this.popupItems.set(data?.rows ?? []);
          this.popupTotalElements.set(Number(data?.totalElements ?? 0));
          this.popupPageIndex.set(Number(data?.page ?? 0));
          this.popupServerTotal.set(Number(data?.totals?.price ?? 0));
          this.popupServerCommission.set(Number(data?.totals?.commissionAmt ?? 0));
        } else {
          this.popupItems.set([]);
          this.popupServerTotal.set(0);
          this.popupServerCommission.set(0);
          this.popupError.set(response.message || this.i18n.translate('common.load.failed'));
        }
      },
      error: (error) => {
        this.popupLoading.set(false);
        this.popupItems.set([]);
        this.popupServerTotal.set(0);
        this.popupServerCommission.set(0);
        this.popupError.set(extractErrorMessage(error, this.i18n.translate('common.load.failed')));
      },
    });
  }

  protected retryPopup(): void { this.loadPopup(this.lastPopupQuery); }

  protected closePopup(): void {
    this.detailSub?.unsubscribe();
    this.popupOpen.set(false);
    this.popupItems.set([]);
    this.popupError.set('');
    this.popupLoading.set(false);
  }

  protected onOverlayClick(event: Event): void { if (event.target === event.currentTarget) { this.closePopup(); } }

  protected popupTotal(): number { return this.popupServerTotal(); }
  protected popupCommission(): number { return this.popupServerCommission(); }

  /** Localized explanation shown by the info icon next to the popup Commission footer. */
  protected readonly popupNoteLines = computed(() => {
    const lines = [this.i18n.translate('current.day.total.commission.popup.commission.note')];
    const total = this.popupTotal();
    if (total > 0) {
      const raw = total * this.commissionConfig.rate();
      lines.push(this.i18n.translate(
        'current.day.total.commission.popup.commission.example',
        `${this.commissionConfig.percentLabel()}%`,
        formatCurrency(total),
        `₹ ${formatDecimal(raw)}`,
        formatCurrency(roundOff(raw)),
        formatCurrency(this.popupCommission()),
      ));
    }
    const expected = this.popupExpectedSalesAmt();
    if (expected !== null && Math.abs(total - expected) > 0.001) {
      lines.push(this.i18n.translate(
        'current.day.total.commission.popup.commission.mismatch',
        formatCurrency(total),
        formatCurrency(expected),
        formatCurrency(Math.abs(total - expected)),
      ));
    }
    return lines;
  });
}