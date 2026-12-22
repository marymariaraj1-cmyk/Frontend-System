import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AutocompleteComponent } from '../../core/components/autocomplete/autocomplete.component';
import { ReceiptPrintButtonsComponent } from '../../core/components/receipt-print-buttons/receipt-print-buttons.component';
import { DataTableComponent, DataTableColumn } from '../../core/components/data-table/data-table.component';
import { BagCountConfigRow } from '../../core/models/bag-count-config';
import { SalesLineInput, SalesMasterData } from '../../core/models/sales';
import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { DateFormatPipe } from '../../core/pipes/date-format.pipe';
import { AuthService } from '../../core/services/auth.service';
import { BagCountConfigService } from '../../core/services/bag-count-config.service';
import { FarmerCommissionConfigService } from '../../core/services/farmer-commission-config.service';
import { FarmerLedgerService } from '../../core/services/farmer-ledger.service';
import { I18nService } from '../../core/services/i18n.service';
import { ReceiptFormat, ReceiptService } from '../../core/services/receipt.service';
import { SalesService } from '../../core/services/sales.service';
import { ToastService } from '../../core/services/toast.service';
import { formatCurrency, formatTotalWithPrecision, maxDecimalPlaces } from '../../core/utils/currency-format.util';
import { formatDate } from '../../core/utils/date.util';
import { extractErrorMessage } from '../../core/utils/http-error.util';
import { formatWeight, formatWeightTotal, maxWeightDecimalPlaces, roundOff } from '../../core/utils/round-off.util';
import { formatApiDate, isDecimal } from '../../core/utils/sales.util';

interface SalesRow {
  flowerType: string;
  bagCount: string;
  totalWeight: string;
  price: string;
  amount: string;
  customerName: string;
  flowerInvalid: boolean;
  customerInvalid: boolean;
}

@Component({
  selector: 'app-sales-entry',
  standalone: true,
  imports: [FormsModule, I18nPipe, DateFormatPipe, AutocompleteComponent, ReceiptPrintButtonsComponent, DataTableComponent],
  templateUrl: './sales-entry.html',
  styleUrl: './sales-entry.css',
})
export class SalesEntryComponent implements OnInit {
  private readonly salesService = inject(SalesService);
  private readonly farmerLedgerService = inject(FarmerLedgerService);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly bagCountConfigService = inject(BagCountConfigService);
  private readonly receipt = inject(ReceiptService);
  protected readonly commissionConfig = inject(FarmerCommissionConfigService);

  protected readonly master = signal<SalesMasterData>({
    farmers: [],
    flowers: [],
    buyers: [],
  });
  protected readonly farmer = signal('');
  protected readonly farmerInvalid = signal(false);
  protected readonly salesDate = signal(formatApiDate(new Date()));
  protected readonly rows = signal<SalesRow[]>([]);
  protected readonly columns: DataTableColumn[] = [
    {
      key: 'sno',
      header: 'flower.sno',
      icon: 'format_list_numbered',
      type: 'text',
      align: 'center',
      width: '56px',
      className: 'col-center',
      sortable: false,
      filterable: false,
    },
    {
      key: 'bagCount',
      header: 'sales.bag',
      icon: 'shopping_basket',
      type: 'text',
      align: 'right',
      width: '90px',
      className: 'col-num',
      sortable: false,
      filterable: false,
    },
    {
      key: 'flowerType',
      header: 'sales.flower',
      icon: 'local_florist',
      type: 'text',
      width: '15%',
      className: 'col-text',
      sortable: false,
      filterable: false,
    },
    {
      key: 'totalWeight',
      header: 'sales.qty',
      icon: 'weight',
      type: 'text',
      align: 'right',
      width: '100px',
      className: 'col-num',
      sortable: false,
      filterable: false,
    },
    {
      key: 'price',
      header: 'sales.rate',
      icon: 'payments',
      type: 'text',
      align: 'right',
      width: '100px',
      className: 'col-num',
      sortable: false,
      filterable: false,
    },
    {
      key: 'amount',
      header: 'sales.amount',
      icon: 'currency_rupee',
      type: 'text',
      align: 'right',
      width: '110px',
      className: 'col-num',
      sortable: false,
      filterable: false,
    },
    {
      key: 'customerName',
      header: 'sales.customer',
      icon: 'storefront',
      type: 'text',
      width: '24%',
      className: 'col-text col-name',
      sortable: false,
      filterable: false,
    },
    {
      key: 'actions',
      header: 'flower.actions',
      icon: 'more_horiz',
      type: 'text',
      align: 'center',
      width: '110px',
      className: 'col-center col-actions',
      sortable: false,
      filterable: false,
    },
  ];
  protected readonly debit = signal('0');
  protected readonly calcOpen = signal(true);
  protected readonly saving = signal(false);
  protected readonly bagLimitsOpen = signal(false);
  protected readonly bagConfigs = signal<BagCountConfigRow[]>([]);

