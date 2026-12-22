import { Injectable, inject, signal } from '@angular/core';

import { PaperSizeService } from './paper-size.service';

export type BtButtonMode = 'auto' | 'always' | 'hide';

export interface BtPrintSettings {
  mode: BtButtonMode;
  widthDots: number;
}

const MODE_KEY = 'bb_bt_print_mode';
const WIDTH_KEY = 'bb_bt_print_width_dots';

const WIDTH_BY_PAPER: Record<string, number> = {
  '3in': 576,
  '4in': 832,
};

function clampWidth(v: number): number {
  if (!Number.isFinite(v)) return 576;
  return Math.min(1000, Math.max(200, Math.round(v)));
}

function readMode(): BtButtonMode {
  try {
    const v = localStorage.getItem(MODE_KEY);
    if (v === 'always' || v === 'hide' || v === 'auto') return v;
  } catch { /* ignore */ }
  return 'auto';
}

function readWidth(): number | null {
  try {
    const raw = localStorage.getItem(WIDTH_KEY);
    if (raw == null || raw === '') return null;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 200 && n <= 1000) return Math.round(n);
  } catch { /* ignore */ }
  return null;
}

function detectAndroidAuto(): boolean {
  try {
    const nav: any = navigator as any;
    const ua = String(nav.userAgent || '');
    if (/Android/i.test(ua)) return true;
    if (nav.userAgentData?.platform === 'Android') return true;

    // Android in Chrome "Desktop site" mode reports Linux.
    const platform = String(nav.userAgentData?.platform || nav.platform || '');
    const isLinux = nav.userAgentData?.platform === 'Linux' || /Linux/i.test(platform);
    const hasTouch = Number(nav.maxTouchPoints || 0) > 1;
    const isCrOS = /CrOS/i.test(ua);
    if (isLinux && hasTouch && !isCrOS) return true;
  } catch { /* ignore */ }
  return false;
}

@Injectable({ providedIn: 'root' })
export class BluetoothPrintService {
  private readonly paperSize = inject(PaperSizeService);

  readonly mode = signal<BtButtonMode>(readMode());
  readonly widthDotsSetting = signal<number | null>(readWidth());

  /** Effective width: explicit BT setting, else follow 3in/4in toggle. */
  effectiveWidthDots(): number {
    const explicit = this.widthDotsSetting();
    if (explicit != null) return clampWidth(explicit);
    return WIDTH_BY_PAPER[this.paperSize.size()] ?? 576;
  }

  setMode(mode: BtButtonMode): void {
    this.mode.set(mode);
    try { localStorage.setItem(MODE_KEY, mode); } catch { /* ignore */ }
  }

  setWidthDots(value: number | null): void {
    if (value == null || !Number.isFinite(value)) {
      this.widthDotsSetting.set(null);
      try { localStorage.removeItem(WIDTH_KEY); } catch { /* ignore */ }
      return;
    }
    const v = clampWidth(value);
    this.widthDotsSetting.set(v);
    try { localStorage.setItem(WIDTH_KEY, String(v)); } catch { /* ignore */ }
  }

  isSupported(): boolean {
    const m = this.mode();
    if (m === 'always') return true;
    if (m === 'hide') return false;
    return detectAndroidAuto();
  }

  /** True when auto-detection would show the button on this device. */
  isAutoDetectedAndroid(): boolean {
    return detectAndroidAuto();
  }

  isDesktopLike(): boolean {
    try {
      const ua = String(navigator.userAgent || '');
      if (/Windows NT|Macintosh|Mac OS X/i.test(ua) && !/Android/i.test(ua)) return true;
    } catch { /* ignore */ }
    return false;
  }


  async printTest(logoDataUrl?: string | null): Promise<void> {
    const mod = await import('./bluetooth-print.runtime');
    await mod.runBluetoothTestPrint({ widthDots: this.effectiveWidthDots(), logoDataUrl: logoDataUrl ?? null });
  }

  getPlayStoreUrl(): string {
    return 'https://play.google.com/store/apps/details?id=mate.bluetoothprint';
  }

  getSchemePrefix(): string {
    return 'my.bluetoothprint.scheme://';
  }
}
