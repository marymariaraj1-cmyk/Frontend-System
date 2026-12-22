import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { PrintHeader } from '../models/print-header';
import { ShopProfile } from '../models/shop-profile';
import { RECEIPT_QUOTES } from '../print/receipt-quotes';
import { buildPrintHeaderHtml } from '../utils/print-header.util';
import { printHtml } from '../utils/print.util';
import { AuthService } from './auth.service';
import { BluetoothPrintService } from './bluetooth-print.service';
import { ClientProfileService } from './client-profile.service';
import { I18nService } from './i18n.service';
import { PaperSize, PaperSizeService } from './paper-size.service';
import { PrintHeaderService } from './print-header.service';

export type ReceiptFormat = 'pdf' | 'image' | 'bluetooth';

export interface ReceiptPaperSpec {
  pageSize: string;
  bodyWidth: string;
  winWidth: number;
}

const PAPER_SPECS: Record<PaperSize, ReceiptPaperSpec> = {
  '3in': { pageSize: '76mm auto', bodyWidth: '72mm', winWidth: 340 },
  '4in': { pageSize: '108mm auto', bodyWidth: '101mm', winWidth: 460 },
};

export interface ReceiptOutput {
  status: 'ok' | 'blocked' | 'error';
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ReceiptService {
  private readonly paperSize = inject(PaperSizeService);
  private readonly clientProfile = inject(ClientProfileService);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly printHeader = inject(PrintHeaderService);
  private readonly btPrint = inject(BluetoothPrintService);

  spec(): ReceiptPaperSpec {
    return PAPER_SPECS[this.paperSize.size()];
  }

  /** Fetch fresh shop profile; fall back to the session shop name on failure. */
  async shopProfile(): Promise<ShopProfile> {
    const fallback: ShopProfile = {
      shopName: this.auth.user()?.shopName ?? '',
      shopAddress: '',
      contactNo: '',
    };
    try {
      const response = await firstValueFrom(this.clientProfile.getShopProfile());
      if (response.success && response.data) {
        return {
          shopName: response.data.shopName ?? fallback.shopName,
          shopAddress: response.data.shopAddress ?? '',
          contactNo: response.data.contactNo ?? '',
        };
      }
    } catch {
      // fall through to session fallback
    }
    return fallback;
  }

  billNo(): string {
    const now = new Date();
    const pad = (n: number, len = 2): string => String(n).padStart(len, '0');
    const stamp =
      `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
      `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const suffix = Math.floor(100 + Math.random() * 900);
    return `${stamp}${suffix}`;
  }

  billDateTime(): { date: string; time: string } {
    const now = new Date();
    const pad = (n: number): string => String(n).padStart(2, '0');
    const date = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
    let hours = now.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    if (hours === 0) {
      hours = 12;
    }
    const time = `${pad(hours)}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${ampm}`;
    return { date, time };
  }

  headerHtml(
    header: PrintHeader | null,
    profile: ShopProfile,
    billNo: string,
    date: string,
    time: string,
  ): string {
    const t = this.i18n.translate.bind(this.i18n);
    const esc = ReceiptService.escape;
    return (
      buildPrintHeaderHtml(header, profile, t('receipt.mobile')) +
      `<div class="rcpt-meta">` +
      `<div><span>${esc(t('receipt.bill.no'))}: ${esc(billNo)}</span></div>` +
      `<div><span>${esc(t('receipt.date'))}: ${esc(date)}</span></div>` +
      `<div><span>${esc(t('receipt.time'))}: ${esc(time)}</span></div>` +
      `</div>`
    );
  }

  footerHtml(): string {
    const t = this.i18n.translate.bind(this.i18n);
    const esc = ReceiptService.escape;
    return (
      `<div class="rcpt-footer">` +
      `<div>${esc(t('receipt.thanks'))}</div>` +
      `<div class="rcpt-quote">${esc(this.randomQuote())}</div>` +
      `</div>`
    );
  }

  /** Pick one quote per print, in the language currently selected on screen. */
  private randomQuote(): string {
    if (RECEIPT_QUOTES.length === 0) {
      return '';
    }
    const quote = RECEIPT_QUOTES[Math.floor(Math.random() * RECEIPT_QUOTES.length)];
    return this.i18n.lang() === 'ta' ? quote.ta : quote.en;
  }

  /**
   * Print typography (Dec19): single source of truth for all receipt prints
   * (PDF/Image/Bluetooth). pt units keep the same physical size on 3in/4in.
   * Old -> New (key elements):
   *  shop name 14px/700/#000 -> 16pt/700; report title 12px -> 13pt/700;
   *  party/strong name 8px -> 12.5pt/700; body/table rows 8.5-9px -> 10pt/500;
   *  table header 8px -> 9.5pt/700; meta/address/mobile 8px/#222 -> 9.5pt/500/#000;
   *  summary labels/values 8px -> 10.5pt/500; key totals 10px/700 -> 11.5pt/700;
   *  final total/balance 10px/700 -> 13pt/700; footer 8px/#222 -> 10pt/500/#000;
   *  quote 7.5px -> 9pt/500 (minimum). Colors all #000, no grey/opacity.
   *  Font: Courier New/Nirmala/Latha/mono -> Noto Sans, Noto Sans Tamil, sans-serif.
   */
  styleHtml(spec: ReceiptPaperSpec): string {
    return (
      this.fontFaceHtml() +
      `<style>` +
      `:root{` +
      `--rcpt-font:"Noto Sans","Noto Sans Tamil",sans-serif;` +
      `--rcpt-color:#000;--rcpt-line:1px solid #000;` +
      `--rcpt-shop-name:16pt;--rcpt-title:13pt;--rcpt-party:12.5pt;` +
      `--rcpt-body:10pt;--rcpt-th:9.5pt;--rcpt-meta:9.5pt;` +
      `--rcpt-summary:10.5pt;--rcpt-total:11.5pt;--rcpt-final:13pt;` +
      `--rcpt-footer:10pt;--rcpt-min:9pt;` +
      `}` +
      `@page{size:${spec.pageSize};margin:0;}` +
      `html{margin:0;padding:0;}` +
      `body{margin:0;padding:2mm 1.5mm;width:${spec.bodyWidth};box-sizing:border-box;` +
      `font-family:var(--rcpt-font);font-size:var(--rcpt-body);line-height:1.35;color:var(--rcpt-color);background:#fff;font-weight:500;` +
      `font-variant-numeric:tabular-nums;letter-spacing:normal;-webkit-font-smoothing:antialiased;}` +
      `.rcpt-shop{text-align:center;border-bottom:var(--rcpt-line);padding-bottom:4px;margin-bottom:4px;}` +
      `.rcpt-shop h2{font-size:var(--rcpt-shop-name);margin:1px 0 2px;font-weight:700;letter-spacing:normal;word-break:break-word;line-height:1.25;}` +
      `.rcpt-shop p{font-size:var(--rcpt-meta);margin:1px 0;color:#000;font-weight:500;}` +
      `.rcpt-religion-logo{display:block;width:38px;height:38px;object-fit:contain;margin:0 auto 3px;}` +
      `.rcpt-religion-sentence{font-size:var(--rcpt-meta);line-height:1.35;margin:0 0 4px;color:#000;word-break:break-word;font-weight:500;}` +
      `.rcpt-shop-logo{display:block;width:46px;height:46px;border-radius:50%;object-fit:contain;margin:2px auto 4px;}` +
      `.rcpt-shop-logo-horizontal{width:auto;height:14mm;max-width:70%;border-radius:0;}` +
      `.rcpt-shop-logo-stacked{width:auto;height:22mm;max-width:70%;border-radius:0;}` +
      `.rcpt-shop-logo-badge{width:46px;height:46px;border-radius:50%;}` +
      `.rcpt-shop-logo-text{display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:16pt;letter-spacing:0.5px;line-height:1;text-align:center;}` +
      `.rcpt-shop-line{font-size:var(--rcpt-meta);line-height:1.35;margin:1px 0;color:#000;word-break:break-word;font-weight:500;}` +
      `.rcpt-meta{border-bottom:var(--rcpt-line);padding-bottom:4px;margin-bottom:5px;font-size:var(--rcpt-meta);line-height:1.35;text-align:right;font-weight:500;}` +
      `.rcpt-meta span{display:block;}` +
      `table{width:100%;border-collapse:collapse;margin:0 0 6px;font-size:var(--rcpt-body);table-layout:fixed;}` +
      `th,td{padding:3px 2.5px;vertical-align:top;word-wrap:break-word;overflow-wrap:break-word;color:#000;}` +
      `th{border-bottom:1.5px solid #000;font-weight:700;font-size:var(--rcpt-th);text-transform:uppercase;letter-spacing:normal;}` +
      `th.left,td.left{text-align:left;}` +
      `th.right,td.right{text-align:right;white-space:nowrap;}` +
      `tbody tr{border-top:1px solid #000;}` +
      `tbody tr:first-child{border-top:none;}` +
      /* Detail item tables: no line between flower rows; line only under header and at end of items. */
      `.rcpt-items-compact tbody tr{border-top:none;}` +
      `.rcpt-items-compact tbody tr:last-child td{border-bottom:1px solid #000;}` +
      /* Summary tables: control lines only via explicit sum-* classes (avoid global tbody tr border). */
      `.summary-table tr{border-top:none !important;border-bottom:none !important;}` +
      `.summary-table td{border-top:none;border-bottom:none;}` +
      `table:not(.summary-table) th.sno,table:not(.summary-table) td.sno{width:26px;}` +
      `.divider{border-top:var(--rcpt-line);margin:6px 0;}` +
      `.rcpt-footer{text-align:center;margin-top:8px;font-size:var(--rcpt-footer);line-height:1.35;border-top:var(--rcpt-line);padding-top:5px;font-weight:500;color:#000;}` +
      `.rcpt-quote{font-size:var(--rcpt-min);line-height:1.35;margin-top:2px;word-break:break-word;font-weight:500;color:#000;}` +
      `.print-info{margin-bottom:6px;font-size:var(--rcpt-meta);line-height:1.35;color:#000;}` +
      `.print-info span{display:block;}` +
      `.print-info strong{font-size:var(--rcpt-party);font-weight:700;}` +
      `.print-header{text-align:center;border-bottom:var(--rcpt-line);padding-bottom:5px;margin-bottom:5px;}` +
      `.print-header h2{font-size:var(--rcpt-title);margin:0 0 2px;font-weight:700;letter-spacing:normal;color:#000;}` +
      `.print-header p{font-size:var(--rcpt-meta);margin:1px 0;color:#000;font-weight:500;}` +
      `.summary-table{width:100%;border-collapse:collapse;font-size:var(--rcpt-summary);margin:0 0 4px;}` +
      `.summary-table td{padding:3px 4px;border:none;color:#000;}` +
      `.summary-table td.lbl{width:40%;text-align:left;font-weight:500;}` +
      `.summary-table td.wgt{width:20%;text-align:center;font-weight:500;white-space:nowrap;}` +
      `.summary-table td.amt{width:40%;text-align:right;font-weight:500;white-space:nowrap;}` +
      `.summary-table tr.final td{font-size:var(--rcpt-final);font-weight:700;border-top:1px solid #000;padding-top:4px;}` +
      `.summary-table tr.sum-sep-top td{border-top:1px solid #000;}` +
      `.summary-table tr.sum-sep-bottom td{border-bottom:1px solid #000;}` +
      `.summary-table tr.sum-close td{border-bottom:1px solid #000;}` +
      `.summary-table td.desc{width:46%;text-align:left;font-size:var(--rcpt-min);color:#000;font-weight:500;}` +
      /* Dense ledger tables (4+ numeric cols): fit routine may shrink/fallback. */
      `.rcpt-dense-table{table-layout:fixed;width:100%;}` +
      `.rcpt-dense-table th,.rcpt-dense-table td{padding:3px 4px;overflow-wrap:break-word;word-break:normal;}` +
      `.rcpt-dense-table th{vertical-align:bottom;}` +
      `.rcpt-dense-table td.rcpt-date,.rcpt-dense-table th.rcpt-date{white-space:nowrap;word-break:keep-all;overflow-wrap:normal;}` +
      `.rcpt-dense-table td.rcpt-amt,.rcpt-dense-table th.rcpt-amt{text-align:right;white-space:nowrap;word-break:keep-all;overflow-wrap:normal;font-variant-numeric:tabular-nums;}` +
      /* Stacked fallback for dense ledger tables that cannot fit at min size. */
      `.rcpt-stacked-ledger{margin:0 0 4px;}` +
      `.rcpt-stacked-row{padding:4px 0;border-bottom:1px solid #000;}` +
      `.rcpt-stacked-row:last-child{border-bottom:1px solid #000;}` +
      `.rcpt-stacked-line{display:flex;justify-content:space-between;gap:8px;padding:1px 0;font-size:var(--rcpt-body);line-height:1.35;}` +
      `.rcpt-stacked-lbl{flex:1 1 auto;min-width:0;text-align:left;font-weight:500;white-space:normal;overflow-wrap:break-word;}` +
      `.rcpt-stacked-val{flex:0 0 auto;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:500;}` +
      `.rcpt-stacked-date .rcpt-stacked-val,.rcpt-stacked-balance .rcpt-stacked-val{font-weight:700;}` +
      `.rcpt-stacked-date .rcpt-stacked-lbl,.rcpt-stacked-balance .rcpt-stacked-lbl{font-weight:700;}` +
      `.rcpt-stacked-total{border-top:1px solid #000;}` +
      `.total-row td{border-top:1px solid #000;padding-top:3px;}` +
      `.summary-line{margin:8px 0 4px;text-align:right;font-weight:700;font-size:var(--rcpt-total);border-top:1px solid #000;padding-top:6px;color:#000;}` +
      `.bl-title{font-size:var(--rcpt-th);font-weight:700;text-align:center;text-transform:uppercase;letter-spacing:normal;margin:6px 0 3px;border-top:1px solid #000;padding-top:5px;color:#000;}` +
      `.section-title{font-size:var(--rcpt-summary);font-weight:700;text-align:center;text-transform:uppercase;letter-spacing:normal;margin:6px 0 3px;border-top:1px solid #000;padding-top:5px;color:#000;}` +
      `.summary{margin:0 0 4px;}` +
      `.summary p{display:flex;justify-content:flex-end;gap:8px;margin:2px 0;font-size:var(--rcpt-summary);line-height:1.35;font-weight:500;color:#000;}` +
      `.summary p strong{min-width:40px;text-align:right;white-space:nowrap;}` +
      `.summary .final{font-size:var(--rcpt-final);font-weight:700;border-top:1px solid #000;padding-top:4px;margin-top:4px;gap:10px;}` +
      `.summary .final strong{min-width:45px;}` +
      `.bl-head{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;margin-bottom:6px;}` +
      `.bl-block{display:block;}` +
      `.rcpt-total{font-size:var(--rcpt-total);font-weight:700;text-align:right;border-top:1px solid #000;padding-top:3px;margin-top:3px;color:#000;}` +
      `@media print{html,body{width:fit-content;margin:0;padding:0;}}` +
      `</style>`
    );
  }

  private fontFaceHtml(): string {
    // Self-hosted OFL fonts (public/fonts). Relative URLs resolve via <base href>.
    return (
      `<style>` +
      `@font-face{font-family:'Noto Sans';font-style:normal;font-weight:500;font-display:swap;src:url('fonts/NotoSans-latin-500.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}` +
      `@font-face{font-family:'Noto Sans';font-style:normal;font-weight:700;font-display:swap;src:url('fonts/NotoSans-latin-700.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}` +
      `@font-face{font-family:'Noto Sans Tamil';font-style:normal;font-weight:500;font-display:swap;src:url('fonts/NotoSansTamil-tamil-500.woff2') format('woff2');unicode-range:U+0964-0965,U+0B82-0BFA,U+200C-200D,U+20B9,U+25CC;}` +
      `@font-face{font-family:'Noto Sans Tamil';font-style:normal;font-weight:700;font-display:swap;src:url('fonts/NotoSansTamil-tamil-700.woff2') format('woff2');unicode-range:U+0964-0965,U+0B82-0BFA,U+200C-200D,U+20B9,U+25CC;}` +
      `</style>`
    );
  }

  private async waitForPrintFonts(doc: Document): Promise<void> {
    try {
      const fonts: any = (doc as any).fonts;
      if (!fonts) return;
      const loads = [
        fonts.load('500 10pt "Noto Sans"'),
        fonts.load('700 10pt "Noto Sans"'),
        fonts.load('500 10pt "Noto Sans Tamil"'),
        fonts.load('700 10pt "Noto Sans Tamil"'),
      ];
      await Promise.allSettled(loads);
      await fonts.ready;
    } catch {
      // continue with fallback fonts
    }
  }

  /** Build the full receipt document (without the auto-print script). */
  async buildDocument(title: string, contentHtml: string): Promise<{ doc: string; billNo: string }> {
    const [profile, header] = await Promise.all([
      this.shopProfile(),
      firstValueFrom(this.printHeader.load()),
    ]);
    // The header load also refreshes the group's saved paper size.
    const spec = this.spec();
    const billNo = this.billNo();
    const { date, time } = this.billDateTime();
    // Allow the religion-logo path fallback to resolve inside the print window
    // and the hidden html2canvas frame. Data URIs are used when available.
    const baseHref = ReceiptService.escape(document.baseURI);
    const doc =
      `<!DOCTYPE html><html><head><meta charset="UTF-8">` +
      `<base href="${baseHref}">` +
      `<title>${ReceiptService.escape(title)}</title>` +
      this.styleHtml(spec) +
      `</head><body>` +
      this.headerHtml(header, profile, billNo, date, time) +
      contentHtml +
      this.footerHtml() +
      this.denseTableFitScript() +
      `</body></html>`;
    return { doc, billNo };
  }

  /**
   * Shared dense-table fit routine (Dec19 prompt2). Runs in print window (PDF)
   * and is also invoked on the iframe document for Image/Bluetooth capture.
   * Rules: measure real widths (canvas), shrink 10pt/9.5pt -> floor 8pt/7.5pt,
   * else fallback to stacked layout. Self-check warns/falls back.
   */
  private denseTableFitScript(): string {
    return `<script>(function(){
function pxPerPt(){var d=document.createElement('div');d.style.cssText='position:absolute;left:-9999px;height:1pt';document.body.appendChild(d);var p=d.getBoundingClientRect().height||1.333;d.remove();return p;}
function measureText(text,font){var c=measureText._c||(measureText._c=document.createElement('canvas'));var ctx=c.getContext('2d');ctx.font=font;return ctx.measureText(text||'').width;}
function fontSpec(style){var cs=style||{};return (cs.fontWeight||'500')+' '+(cs.fontSize||'10pt')+' '+(cs.fontFamily||'"Noto Sans","Noto Sans Tamil",sans-serif');}
function cellText(el){return (el.innerText||el.textContent||'').replace(/\s+/g,' ').trim();}
function firstLineWidth(el,style){var t=cellText(el);if(!t) return 0;var font=fontSpec(style);var words=t.split(' ');var max=0;for(var i=0;i<words.length;i++){max=Math.max(max,measureText(words[i],font));}return Math.max(max,measureText(t,font)); /* fallback */}
function maxWordWidth(el,style){var t=cellText(el);if(!t) return 0;var font=fontSpec(style);var parts=t.split(/\s+/);var max=0;for(var i=0;i<parts.length;i++){max=Math.max(max,measureText(parts[i],font));}return max;}
function fullWidth(el,style){return measureText(cellText(el),fontSpec(style));}
function tableFits(table,bodyPt,headPt){var ppp=pxPerPt();var bodyPx=bodyPt*ppp;var headPx=headPt*ppp;var avail=table.parentElement.getBoundingClientRect().width||table.getBoundingClientRect().width;var ths=Array.from(table.querySelectorAll('thead th'));var rows=Array.from(table.querySelectorAll('tbody tr'));
var cols=ths.map(function(th,i){var hStyle=window.getComputedStyle(th);var hFont=(hStyle.fontWeight||'700')+' '+headPt+'pt '+(hStyle.fontFamily||'"Noto Sans","Noto Sans Tamil",sans-serif');var headerMin=maxWordWidth(th,{fontWeight:'700',fontSize:headPt+'pt',fontFamily:hStyle.fontFamily});
var maxVal=0; for(var r=0;r<rows.length;r++){var cell=rows[r].children[i]; if(!cell) continue; var cs=window.getComputedStyle(cell); var font=(cs.fontWeight||'500')+' '+bodyPt+'pt '+(cs.fontFamily||'"Noto Sans","Noto Sans Tamil",sans-serif'); maxVal=Math.max(maxVal, measureText(cellText(cell),font));}
// include total row in tfoot or last marked row
var tfoot=table.querySelectorAll('tfoot td, tfoot th'); if(tfoot && tfoot[i]){ var csf=window.getComputedStyle(tfoot[i]); maxVal=Math.max(maxVal, measureText(cellText(tfoot[i]), (csf.fontWeight||'700')+' '+bodyPt+'pt '+(csf.fontFamily||'"Noto Sans","Noto Sans Tamil",sans-serif'))); }
var isDate=th.classList.contains('rcpt-date');
var pad=8; // 4px each side
var need=Math.max(headerMin+pad, maxVal+pad, isDate?maxVal+pad:0);
return {need:need, headerMin:headerMin, maxVal:maxVal, isDate:isDate, th:th};});
var total=0; for(var i=0;i<cols.length;i++) total+=cols[i].need;
return {fits: total <= (avail+2), total:total, avail:avail, cols:cols};}
function applyWidths(table,cols){var ths=Array.from(table.querySelectorAll('thead th')); var total=0; for(var i=0;i<cols.length;i++) total+=cols[i].need; for(var i=0;i<ths.length;i++){ var pct=(cols[i].need/total)*100; ths[i].style.width=pct.toFixed(2)+'%'; ths[i].style.maxWidth=pct.toFixed(2)+'%'; }
 table.style.tableLayout='fixed'; table.style.width='100%';}
function setFont(table,bodyPt,headPt){table.style.fontSize=bodyPt+'pt'; Array.from(table.querySelectorAll('thead th')).forEach(function(th){th.style.fontSize=headPt+'pt';}); Array.from(table.querySelectorAll('tbody td, tfoot td')).forEach(function(td){td.style.fontSize=bodyPt+'pt';});}
function buildStacked(table){var ths=Array.from(table.querySelectorAll('thead th')).map(function(th){return cellText(th).replace(/s*(₹)s*/g,' (₹)').trim();});
var rows=Array.from(table.querySelectorAll('tbody tr'));
var wrap=document.createElement('div'); wrap.className='rcpt-stacked-ledger';
rows.forEach(function(row,idx){var block=document.createElement('div'); block.className='rcpt-stacked-row';
  var cells=Array.from(row.children);
  for(var i=0;i<cells.length;i++){ var line=document.createElement('div'); line.className='rcpt-stacked-line'+(i===0?' rcpt-stacked-date':'')+(i===cells.length-1?' rcpt-stacked-balance':'');
    var lbl=document.createElement('span'); lbl.className='rcpt-stacked-lbl'; lbl.textContent=ths[i]||'';
    var val=document.createElement('span'); val.className='rcpt-stacked-val'; val.textContent=cellText(cells[i]);
    line.appendChild(lbl); line.appendChild(val); block.appendChild(line);
  }
  wrap.appendChild(block);
});
var tfoot=table.querySelector('tfoot tr'); if(tfoot){ var block=document.createElement('div'); block.className='rcpt-stacked-row rcpt-stacked-total'; var cells=Array.from(tfoot.children); for(var i=0;i<cells.length;i++){ var line=document.createElement('div'); line.className='rcpt-stacked-line'+(i===cells.length-1?' rcpt-stacked-balance':''); var lbl=document.createElement('span'); lbl.className='rcpt-stacked-lbl'; lbl.textContent=ths[i]||''; var val=document.createElement('span'); val.className='rcpt-stacked-val'; val.textContent=cellText(cells[i]); line.appendChild(lbl); line.appendChild(val); block.appendChild(line);} wrap.appendChild(block);} 
return wrap;}
function checkOverflow(table){var ok=true; Array.from(table.querySelectorAll('th,td')).forEach(function(cell){ if(cell.scrollWidth > cell.clientWidth + 2) ok=false; }); return ok;}
function fitOne(table){if(table.dataset.rcptFitDone) return table.dataset.rcptFitDone; var bodyPt=10, headPt=9.5; var chosen='table'; var res=null;
  for(var step=0; step<=4; step++){ bodyPt=10-step*0.5; headPt=+(9.5-step*0.5).toFixed(1); if(bodyPt<8) {bodyPt=8; headPt=7.5;} setFont(table,bodyPt,headPt); res=tableFits(table,bodyPt,headPt); if(res.fits){ applyWidths(table,res.cols); break; } if(bodyPt===8) break; }
  if(!res || !res.fits){ // fallback stacked
    var stacked=buildStacked(table); table.style.display='none'; table.parentNode.insertBefore(stacked, table.nextSibling); chosen='stacked';
  } else {
    // self-check
    var ok=checkOverflow(table);
    if(!ok){ var stacked=buildStacked(table); table.style.display='none'; table.parentNode.insertBefore(stacked, table.nextSibling); chosen='stacked(fallback-overflow)'; }
  }
  table.dataset.rcptFitDone=chosen; console.log('[rcpt-fit] table='+ (table.getAttribute('data-rcpt-fit')||'dense') +' width='+Math.round((res&&res.avail)||0)+'px chosen='+chosen+' bodyPt='+bodyPt+' headPt='+headPt);
  return chosen;
}
function run(){ try{ var tables=Array.from(document.querySelectorAll('table.rcpt-dense-table[data-rcpt-fit]')); tables.forEach(fitOne); } catch(e){ console.warn('[rcpt-fit] error', e); } }
window.__rcptFitDenseTables=run;
if(document.fonts && document.fonts.ready){ document.fonts.ready.then(function(){ setTimeout(run,30); }); } else { setTimeout(run,60); }
})();</script>`;
  }

  /**
   * Output a receipt in the requested format using the selected paper width
   * and the shared global header/footer. Content HTML is the screen-specific
   * main content only (no header/footer/style).
   */
  async output(
    contentHtml: string,
    opts: { title: string; fileBase: string; format: ReceiptFormat },
  ): Promise<ReceiptOutput> {
    try {
      // Load the group's header first: it carries the saved paper size.
      await firstValueFrom(this.printHeader.load());
      const spec = this.spec();
      const { doc, billNo } = await this.buildDocument(opts.title, contentHtml);
      if (opts.format === 'pdf') {
        const opened = printHtml(doc, spec.winWidth);
        return opened
          ? { status: 'ok', message: '' }
          : { status: 'blocked', message: this.i18n.translate('sales.error.print.blocked') };
      }
      if (opts.format === 'bluetooth') {
        return this.outputBluetooth(doc, spec, opts.title);
      }
      return this.openImage(doc, spec, opts.title, `${opts.fileBase}-${billNo}.png`);
    } catch {
      return { status: 'error', message: this.i18n.translate('receipt.image.failed') };
    }
  }

  private async outputBluetooth(
    docHtml: string,
    spec: ReceiptPaperSpec,
    title: string,
  ): Promise<ReceiptOutput> {
    try {
      const widthDots = this.btPrint.effectiveWidthDots();
      const canvas = await this.renderCanvas(docHtml, spec, 2, widthDots);
      const { sendCanvasAsBluetoothJob } = await import('./bluetooth-print.runtime');
      return await sendCanvasAsBluetoothJob({
        canvas,
        widthDots,
        title,
        labels: {
          preparing: this.i18n.translate('print.bluetooth.preparing'),
          sending: this.i18n.translate('print.bluetooth.sending'),
          failed: this.i18n.translate('print.bluetooth.error.prepare'),
          appMissing: this.i18n.translate('print.bluetooth.error.app'),
          openApp: this.i18n.translate('print.bluetooth.help.open.app'),
          openStore: this.i18n.translate('print.bluetooth.help.open.store'),
        },
        playStoreUrl: this.btPrint.getPlayStoreUrl(),
      });
    } catch {
      return { status: 'error', message: this.i18n.translate('print.bluetooth.error.prepare') };
    }
  }

  async renderCanvas(
    docHtml: string,
    spec: ReceiptPaperSpec,
    scale = 2,
    targetWidthDots?: number,
  ): Promise<HTMLCanvasElement> {
    const { default: html2canvas } = await import('html2canvas');
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText =
      `position:fixed;left:-10000px;top:0;width:${spec.bodyWidth};` +
      `border:0;margin:0;padding:0;visibility:hidden;`;
    document.body.appendChild(frame);
    try {
      const frameDoc = frame.contentDocument;
      if (!frameDoc) {
        throw new Error('print frame unavailable');
      }
      frameDoc.open();
      frameDoc.write(docHtml);
      frameDoc.close();
      // Wait for self-hosted print fonts (Noto Sans / Noto Sans Tamil) before capture.
      await this.waitForPrintFonts(frameDoc);
      // The custom header may contain SVG logos. Wait for them (and Tamil text)
      // to paint before html2canvas snapshots the document.
      await this.waitForImages(frameDoc);
      // html2canvas 1.4.1 does not support CSS object-fit and can misread the
      // intrinsic size of SVG <img> elements (especially data: SVGs without a
      // rasterized size), which shows logos partially/clipped in PNG output.
      // Rasterize SVG logos to PNG data URLs at their laid-out size first;
      // browser-print PDF keeps using the original SVG document.
      await this.rasterizeSvgImages(frameDoc);
      // Run dense-table fit routine (shared) before capture.
      try {
        const win = frame.contentWindow as any;
        if (win && typeof win.__rcptFitDenseTables === 'function') {
          win.__rcptFitDenseTables();
        }
      } catch { /* ignore */ }
      await new Promise((resolve) => setTimeout(resolve, 120));
      const target = frameDoc.body;
      frame.style.height = `${target.scrollHeight}px`;
      let effectiveScale = scale;
      if (targetWidthDots && targetWidthDots > 0) {
        const cssWidth = target.getBoundingClientRect().width || frame.getBoundingClientRect().width || 1;
        effectiveScale = targetWidthDots / cssWidth;
      }
      return await html2canvas(target, {
        backgroundColor: '#ffffff',
        scale: effectiveScale,
        logging: false,
      });
    } finally {
      frame.remove();
    }
  }

  /** Resolve when every header logo has loaded, failed, or timed out. */
  private async waitForImages(doc: Document): Promise<void> {
    const images = Array.from(doc.images);
    if (images.length === 0) {
      return;
    }
    await Promise.all(
      images.map(
        (image) =>
          new Promise<void>((resolve) => {
            if (image.complete) {
              resolve();
              return;
            }
            let settled = false;
            const finish = (): void => {
              if (!settled) {
                settled = true;
                resolve();
              }
            };
            image.addEventListener('load', finish, { once: true });
            image.addEventListener('error', finish, { once: true });
            window.setTimeout(finish, 2000);
          }),
      ),
    );
  }

  /**
   * Replace SVG <img> sources with PNG data URLs so html2canvas captures them
   * reliably. This runs only in the hidden image-export frame (never in the
   * browser-print/PDF document).
   */
  private async rasterizeSvgImages(doc: Document): Promise<void> {
    const images = Array.from(doc.images).filter((img) => {
      const src = img.getAttribute('src') || '';
      const lower = src.toLowerCase();
      return lower.startsWith('data:image/svg+xml') || lower.endsWith('.svg') || lower.includes('.svg?');
    });
    await Promise.all(images.map((img) => this.rasterizeSvgImage(img)));
  }

  private async rasterizeSvgImage(img: HTMLImageElement): Promise<void> {
    try {
      const rect = img.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width || img.naturalWidth || img.width || 64));
      const height = Math.max(1, Math.round(rect.height || img.naturalHeight || img.height || 64));
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      const png = canvas.toDataURL('image/png');
      if (!png || png === 'data:,' || png === 'data:image/png;base64,') {
        return;
      }
      if (img.src === png) {
        return;
      }
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = (): void => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };
        img.addEventListener('load', finish, { once: true });
        img.addEventListener('error', finish, { once: true });
        window.setTimeout(finish, 2000);
        img.src = png;
        // Data URLs can resolve synchronously in some browsers.
        if (img.complete && img.naturalWidth > 0) {
          finish();
        }
      });
    } catch {
      // Keep original SVG source; browser print still uses the untouched document.
    }
  }

  /** Render the receipt to PNG and open a popup showing it, ready to print or save. */
  private async openImage(
    docHtml: string,
    spec: ReceiptPaperSpec,
    title: string,
    filename: string,
  ): Promise<ReceiptOutput> {
    let canvas: HTMLCanvasElement;
    try {
      canvas = await this.renderCanvas(docHtml, spec);
    } catch {
      return { status: 'error', message: this.i18n.translate('receipt.image.failed') };
    }
    let url: string;
    try {
      url = canvas.toDataURL('image/png');
    } catch {
      return { status: 'error', message: this.i18n.translate('receipt.image.failed') };
    }
    const cssWidth = Math.round(canvas.width / 2);
    const cssHeight = Math.round(canvas.height / 2) + 64;
    const win = window.open(
      '',
      '_blank',
      `width=${Math.max(cssWidth, 320)},height=${Math.min(Math.max(cssHeight, 420), 900)}`,
    );
    if (!win) {
      return { status: 'blocked', message: this.i18n.translate('sales.error.print.blocked') };
    }
    const t = this.i18n.translate.bind(this.i18n);
    const view =
      `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${ReceiptService.escape(title)}</title>` +
      `<style>` +
      `html,body{margin:0;padding:0;background:#fff;}` +
      `.rcpt-bar{position:sticky;top:0;z-index:2;display:flex;gap:10px;padding:8px 14px;` +
      `background:#eef2f6;border-bottom:1px solid #cdd5dd;align-items:center;}` +
      `.rcpt-bar button,.rcpt-bar a{border:1px solid #9aa5b1;background:#fff;border-radius:4px;` +
      `padding:6px 14px;font-size:13px;cursor:pointer;text-decoration:none;color:#111;}` +
      `#rcpt-img{display:block;margin:12px auto 24px;width:${cssWidth}px;max-width:100%;height:auto;}` +
      `@media print{.rcpt-bar{display:none!important;}#rcpt-img{margin:0;}}` +
      `</style></head><body>` +
      `<div class="rcpt-bar">` +
      `<button type="button" onclick="window.print()">${ReceiptService.escape(t('btn.print'))}</button>` +
      `<a id="rcpt-save" href="${url}" download="${ReceiptService.escape(filename)}">` +
      `${ReceiptService.escape(t('print.image.save'))}</a>` +
      `</div>` +
      `<img id="rcpt-img" alt="" src="${url}">` +
      `<script>window.onload=function(){window.print();};<\/script>` +
      `</body></html>`;
    win.document.write(view);
    win.document.close();
    return { status: 'ok', message: '' };
  }

  private static escape(value: string | null | undefined): string {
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
