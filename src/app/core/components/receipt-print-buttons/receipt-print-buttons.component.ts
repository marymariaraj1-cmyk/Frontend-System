import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';

import { I18nPipe } from '../../pipes/i18n.pipe';
import { BluetoothPrintService } from '../../services/bluetooth-print.service';
import { ReceiptFormat } from '../../services/receipt.service';

@Component({
  selector: 'app-receipt-print-buttons',
  standalone: true,
  imports: [I18nPipe],
  template: `
    <span class="rcpt-print-group">
      <button type="button" [class]="cssClass" [disabled]="disabled || busy()" (click)="onPrint('pdf')">
        <span class="material-symbols-rounded">print</span>
        {{ 'print.format.pdf' | i18n }}
      </button>
      <button type="button" [class]="cssClass" [disabled]="disabled || busy()" (click)="onPrint('image')">
        <span class="material-symbols-rounded">image</span>
        {{ 'print.format.image' | i18n }}
      </button>
      @if (bt.isSupported()) {
        <button type="button" [class]="cssClass" [disabled]="disabled || busy()" (click)="onBluetooth()">
          <span class="material-symbols-rounded">bluetooth</span>
          {{ 'print.bluetooth' | i18n }}
        </button>
        <button type="button" class="rcpt-bt-help" (click)="showHelp.set(true)" [attr.aria-label]="'print.bluetooth.help.title' | i18n" title="{{ 'print.bluetooth.help.title' | i18n }}">
          <span class="material-symbols-rounded">info</span>
        </button>
      }
    </span>

    @if (showHelp()) {
      <div class="rcpt-bt-help-backdrop" (click)="showHelp.set(false)">
        <div class="rcpt-bt-help-dialog" (click)="$event.stopPropagation()">
          <div class="rcpt-bt-help-head">
            <span class="material-symbols-rounded">bluetooth</span>
            <strong>{{ 'print.bluetooth.help.title' | i18n }}</strong>
          </div>
          <div class="rcpt-bt-help-body">{{ 'print.bluetooth.help.body' | i18n }}</div>
          <div class="rcpt-bt-help-actions">
            <a class="btn btn-secondary" [href]="bt.getPlayStoreUrl()" target="_blank" rel="noopener">
              {{ 'print.bluetooth.help.open.store' | i18n }}
            </a>
            <button type="button" class="btn btn-primary" (click)="showHelp.set(false)">OK</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .rcpt-print-group {
        display: inline-flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
      }
      .rcpt-bt-help {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: none;
        background: transparent;
        color: #5b6b79;
        cursor: pointer;
        padding: 2px;
        line-height: 1;
      }
      .rcpt-bt-help .material-symbols-rounded { font-size: 20px; }
      .rcpt-bt-help:hover { color: #2f6b3f; }
      .rcpt-bt-help-backdrop {
        position: fixed; inset: 0; background: rgba(0,0,0,.35);
        z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 16px;
      }
      .rcpt-bt-help-dialog {
        background: #fff; color: #1a1a1a; max-width: 520px; width: 100%;
        border-radius: 12px; padding: 18px; box-shadow: 0 10px 30px rgba(0,0,0,.25);
      }
      .rcpt-bt-help-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 16px; }
      .rcpt-bt-help-body { white-space: pre-line; line-height: 1.6; font-size: 14px; margin-bottom: 16px; }
      .rcpt-bt-help-actions { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
    `,
  ],
})
export class ReceiptPrintButtonsComponent {
  readonly bt = inject(BluetoothPrintService);
  @Input() cssClass = 'btn btn-secondary';
  @Input() disabled = false;
  @Output() print = new EventEmitter<ReceiptFormat>();

  readonly showHelp = signal(false);
  readonly busy = signal(false);

  onPrint(format: ReceiptFormat): void {
    this.print.emit(format);
  }

  async onBluetooth(): Promise<void> {
    if (this.busy() || this.disabled) return;
    this.busy.set(true);
    try {
      // Emit so the existing screen handler builds content and calls receipt.output(..., format:'bluetooth').
      this.print.emit('bluetooth');
    } finally {
      // Release after a short delay; actual work happens in the screen handler.
      setTimeout(() => this.busy.set(false), 1500);
    }
  }
}
