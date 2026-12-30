import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import {
  PrintCustomization,
  PrintCustomizationRequest,
} from '../../core/models/print-customization';
import { I18nPipe } from '../../core/pipes/i18n.pipe';
import {
  RELIGION_OPTIONS,
  decodeReligionValue,
  decodeShopLogoValue,
  encodeReligionValue,
  encodeShopLogoValue,
} from '../../core/print/print-customization-codec';
import { svgToDataUri } from '../../core/print/print-svg.util';
import {
  ReligionSymbol,
  religionByKey,
  symbolByKey,
} from '../../core/print/religion-symbols';
import {
  DEFAULT_EMBLEM_KEY,
  DEFAULT_EMBLEM_POSITION,
  DEFAULT_LAYOUT_KEY,
  DEFAULT_PALETTE_KEY,
  EmblemPosition,
  SHOP_EMBLEMS,
  SHOP_EMBLEM_POSITIONS,
  SHOP_LAYOUTS,
  SHOP_PALETTES,
  ShopEmblem,
  ShopLayout,
  ShopPalette,
  emblemByKey,
  emblemPositionByKey,
  generateEmblemSvg,
  generateShopLogoSvg,
  layoutByKey,
  paletteByKey,
} from '../../core/print/shop-logo';
import { BluetoothPrintService, BtButtonMode } from '../../core/services/bluetooth-print.service';
import { I18nService } from '../../core/services/i18n.service';
import { PaperSize, normalizePaperSize } from '../../core/services/paper-size.service';
import { PrintCustomizationService } from '../../core/services/print-customization.service';
import { PrintHeaderService } from '../../core/services/print-header.service';
import { ToastService } from '../../core/services/toast.service';
import { extractErrorMessage } from '../../core/utils/http-error.util';

const MAX_MOBILE_NUMBERS = 5;
const LOGO_TEXT_PATTERN = /^[A-Za-z0-9]{3,5}$/;
const MOBILE_NUMBER_PATTERN = /^\d{10}$/;

type FieldName =
  | 'religionLogo'
  | 'religionSentence'
  | 'shopLogoText'
  | 'shopLogoColor'
  | 'shopName'
  | 'shopAddress'
  | 'shopDistrict'
  | 'shopState'
  | 'mobileNumbers';

function shopLogoValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '').trim();
  if (!value) {
    return null;
  }
  return LOGO_TEXT_PATTERN.test(value) ? null : { logoFormat: true };
}

function mobileNumbersValidator(control: AbstractControl): ValidationErrors | null {
  const raw = String(control.value ?? '').trim();
  if (!raw) {
    return null;
  }
  const parts = raw
    .split('/')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length > MAX_MOBILE_NUMBERS) {
    return { mobileCount: true };
  }
  if (parts.some((part) => !MOBILE_NUMBER_PATTERN.test(part))) {
    return { mobileFormat: true };
  }
  return null;
}