  protected readonly formatCurrency = formatCurrency;
  protected readonly formatWeight = formatWeight;

  protected readonly bagLimits = computed(() => {
    const farmer = this.farmer().trim();
    if (!farmer) return [];
    const date = this.salesDate();
    if (!date) return [];
    const lower = farmer.toLowerCase();
    return this.bagConfigs()
      .filter((c) => c.salesDate === date && c.farmerName.trim().toLowerCase() === lower)
      .sort((a, b) => a.flowerName.localeCompare(b.flowerName));
  });

  protected readonly bagLimitNotice = computed(() => this.bagLimits().length > 0);

  protected readonly gridTotals = computed(() => {
    let bag = 0;
    let qty = 0;
    let amount = 0;
    const qtyValues: string[] = [];
    const amountValues: string[] = [];
    for (const row of this.rows()) {
      const b = parseInt(row.bagCount, 10);
      if (!Number.isNaN(b)) {
        bag += b;
      }
      const q = parseFloat(row.totalWeight);
      if (!Number.isNaN(q)) {
        qty += q;
        qtyValues.push(row.totalWeight);
      }
      const a = parseFloat(row.amount);
      if (!Number.isNaN(a)) {
        amount += a;
        amountValues.push(row.amount);
      }
    }
    return {
      bag: String(bag),
      qty: formatWeightTotal(qty, maxWeightDecimalPlaces(qtyValues)),
      amount: formatTotalWithPrecision(amount, maxDecimalPlaces(amountValues)),
    };
  });

  protected readonly summary = computed(() => {
    let total = 0;
    for (const row of this.rows()) {
      const value = parseFloat(row.amount);
      if (!Number.isNaN(value)) {
        total += value;
      }
    }
    const totalRounded = roundOff(total);
    const commission = roundOff(total * this.commissionConfig.rate());
    const net = totalRounded - commission;
    const debitValue = parseFloat(this.debit());
    const debitAmount = Number.isNaN(debitValue) ? 0 : debitValue;
    const finalTotal = net - debitAmount;
    return { total: totalRounded, commission, net, debit: debitAmount, final: finalTotal };
  });

  ngOnInit(): void {
    this.commissionConfig.load();
    this.loadMasterData();
    this.loadBagConfigs();
    this.addRow();
  }

  private loadBagConfigs(): void {
    this.bagCountConfigService.getConfigs().subscribe({
      next: (response) => {
        if (response.success) {
          this.bagConfigs.set(response.data ?? []);
        }
      },
      error: () => this.bagConfigs.set([]),
    });
  }

  private loadMasterData(): void {
    this.salesService.getMasterData().subscribe({
      next: (response) => {
        if (response.success) {
          this.master.set(response.data);
        } else {
          this.toast.error(response.message);
        }
      },
      error: (error) =>
        this.toast.error(extractErrorMessage(error, this.i18n.translate('common.load.failed'))),
    });
  }

