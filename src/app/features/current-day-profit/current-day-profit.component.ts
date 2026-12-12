import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { CurrentDayProfitRow, CurrentDayProfitSalesDetail } from '../../core/models/report';
import { DataTableComponent, DataTableColumn } from '../../core/components/data-table/data-table.component';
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
import { formatWeightFixed } from '../../core/utils/round-off.util';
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

  constructor() {
    this.commissionConfig.load();
  }

  protected readonly formatCurrency = formatCurrency;
  protected readonly formatDate = formatDate;
  protected readonly formatWeightFixed = formatWeightFixed;

  protected readonly fromDate = signal(this.todayStr());
  protected readonly toDate = signal(this.todayStr());
  protected readonly period = signal<ReportPeriod>('daily');
  // Local calendar date (yyyy-MM-dd) — never UTC/toISOString, to avoid IST/UTC mismatch.
  protected readonly maxDate = this.todayStr();

  protected readonly rows = signal<CurrentDayProfitRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly searched = signal(false);

  protected readonly rangeInvalid = computed(() => {
    const from = this.fromDate();
    const to = this.toDate();
    // Compare as plain yyyy-MM-dd calendar strings (local), not timestamps/UTC.
    return !from || !to || from > to || from > this.maxDate || to > this.maxDate;
  });

  protected readonly isSingleDay = computed(() => !!this.fromDate() && this.fromDate() === this.toDate());

  protected readonly periodLabel = computed(() => {
    const from = this.fromDate();
    const to = this.toDate();
    if (!from || !to) {
      return '';
    }
    return from === to ? formatDate(from) : `${formatDate(from)} - ${formatDate(to)}`;
  });

  protected salesNameLabel(value: string | undefined | null): string {
    return value && value.trim() ? value : this.i18n.translate('fls.sale.label');
  }

  protected readonly columns: DataTableColumn[] = [
    {
      key: 'sno',
      header: 'txn.sno',
      type: 'text',
      align: 'center',
      width: '56px',
      sortable: false,
      filterable: false,
    },
    {
      key: 'farmerName',
      header: 'current.day.total.commission.col.farmer.name',
      type: 'text',
      width: '220px',
    },
    {
      key: 'totalSalesAmt',
      header: 'current.day.total.commission.col.total.sales.amt',
      type: 'number',
      className: 'amount-col',
      width: '140px',
    },
    {
      key: 'totalNetAmt',
      header: 'current.day.total.commission.col.total.net.amt',
      type: 'number',
      className: 'amount-col',
      width: '140px',
    },
    {
      key: 'debitAmt',
      header: 'current.day.total.commission.col.debit.amt',
      type: 'number',
      className: 'amount-col',
      width: '130px',
    },
    {
      key: 'finalAmt',
      header: 'current.day.total.commission.col.final.amt',
      type: 'number',
      className: 'amount-col',
      width: '130px',
    },
    {
      key: 'commissionAmt',
      header: 'current.day.total.commission.col.commission.amt',
      type: 'number',
      className: 'amount-col commission-col',
      width: '190px',
    },
  ];

  protected readonly popupOpen = signal(false);
  protected readonly popupLoading = signal(false);
  protected readonly popupTitle = signal('');
  protected readonly popupItems = signal<CurrentDayProfitSalesDetail[]>([]);

  private applyingPeriod = false;

  protected setPeriod(period: ReportPeriod): void {
    this.applyingPeriod = true;
    this.period.set(period);
    const today = new Date();
    // Build "today" from local year/month/day (no UTC/toISOString) so IST is correct.
    const todayStr = formatApiDate(today);
    if (period === 'daily') {
      this.fromDate.set(todayStr);
      this.toDate.set(todayStr);
    } else if (period === 'monthly') {
      const monthStart = formatApiDate(new Date(today.getFullYear(), today.getMonth(), 1));
      const monthEnd = formatApiDate(new Date(today.getFullYear(), today.getMonth() + 1, 0));
      this.fromDate.set(monthStart);
      // Clamp: never let To go beyond today (same preset shape as Farmer Sales Report, but capped).
      this.toDate.set(monthEnd > todayStr ? todayStr : monthEnd);
    } else if (period === 'yearly') {
      const yearStart = formatApiDate(new Date(today.getFullYear(), 0, 1));
      const yearEnd = formatApiDate(new Date(today.getFullYear(), 11, 31));
      this.fromDate.set(yearStart);
      // Clamp: never let To go beyond today.
      this.toDate.set(yearEnd > todayStr ? todayStr : yearEnd);
    }
    this.applyingPeriod = false;
    // Apply preset first, then validate only the final values.
    this.search();
  }

  private todayStr(): string {
    return formatApiDate(new Date());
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

  protected searchCustom(): void {
    this.period.set('custom');
    this.search();
  }

  protected search(): void {
    if (this.loading()) {
      return;
    }
    const fromDate = this.fromDate();
    const toDate = this.toDate();
    if (!fromDate) {
      this.toast.error(this.i18n.translate('farmer.sales.report.error.from.date.required'));
      return;
    }
    if (!toDate) {
      this.toast.error(this.i18n.translate('farmer.sales.report.error.to.date.required'));
      return;
    }
    if (fromDate > toDate) {
      this.toast.error(this.i18n.translate('farmer.sales.report.error.dates.invalid'));
      return;
    }
    if (fromDate > this.maxDate || toDate > this.maxDate) {
      this.toast.error(this.i18n.translate('report.error.future.date'));
      return;
    }

    this.loading.set(true);
    this.service.getCurrentDayProfit(fromDate, toDate).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.searched.set(true);
        if (response.success) {
          this.rows.set(response.data);
        } else {
          this.rows.set([]);
          this.toast.error(response.message);
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.searched.set(true);
        this.rows.set([]);
        this.toast.error(extractErrorMessage(error, this.i18n.translate('common.load.failed')));
      },
    });
  }

  protected totalSales(rows: CurrentDayProfitRow[]): number {
    return rows.reduce((sum, row) => sum + (Number(row.totalSalesAmt) || 0), 0);
  }

  protected totalNet(rows: CurrentDayProfitRow[]): number {
    return rows.reduce((sum, row) => sum + (Number(row.totalNetAmt) || 0), 0);
  }

  protected totalDebit(rows: CurrentDayProfitRow[]): number {
    return rows.reduce((sum, row) => sum + (Number(row.debitAmt) || 0), 0);
  }

  protected totalFinal(rows: CurrentDayProfitRow[]): number {
    return rows.reduce((sum, row) => sum + (Number(row.finalAmt) || 0), 0);
  }

  protected totalCommission(rows: CurrentDayProfitRow[]): number {
    return rows.reduce((sum, row) => sum + (Number(row.commissionAmt) || 0), 0);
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

  protected openSalesDetail(farmerId: string, farmerName: string): void {
    this.popupLoading.set(true);
    this.popupOpen.set(true);
    this.popupTitle.set(
      farmerName
        ? `${this.i18n.translate('current.day.total.commission.popup.title')}: ${farmerName}`
        : this.i18n.translate('current.day.total.commission.popup.title'),
    );
    this.service.getCurrentDayProfitSalesDetails(farmerId, this.fromDate(), this.toDate()).subscribe({
      next: (response) => {
        this.popupLoading.set(false);
        if (response.success) {
          this.popupItems.set(response.data);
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
  }

  protected onOverlayClick(event: Event): void {
    if (event.target === event.currentTarget) {
      this.closePopup();
    }
  }

  protected popupTotal(): number {
    return this.popupItems().reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  }

  protected popupCommission(): number {
    return this.popupTotal() * this.commissionConfig.rate();
  }
}