@Component({
  selector: 'app-print-customization',
  standalone: true,
  imports: [ReactiveFormsModule, I18nPipe, DatePipe],
  templateUrl: './print-customization.html',
  styleUrl: './print-customization.css',
})
export class PrintCustomizationComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly printCustomization = inject(PrintCustomizationService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  protected readonly bt = inject(BluetoothPrintService);
  private readonly printHeader = inject(PrintHeaderService);

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly monoPreview = signal(false);
  protected readonly maxMobileNumbers = MAX_MOBILE_NUMBERS;
  protected readonly today = new Date();
  protected readonly btTestBusy = signal(false);
  protected readonly btCustomWidth = signal(String(this.bt.widthDotsSetting() ?? ''));

  protected readonly religions = RELIGION_OPTIONS;
  protected readonly emblems = SHOP_EMBLEMS;
  protected readonly emblemPositions = SHOP_EMBLEM_POSITIONS;
  protected readonly palettes = SHOP_PALETTES;
  protected readonly layouts = SHOP_LAYOUTS;

  protected readonly form = this.fb.nonNullable.group({
    religionLogo: '',
    religionSymbol: '',
    religionSentence: ['', [Validators.maxLength(1000)]],
    shopLogoText: ['', [shopLogoValidator]],
    shopLogoEmblem: DEFAULT_EMBLEM_KEY,
    shopLogoEmblemPosition: DEFAULT_EMBLEM_POSITION as EmblemPosition,
    shopLogoPalette: DEFAULT_PALETTE_KEY,
    shopLogoLayout: DEFAULT_LAYOUT_KEY,
    shopLogoColor: paletteByKey(DEFAULT_PALETTE_KEY).primary,
    shopName: ['', [Validators.required, Validators.maxLength(1000)]],
    shopAddress: ['', [Validators.maxLength(1000)]],
    shopDistrict: ['', [Validators.maxLength(100)]],
    shopState: ['', [Validators.maxLength(100)]],
    mobileNumbers: ['', [mobileNumbersValidator]],
    paperSize: '3in' as PaperSize,
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(silent = false): void {
    this.printCustomization.get().subscribe({
      next: (res) => {
        if (res?.success) {
          this.printCustomization.set(res.data ?? null);
          this.applyConfig(res.data ?? null);
        } else if (!silent) {
          this.toast.error(
            res?.message || this.i18n.translate('print.customization.load.failed'),
          );
        }
      },
      error: (error) => {
        if (!silent) {
          this.toast.error(
            extractErrorMessage(error, this.i18n.translate('print.customization.load.failed')),
          );
        }
      },
    });
  }

  protected reset(): void {
    this.load(true);
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.error(this.i18n.translate('print.customization.invalid'));
      return;
    }

    const value = this.form.getRawValue();
    const logoText = value.shopLogoText.trim().toUpperCase();
    const palette = paletteByKey(value.shopLogoPalette);
    const body: PrintCustomizationRequest = {
      religionLogo: value.religionLogo
        ? encodeReligionValue(value.religionLogo, value.religionSymbol)
        : null,
      religionSentence: value.religionSentence.trim() || null,
      shopLogoText: logoText
        ? encodeShopLogoValue(
            logoText,
            value.shopLogoEmblem,
            value.shopLogoPalette,
            value.shopLogoLayout,
            value.shopLogoEmblemPosition,
          )
        : null,
      shopLogoColor: logoText ? palette.primary : null,
      shopName: value.shopName.trim(),
      shopAddress: value.shopAddress.trim() || null,
      shopDistrict: value.shopDistrict.trim() || null,
      shopState: value.shopState.trim() || null,
      mobileNumbers: this.normalizedMobileNumbers() || null,
      paperSize: value.paperSize,
    };

    this.saving.set(true);
    this.printCustomization.save(body).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res?.success) {
          this.printCustomization.set(res.data ?? null);
          this.applyConfig(res.data ?? null);
          this.toast.success(
            res.message || this.i18n.translate('print.customization.save.success'),
          );
        } else {
          this.toast.error(
            res?.message || this.i18n.translate('print.customization.save.failed'),
          );
        }
      },
      error: (error) => {
        this.saving.set(false);
        this.toast.error(
          extractErrorMessage(error, this.i18n.translate('print.customization.save.failed')),
        );
      },
    });
  }

  protected currentSymbols(): ReligionSymbol[] {
    return religionByKey(this.form.controls.religionLogo.value)?.symbols ?? [];
  }

  protected circledSymbols(): ReligionSymbol[] {
    return this.currentSymbols().filter((symbol) => !symbol.outline);
  }

  protected outlinedSymbols(): ReligionSymbol[] {
    return this.currentSymbols().filter((symbol) => symbol.outline);
  }

  protected onReligionChange(): void {
    const first = this.currentSymbols()[0];
    this.form.controls.religionSymbol.setValue(first?.key ?? '');
  }

  protected selectSymbol(symbol: ReligionSymbol): void {
    this.form.controls.religionSymbol.setValue(symbol.key);
  }

  protected symbolSelected(symbol: ReligionSymbol): boolean {
    return this.form.controls.religionSymbol.value === symbol.key;
  }

  protected symbolDataUri(symbol: ReligionSymbol): string {
    return svgToDataUri(symbol.svg);
  }

  protected symbolLabel(symbol: ReligionSymbol): string {
    const name = this.i18n.translate(symbol.nameKey);
    return symbol.outline
      ? `${name} (${this.i18n.translate('print.customization.symbol.no-circle')})`
      : name;
  }

  protected selectedReligionDataUri(): string {
    const symbol = this.selectedReligionSymbol();
    return symbol ? svgToDataUri(symbol.svg) : '';
  }

  protected selectedReligionOutline(): boolean {
    return !!this.selectedReligionSymbol()?.outline;
  }

  private selectedReligionSymbol(): ReligionSymbol | undefined {
    return symbolByKey(
      this.form.controls.religionLogo.value,
      this.form.controls.religionSymbol.value,
    );
  }

  protected selectEmblem(emblem: ShopEmblem): void {
    this.form.controls.shopLogoEmblem.setValue(emblem.key);
  }

  protected selectEmblemPosition(position: EmblemPosition): void {
    this.form.controls.shopLogoEmblemPosition.setValue(position);
  }

  protected selectPalette(palette: ShopPalette): void {
    this.form.controls.shopLogoPalette.setValue(palette.key);
    this.form.controls.shopLogoColor.setValue(palette.primary);
  }

  protected selectLayout(layout: ShopLayout): void {
    this.form.controls.shopLogoLayout.setValue(layout.key);
  }

  protected selectPaperSize(size: PaperSize): void {
    this.form.controls.paperSize.setValue(size);
  }

  protected emblemDataUri(emblem: ShopEmblem): string {
    return svgToDataUri(
      generateEmblemSvg(
        emblem.key,
        this.form.controls.shopLogoPalette.value,
        this.monoPreview() ? 'mono' : 'color',
      ),
    );
  }

  protected logoPreviewDataUri(): string {
    const text = this.form.controls.shopLogoText.value.trim().toUpperCase();
    if (!text) {
      return '';
    }
    const svg = generateShopLogoSvg({
      text,
      emblemKey: this.form.controls.shopLogoEmblem.value,
      paletteKey: this.form.controls.shopLogoPalette.value,
      layoutKey: this.form.controls.shopLogoLayout.value,
      emblemPosition: this.form.controls.shopLogoEmblemPosition.value,
      mode: this.monoPreview() ? 'mono' : 'color',
    });
    return svg ? svgToDataUri(svg) : '';
  }

  protected previewLogoClass(): string {
    return `pc-generated-logo pc-generated-logo-${layoutByKey(this.form.controls.shopLogoLayout.value).key}`;
  }

  protected toggleMonoPreview(): void {
    this.monoPreview.update((value) => !value);
  }

  protected onPickerKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const group = target?.closest('[role="radiogroup"]');
    if (!group) {
      return;
    }
    const tiles = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]'));
    const index = target ? tiles.indexOf(target) : -1;
    if (index < 0 || tiles.length === 0) {
      return;
    }
    let next = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (index + 1) % tiles.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (index - 1 + tiles.length) % tiles.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = tiles.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    tiles[next].focus();
    tiles[next].click();
  }

  protected previewMobileText(): string {
    return this.splitMobiles(this.form.controls.mobileNumbers.value).join(' / ');
  }

  protected mobileCount(): number {
    return this.splitMobiles(this.form.controls.mobileNumbers.value).length;
  }

  protected showError(name: FieldName): boolean {
    const control = this.form.get(name);
    return !!control && control.invalid && (control.touched || this.submitted());
  }

  protected errorText(name: FieldName): string {
    const errors = this.form.get(name)?.errors;
    if (!errors) {
      return '';
    }
    if (errors['required']) {
      return this.i18n.translate('print.customization.error.required');
    }
    if (errors['maxlength']) {
      return this.i18n.translate(
        'print.customization.error.maxlength',
        errors['maxlength'].requiredLength,
      );
    }
    if (errors['logoFormat']) {
      return this.i18n.translate('print.customization.error.logo.format');
    }
    if (errors['mobileFormat']) {
      return this.i18n.translate('print.customization.error.mobile.format');
    }
    if (errors['mobileCount']) {
      return this.i18n.translate('print.customization.error.mobile.count');
    }
    return '';
  }

  protected setBtMode(mode: BtButtonMode): void {
    this.bt.setMode(mode);
  }

  protected setBtWidthPreset(dots: number): void {
    this.bt.setWidthDots(dots);
    this.btCustomWidth.set(String(dots));
  }

  protected applyBtCustomWidth(): void {
    const n = Number(this.btCustomWidth());
    if (Number.isFinite(n) && n >= 200 && n <= 1000) {
      this.bt.setWidthDots(Math.round(n));
      this.btCustomWidth.set(String(Math.round(n)));
    } else {
      this.btCustomWidth.set(String(this.bt.effectiveWidthDots()));
    }
  }

  protected clearBtWidthToDefault(): void {
    this.bt.setWidthDots(null);
    this.btCustomWidth.set('');
  }

  protected async testBtPrint(): Promise<void> {
    if (this.btTestBusy()) return;
    this.btTestBusy.set(true);
    try {
      let logo: string | null = null;
      try {
        const header = await firstValueFrom(this.printHeader.load(true));
        logo = (header as any)?.shopLogoDataUri || null;
      } catch { /* no logo */ }
      await this.bt.printTest(logo);
      this.toast.success(this.i18n.translate('print.bluetooth.test.done'));
    } catch {
      this.toast.error(this.i18n.translate('print.bluetooth.error.prepare'));
    } finally {
      this.btTestBusy.set(false);
    }
  }

  private applyConfig(config: PrintCustomization | null): void {
    this.submitted.set(false);
    if (!config) {
      this.form.reset({
        religionLogo: '',
        religionSymbol: '',
        religionSentence: '',
        shopLogoText: '',
        shopLogoEmblem: DEFAULT_EMBLEM_KEY,
        shopLogoEmblemPosition: DEFAULT_EMBLEM_POSITION,
        shopLogoPalette: DEFAULT_PALETTE_KEY,
        shopLogoLayout: DEFAULT_LAYOUT_KEY,
        shopLogoColor: paletteByKey(DEFAULT_PALETTE_KEY).primary,
        shopName: '',
        shopAddress: '',
        shopDistrict: '',
        shopState: '',
        mobileNumbers: '',
        paperSize: '3in',
      });
      this.form.markAsPristine();
      return;
    }

    const religion = decodeReligionValue(config.religionLogo);
    const logo = decodeShopLogoValue(config.shopLogoText);
    this.form.reset({
      religionLogo: religion.religion,
      religionSymbol: religion.symbolKey,
      religionSentence: config.religionSentence ?? '',
      shopLogoText: logo.text,
      shopLogoEmblem: emblemByKey(logo.emblemKey).key,
      shopLogoEmblemPosition: emblemPositionByKey(logo.emblemPosition).key,
      shopLogoPalette: paletteByKey(logo.paletteKey).key,
      shopLogoLayout: layoutByKey(logo.layoutKey).key,
      shopLogoColor: paletteByKey(logo.paletteKey).primary,
      shopName: config.shopName ?? '',
      shopAddress: config.shopAddress ?? '',
      shopDistrict: config.shopDistrict ?? '',
      shopState: config.shopState ?? '',
      mobileNumbers: config.mobileNumbers ?? '',
      paperSize: normalizePaperSize(config.paperSize),
    });
    this.form.markAsPristine();
  }

  private splitMobiles(raw: string): string[] {
    return (raw ?? '')
      .split('/')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  }

  private normalizedMobileNumbers(): string {
    return this.splitMobiles(this.form.controls.mobileNumbers.value).join(' / ');
  }
}