  protected updateRow(index: number, patch: Partial<SalesRow>): void {
    this.rows.update((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  protected addRow(): void {
    this.rows.update((rows) => [...rows, this.emptyRow()]);
  }

  protected addRowBelow(index: number): void {
    this.rows.update((rows) => {
      const next = [...rows];
      next.splice(index + 1, 0, this.emptyRow());
      return next;
    });
  }

  protected removeRow(index: number): void {
    if (this.rows().length <= 1) {
      return;
    }
    this.rows.update((rows) => rows.filter((_, i) => i !== index));
  }

  protected isLastRow(index: number): boolean {
    return index === this.rows().length - 1;
  }

  private emptyRow(): SalesRow {
    return {
      flowerType: '',
      bagCount: '',
      totalWeight: '',
      price: '',
      amount: '',
      customerName: '',
      flowerInvalid: false,
      customerInvalid: false,
    };
  }

  protected onDecimalKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const key = event.key;
    if (
      key.length !== 1 ||
      key === 'Backspace' ||
      key === 'Delete' ||
      key === 'Tab' ||
      key === 'Enter' ||
      key === 'Escape' ||
      key === 'ArrowLeft' ||
      key === 'ArrowRight' ||
      key === 'ArrowUp' ||
      key === 'ArrowDown' ||
      key === 'Home' ||
      key === 'End'
    ) {
      return;
    }
    if (key === '.') {
      if ((event.target as HTMLInputElement).value.includes('.')) {
        event.preventDefault();
      }
      return;
    }
    if (!/[0-9]/.test(key)) {
      event.preventDefault();
    }
  }

  protected sanitizeDecimal(value: string): string {
    const cleaned = value.replace(/[^0-9.]/g, '');
    const firstDot = cleaned.indexOf('.');
    if (firstDot === -1) {
      return cleaned;
    }
    return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  }

  protected onBagInput(index: number): void {
    const row = this.rows()[index];
    const cleaned = row.bagCount.replace(/[^0-9]/g, '');
    this.updateRow(index, { bagCount: cleaned });
  }

  protected recalcRowAmount(index: number): void {
    const row = this.rows()[index];
    if (row.totalWeight.trim() === '' || row.price.trim() === '') {
      return;
    }
    const weight = parseFloat(row.totalWeight);
    const rate = parseFloat(row.price);
    if (!Number.isNaN(weight) && !Number.isNaN(rate)) {
      this.updateRow(index, { amount: String(roundOff(weight * rate)) });
    }
  }

  protected recalcRowRate(index: number): void {
    const row = this.rows()[index];
    if (row.totalWeight.trim() === '' || row.amount.trim() === '') {
      return;
    }
    const weight = parseFloat(row.totalWeight);
    const amount = parseFloat(row.amount);
    if (!Number.isNaN(weight) && !Number.isNaN(amount) && weight !== 0) {
      this.updateRow(index, { price: String(roundOff(amount / weight)) });
    }
  }

  protected onQtyChange(index: number): void {
    const row = this.rows()[index];
    if (row.totalWeight.trim() === '') {
      return;
    }
    // If rate exists, qty change => amount = rate * qty (traditional)
    // If rate empty but amount exists => rate = amount / qty (amount-first workflow)
    if (row.price.trim() !== '') {
      this.recalcRowAmount(index);
    } else if (row.amount.trim() !== '') {
      this.recalcRowRate(index);
    }
  }

  protected validateFarmer(): void {
    const value = this.farmer().trim();
    if (value === '') {
      this.farmerInvalid.set(false);
      return;
    }
    this.farmerInvalid.set(!this.matchesMaster(value, this.master().farmers));
  }

  protected validateFlower(index: number): void {
    const value = this.rows()[index].flowerType.trim();
    this.updateRow(index, { flowerInvalid: value !== '' && !this.matchesMaster(value, this.master().flowers) });
  }

  protected validateCustomer(index: number): void {
    const value = this.rows()[index].customerName.trim();
    this.updateRow(index, { customerInvalid: value !== '' && !this.matchesMaster(value, this.master().buyers) });
  }

  protected onCustomerEnter(index: number): void {
    if (!this.isLastRow(index)) {
      return;
    }
    this.addRow();
  }

  private matchesMaster(value: string, list: string[]): boolean {
    const lower = value.trim().toLowerCase();
    return list.some((item) => item.toLowerCase() === lower);
  }

  protected resetGrid(): void {
    this.farmer.set('');
    this.farmerInvalid.set(false);
    this.salesDate.set(formatApiDate(new Date()));
    this.rows.set([]);
    this.debit.set('0');
    this.addRow();
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    const farmer = this.farmer().trim();
    if (!farmer) {
      this.toast.error(this.i18n.translate('sales.error.farmer.required'));
      this.farmerInvalid.set(true);
      return;
    }
    if (!this.salesDate()) {
      this.toast.error(this.i18n.translate('sales.error.date.required'));
      return;
    }
    if (!this.matchesMaster(farmer, this.master().farmers)) {
      this.toast.error(this.i18n.translate('sales.error.farmer.notfound'));
      this.farmerInvalid.set(true);
      return;
    }

    const lineItems: SalesLineInput[] = [];
    for (let i = 0; i < this.rows().length; i++) {
      const row = this.rows()[i];
      const flower = row.flowerType.trim();
      const customer = row.customerName.trim();
      const weight = row.totalWeight.trim();
      const price = row.price.trim();
      const amount = row.amount.trim();

      if (!flower) {
        this.toast.error(this.i18n.translate('sales.error.flower.type.row', i + 1));
        return;
      }
      if (!this.matchesMaster(flower, this.master().flowers)) {
        this.toast.error(this.i18n.translate('sales.error.flower.notfound.row', i + 1));
        this.updateRow(i, { flowerInvalid: true });
        return;
      }
      if (!customer) {
        this.toast.error(this.i18n.translate('sales.error.customer.name.row', i + 1));
        return;
      }
      if (!this.matchesMaster(customer, this.master().buyers)) {
        this.toast.error(this.i18n.translate('sales.error.buyer.notfound.row', i + 1));
        this.updateRow(i, { customerInvalid: true });
        return;
      }
      if (weight !== '' && !isDecimal(weight)) {
        this.toast.error(this.i18n.translate('sales.error.weight.row', i + 1));
        return;
      }
      if (price !== '' && !isDecimal(price)) {
        this.toast.error(this.i18n.translate('sales.error.price.row', i + 1));
        return;
      }
      if (!amount) {
        this.toast.error(this.i18n.translate('sales.error.amount.row', i + 1));
        return;
      }
      if (!isDecimal(amount)) {
        this.toast.error(this.i18n.translate('sales.error.amount.row', i + 1));
        return;
      }
      if (parseFloat(amount) <= 0) {
        this.toast.error(this.i18n.translate('sales.error.amount.positive.row', i + 1));
        return;
      }

      lineItems.push({ flowerType: flower, bagCount: row.bagCount?.trim() || undefined, totalWeight: weight, price, amount, customerName: customer });
    }

    if (lineItems.length === 0) {
      this.toast.error(this.i18n.translate('sales.error.no.rows'));
      return;
    }

    const summary = this.summary();
    this.saving.set(true);
    this.farmerLedgerService.getFarmerList().subscribe({
      next: (ledgerResponse) => {
        let ledgerActive = 'Y';
        let updatePreviousYRecords = false;
        if (ledgerResponse.success && ledgerResponse.data) {
          const farmerEntry = ledgerResponse.data.find(
            (e) => e.farmerName.toLowerCase() === farmer.toLowerCase(),
          );
          if (farmerEntry) {
            const newClosingBalance = (farmerEntry.outstandingBalance ?? 0) + summary.final;
            if (newClosingBalance === 0) {
              ledgerActive = 'N';
              updatePreviousYRecords = true;
            }
          }
        }
        this.salesService
          .save({
            farmerName: farmer,
            salesDate: this.salesDate(),
            totalSalesAmt: String(summary.total),
            commissionAmt: String(summary.commission),
            netAmount: String(summary.net),
            finalTotal: String(summary.final),
            debitAmount: String(summary.debit),
            rows: lineItems,
            ledgerActive,
            updatePreviousYRecords,
          })
          .subscribe({
            next: (response) => {
              this.saving.set(false);
              if (response.success) {
                this.toast.success(response.message);
                this.resetGrid();
              } else {
                this.toast.error(response.message);
              }
            },
            error: (error) => {
              this.saving.set(false);
              this.toast.error(extractErrorMessage(error, this.i18n.translate('sales.error.save.failed')));
            },
          });
      },
      error: () => {
        this.salesService
          .save({
            farmerName: farmer,
            salesDate: this.salesDate(),
            totalSalesAmt: String(summary.total),
            commissionAmt: String(summary.commission),
            netAmount: String(summary.net),
            finalTotal: String(summary.final),
            debitAmount: String(summary.debit),
            rows: lineItems,
          })
          .subscribe({
            next: (response) => {
              this.saving.set(false);
              if (response.success) {
                this.toast.success(response.message);
                this.resetGrid();
              } else {
                this.toast.error(response.message);
              }
            },
            error: (error) => {
              this.saving.set(false);
              this.toast.error(extractErrorMessage(error, this.i18n.translate('sales.error.save.failed')));
            },
          });
      },
    });
  }

  protected async printReport(format: ReceiptFormat): Promise<void> {
    if (!this.farmer().trim()) {
      this.toast.error(this.i18n.translate('sales.error.enter.farmer.print'));
      return;
    }
    const rows = this.rows();
    if (rows.length === 0) {
      this.toast.error(this.i18n.translate('sales.error.no.rows.print'));
      return;
    }

    const bagLimits = this.bagLimits();
    const summary = this.summary();
    const t = this.i18n.translate.bind(this.i18n);

    let rowsHtml = '';
    rows.forEach((row, i) => {
      rowsHtml +=
        '<tr>' +
        '<td class="left">' + (i + 1) + '</td>' +
        '<td class="left">' + (row.flowerType || '-') + '</td>' +
        '<td class="right">' + (row.totalWeight ? this.formatWeight(row.totalWeight) : '-') + '</td>' +
        '<td class="right">' + (row.price || '-') + '</td>' +
        '<td class="right">' + (row.amount || '-') + '</td>' +
        '</tr>';
    });

    const salesBagMap = new Map<string, number>();
    rows.forEach((row) => {
      const flower = (row.flowerType || '').trim();
      if (!flower) return;
      const lower = flower.toLowerCase();
      salesBagMap.set(lower, (salesBagMap.get(lower) || 0) + (parseInt(row.bagCount) || 0));
    });
    let bagSideHtml = '';
    if (bagLimits.length > 0) {
      let bagSideBody = '';
      bagLimits.forEach((config) => {
        const flowerName: string = config.flowerName;
        const lower = flowerName.trim().toLowerCase();
        const salesBagCount = salesBagMap.get(lower) || 0;
        const configuredDisplay =
          config.bagCount != null && (config.bagCount as number) > 0 ? String(config.bagCount) : '—';
        bagSideBody +=
          '<div style="margin-bottom:4px;">' +
          '<div style="font-weight:700; font-size:9.5pt; text-transform:uppercase; letter-spacing:normal;">' +
          flowerName +
          '</div>' +
          '<div style="font-size:9pt; line-height:1.35;">' +
          t('bag.limit.configured') +
          ': ' +
          configuredDisplay +
          '</div>' +
          '<div style="font-size:9pt; line-height:1.35;">' +
          t('bag.limit.sales.count') +
          ': ' +
          salesBagCount +
          '</div>' +
          '</div>';
      });
      bagSideHtml =
        '<div style="min-width:90px; max-width:110px; text-align:left; border-left:1px solid #000; padding-left:6px; margin-left:6px;">' +
        '<div style="font-size:10pt; font-weight:700; text-transform:uppercase; letter-spacing:normal; text-align:center; margin-bottom:3px;">' +
        t('bag.limit.title') +
        '</div>' +
        bagSideBody +
        '</div>';
    }

    const content =
      '<div class="bl-head">' +
      '<div class="print-info">' +
      '<span><strong>' + t('report.farmer') + '</strong> ' + this.farmer() + '</span>' +
      '<span><strong>' + t('report.date') + '</strong> ' + formatDate(this.salesDate()) + '</span>' +
      '</div>' +
      bagSideHtml +
      '</div>' +
      '<table>' +
      '<colgroup>' +
      '<col style="width:8%"><col style="width:31%"><col style="width:18%"><col style="width:18%"><col style="width:25%">' +
      '</colgroup>' +
      '<thead><tr>' +
      '<th class="left">#</th>' +
      '<th class="left">' + t('report.col.flower.type') + '</th>' +
      '<th class="right">' + t('report.col.weight') + '</th>' +
      '<th class="right">' + t('report.col.price') + '</th>' +
      '<th class="right">' + t('report.col.total') + '</th>' +
      '</tr></thead><tbody>' + rowsHtml + '</tbody></table>' +
      '<div class="divider"></div>' +
      '<div class="summary">' +
      '<p><span>' + t('report.total') + '</span><strong>' + this.formatCurrency(summary.total) + '</strong></p>' +
      '<p><span>' + t('report.commission').replace('{pct}', this.commissionConfig.percentLabel()) + '</span><strong>' + this.formatCurrency(summary.commission) + '</strong></p>' +
      '<p><span>' + t('report.net.amount') + '</span><strong>' + this.formatCurrency(summary.net) + '</strong></p>' +
      '<p><span>' + t('report.debit') + '</span><strong>' + this.formatCurrency(summary.debit) + '</strong></p>' +
      '<p class="final"><span>' + t('report.final.total') + '</span><strong>' + this.formatCurrency(summary.final) + '</strong></p>' +
      '</div>';

    const result = await this.receipt.output(content, {
      title: t('print.receipt.title'),
      fileBase: 'sales-receipt',
      format,
    });
    if (result.status !== 'ok') {
      this.toast.error(result.message);
    }
  }

  protected shareReport(): void {
    if (!this.farmer().trim()) {
      this.toast.error(this.i18n.translate('sales.error.enter.farmer.share'));
      return;
    }
    const rows = this.rows();
    if (rows.length === 0) {
      this.toast.error(this.i18n.translate('sales.error.no.rows.share'));
      return;
    }

    const shopName = this.auth.user()?.shopName ?? '';
    const t = this.i18n.translate.bind(this.i18n);
    const lines: string[] = [];
    lines.push(shopName);
    lines.push('');
    lines.push('=== ' + t('report.sales.collection') + ' ===');
    lines.push(t('report.farmer') + this.farmer());
    lines.push(t('report.date') + formatDate(this.salesDate()));
    lines.push('');
    lines.push(t('report.col.sno') + ' | ' + t('sales.flower') + ' | ' + t('report.col.weight') + ' | ' + t('report.col.price') + ' | ' + t('report.col.total') + ' | ' + t('report.col.customer'));
    lines.push('-----------------------------------------------');

    rows.forEach((row, i) => {
      lines.push(
        (i + 1) + '     | ' + (row.flowerType || '-') + ' | ' + (row.totalWeight ? this.formatWeight(row.totalWeight) : '-') + ' | ' +
        (row.price || '-') + ' | ' + (row.amount || '-') + ' | ' + (row.customerName || '-'),
      );
    });

    lines.push('');
    lines.push(t('report.total') + this.formatCurrency(this.summary().total));
    lines.push(t('report.commission').replace('{pct}', this.commissionConfig.percentLabel()) + this.formatCurrency(this.summary().commission));
    lines.push(t('report.net.amount') + this.formatCurrency(this.summary().net));
    lines.push(t('report.debit') + this.formatCurrency(this.summary().debit));
    lines.push(t('report.final.total') + this.formatCurrency(this.summary().final));

    const text = lines.join('\n');
    const title = shopName + ' - ' + t('report.title');

    if (navigator.share) {
      navigator
        .share({ title, text })
        .catch(() => {});
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    }
  }
}
