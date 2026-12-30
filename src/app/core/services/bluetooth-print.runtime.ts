export interface BtSendOptions {
  canvas: HTMLCanvasElement;
  widthDots: number;
  title: string;
  labels: {
    preparing: string;
    sending: string;
    failed: string;
    appMissing: string;
    openApp: string;
    openStore: string;
  };
  playStoreUrl: string;
}

export interface BtResult {
  status: 'ok' | 'blocked' | 'error';
  message: string;
}

interface BtJobEntry {
  type: number;
  img?: string;
  align?: number;
  content?: string;
  bold?: number;
  format?: number;
}

const MAX_STRIP_HEIGHT = 800;
const CUT_WINDOW = 120;
const MAX_PNG_BYTES = 400 * 1024;
const FEED_LINES = 4;
const THRESHOLD = 160;

export async function sendCanvasAsBluetoothJob(opts: BtSendOptions): Promise<BtResult> {
  const status = showStatus(opts.labels.sending);
  try {
    const mono = toMonochrome(opts.canvas, opts.widthDots);
    const slices = sliceCanvas(mono);
    const blobs: { name: string; blob: Blob }[] = [];
    for (let i = 0; i < slices.length; i++) {
      const blob = await canvasToPngBlob(slices[i]);
      blobs.push({ name: `img${i}`, blob });
    }

    const entries: BtJobEntry[] = blobs.map((b) => ({ type: 1, img: b.name, align: 0 }));
    for (let i = 0; i < FEED_LINES; i++) {
      entries.push({ type: 0, content: ' ', align: 0, bold: 0, format: 0 });
    }

    const fd = new FormData();
    fd.append('job', JSON.stringify({ entries }));
    for (const b of blobs) {
      fd.append(b.name, b.blob, b.name + '.png');
    }

    const res = await fetch('/api/bt-print/jobs', {
      method: 'POST',
      body: fd,
      credentials: 'same-origin',
    });
    if (!res.ok) {
      throw new Error('job create failed');
    }
    const data = await res.json() as { launchUrl?: string };
    if (!data.launchUrl) {
      throw new Error('missing launchUrl');
    }

    launchBluetoothApp(data.launchUrl, opts);
    return { status: 'ok', message: '' };
  } catch (e) {
    console.error('Bluetooth print failed', e);
    return { status: 'error', message: opts.labels.failed };
  } finally {
    status.remove();
  }
}

export async function runBluetoothTestPrint(args: { widthDots: number; logoDataUrl?: string | null }): Promise<void> {
  // Build a simple test job as text + a small rendered image for Tamil/image line.
  // Used by Print Customization test button.
  const width = args.widthDots || 576;
  const entries: BtJobEntry[] = [];
  const push = (content: string, align = 0, bold = 0, format = 0) => {
    entries.push({ type: 0, content, align, bold, format });
  };
  push('Bloom Buddy Bluetooth Test', 1, 1, 1);
  push('--------------------------------', 1, 0, 0);
  push('Ruler (10..60 chars):', 0, 0, 0);
  for (const n of [10, 20, 32, 42, 48, 60]) {
    push('1234567890'.repeat(6).slice(0, n), 0, 0, 0);
  }
  push(' ', 0, 0, 0);
  push('Left align', 0, 0, 0);
  push('Center align', 1, 0, 0);
  push('Right align', 2, 0, 0);
  push(' ', 0, 0, 0);
  for (let fmt = 0; fmt <= 4; fmt++) {
    push(`Format ${fmt} sample`, 0, 0, fmt);
  }
  push(' ', 0, 0, 0);
  push('English: Bloom Buddy test print 123', 0, 0, 0);
  push('Tamil: மலர் விற்பனை ரசீது சோதனை', 0, 0, 0);
  push('Mixed: Mullai - முல்லைப் பூ', 0, 0, 0);
  push('Rupee sign: ₹ 1250.50', 0, 0, 0);
  push(' ', 0, 0, 0);
  push('Tamil/image lines below:', 0, 1, 0);

  // Render Tamil lines as an image to verify image printing + Tamil rendering.
  const imgBlob = await renderTextImage([
    'தமிழ்: மலர் விற்பனை ரசீது சோதனை',
    'கலப்பு: Mullai - முல்லைப் பூ',
    'ரூபாய்: ₹ 1250.50',
  ], width);

  const finalEntries: BtJobEntry[] = [...entries, { type: 1, img: 'img0', align: 0 }];

  // Shop logo as image
  let imgIndex = 1;
  try {
    const logoBlob = args.logoDataUrl
      ? await dataUrlToPngBlob(args.logoDataUrl, Math.min(width, 384))
      : await renderTextImage(['[LOGO]', 'Bloom Buddy'], Math.min(width, 384));
    finalEntries.push({ type: 0, content: 'Shop logo (image):', align: 0, bold: 0, format: 0 });
    finalEntries.push({ type: 1, img: `img${imgIndex}`, align: 0 });
    (finalEntries as any)._logoBlob = logoBlob;
    (finalEntries as any)._logoIndex = imgIndex;
    imgIndex++;
  } catch { /* ignore logo */ }

  for (let i = 0; i < FEED_LINES; i++) {
    finalEntries.push({ type: 0, content: ' ', align: 0, bold: 0, format: 0 });
  }
  const logoBlob = (finalEntries as any)._logoBlob as Blob | undefined;
  const logoIndex = (finalEntries as any)._logoIndex as number | undefined;
  delete (finalEntries as any)._logoBlob;
  delete (finalEntries as any)._logoIndex;

  const fd = new FormData();
  fd.append('job', JSON.stringify({ entries: finalEntries }));
  fd.append('img0', imgBlob, 'img0.png');
  if (logoBlob && logoIndex != null) {
    fd.append(`img${logoIndex}`, logoBlob, `img${logoIndex}.png`);
  }

  const res = await fetch('/api/bt-print/jobs', { method: 'POST', body: fd, credentials: 'same-origin' });
  if (!res.ok) throw new Error('test job create failed');
  const data = await res.json() as { launchUrl?: string };
  if (!data.launchUrl) throw new Error('missing launchUrl');
  launchBluetoothApp(data.launchUrl, {
    canvas: document.createElement('canvas'),
    widthDots: width,
    title: 'Bluetooth Test',
    labels: {
      preparing: 'Preparing...', sending: 'Sending to printer...', failed: 'Could not prepare the print.',
      appMissing: 'Could not open Bluetooth Print.', openApp: 'Open Bluetooth Print', openStore: 'Open in Google Play',
    },
    playStoreUrl: 'https://play.google.com/store/apps/details?id=mate.bluetoothprint',
  });
}

function toMonochrome(src: HTMLCanvasElement, targetWidthDots: number): HTMLCanvasElement {
  // Scale to exact target width dots while preserving aspect ratio.
  const scale = targetWidthDots / src.width;
  const w = targetWidthDots;
  const h = Math.max(1, Math.round(src.height * scale));
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('no canvas context');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(src, 0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    const v = lum >= THRESHOLD ? 255 : 0;
    d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

function isRowWhite(ctx: CanvasRenderingContext2D, y: number, width: number): boolean {
  const row = ctx.getImageData(0, y, width, 1).data;
  for (let i = 0; i < row.length; i += 4) {
    if (row[i] < 250) return false; // not white
  }
  return true;
}

function sliceCanvas(src: HTMLCanvasElement): HTMLCanvasElement[] {
  const slices: HTMLCanvasElement[] = [];
  const w = src.width;
  const h = src.height;
  const ctx = src.getContext('2d');
  if (!ctx) throw new Error('no canvas context');

  let y = 0;
  while (y < h) {
    const remaining = h - y;
    if (remaining <= MAX_STRIP_HEIGHT) {
      slices.push(copySlice(src, y, remaining));
      break;
    }

    // Try to find a white cut row in the last CUT_WINDOW px of this strip.
    let cut = y + MAX_STRIP_HEIGHT;
    let found = false;
    const searchStart = y + MAX_STRIP_HEIGHT - CUT_WINDOW;
    for (let row = y + MAX_STRIP_HEIGHT - 1; row >= searchStart && row > y; row--) {
      if (isRowWhite(ctx, row, w)) {
        cut = row + 1;
        found = true;
        break;
      }
    }
    if (!found) {
      cut = y + MAX_STRIP_HEIGHT; // hard cut
    }
    const sliceH = Math.max(1, cut - y);
    slices.push(copySlice(src, y, sliceH));
    y = cut;
  }

  // Ensure no slice is absurdly small/empty; merge if last is tiny
  return slices.filter(s => s.height > 0);
}

function copySlice(src: HTMLCanvasElement, y: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('no canvas context');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, 0, y, src.width, h, 0, 0, src.width, h);
  return c;
}

async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  let current = canvas;
  let height = canvas.height;
  for (let attempt = 0; attempt < 6; attempt++) {
    const blob = await new Promise<Blob>((resolve, reject) => {
      current.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
    });
    if (blob.size <= MAX_PNG_BYTES || height <= 200) {
      return blob;
    }
    // Reduce strip height (re-slice by cropping bottom) - caller should ideally reslice,
    // but as a guard we downscale the image.
    height = Math.max(200, Math.floor(height * 0.75));
    const smaller = document.createElement('canvas');
    smaller.width = current.width;
    smaller.height = height;
    const ctx = smaller.getContext('2d');
    if (!ctx) return blob;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, smaller.width, smaller.height);
    ctx.drawImage(current, 0, 0, current.width, height, 0, 0, smaller.width, height);
    current = smaller;
  }
  return await new Promise<Blob>((resolve, reject) => {
    current.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
  });
}

async function dataUrlToPngBlob(dataUrl: string, maxWidth: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) { reject(new Error('no ctx')); return; }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const blob = await canvasToPngBlob(c);
        resolve(blob);
      } catch (e) { reject(e); }
    };
    img.onerror = () => reject(new Error('logo load failed'));
    img.src = dataUrl;
  });
}

async function renderTextImage(lines: string[], widthDots: number): Promise<Blob> {
  const pad = 16;
  const lineHeight = 34;
  const height = pad * 2 + lines.length * lineHeight + 10;
  const c = document.createElement('canvas');
  c.width = widthDots;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('no canvas context');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#000000';
  ctx.font = '28px "Nirmala UI", "Latha", "Noto Sans Tamil", Arial, sans-serif';
  ctx.textBaseline = 'top';
  let y = pad;
  for (const line of lines) {
    ctx.fillText(line, pad, y);
    y += lineHeight;
  }
  // monochrome
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    const v = lum >= THRESHOLD ? 255 : 0;
    d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return await canvasToPngBlob(c);
}

function launchBluetoothApp(launchUrl: string, opts: BtSendOptions): void {
  // Must be triggered as close to the user tap as possible; we already did async work,
  // so also provide a fallback dialog.
  let attempted = false;
  try {
    const a = document.createElement('a');
    a.href = launchUrl;
    a.style.display = 'none';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    attempted = true;
  } catch { /* ignore */ }

  try {
    // Fallback navigation attempt.
    window.location.href = launchUrl;
    attempted = true;
  } catch { /* ignore */ }

  // If the page is still visible after ~3 seconds, show fallback dialog.
  window.setTimeout(() => {
    if (document.visibilityState === 'visible') {
      showFallbackDialog(launchUrl, opts);
    }
  }, 3000);

  if (!attempted) {
    showFallbackDialog(launchUrl, opts);
  }
}

function showStatus(text: string): { remove: () => void } {
  const el = document.createElement('div');
  el.setAttribute('data-bt-print-status', '1');
  el.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;background:#1f4b2c;color:#fff;padding:10px 14px;border-radius:8px;font:600 13px/1.3 Arial,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.2);max-width:280px;';
  el.textContent = text;
  document.body.appendChild(el);
  return { remove: () => { try { el.remove(); } catch { /* */ } } };
}

function showFallbackDialog(launchUrl: string, opts: BtSendOptions): void {
  // Avoid duplicate dialogs
  if (document.querySelector('[data-bt-print-fallback="1"]')) return;
  const wrap = document.createElement('div');
  wrap.setAttribute('data-bt-print-fallback', '1');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;padding:16px;';
  wrap.innerHTML = `
    <div style="background:#fff;max-width:420px;width:100%;border-radius:12px;padding:18px;font:14px/1.5 Arial,sans-serif;color:#1a1a1a;box-shadow:0 10px 30px rgba(0,0,0,.25)">
      <div style="font-weight:700;font-size:16px;margin-bottom:8px">Bluetooth Print</div>
      <div style="margin-bottom:14px">${escapeHtml(opts.labels.appMissing)}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a href="${escapeAttr(launchUrl)}" style="background:#2f6b3f;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px;font-weight:700">${escapeHtml(opts.labels.openApp)}</a>
        <a href="${escapeAttr(opts.playStoreUrl)}" target="_blank" rel="noopener" style="background:#f0f0f0;color:#1a1a1a;text-decoration:none;padding:10px 14px;border-radius:8px;font-weight:700">${escapeHtml(opts.labels.openStore)}</a>
        <button type="button" data-bt-close="1" style="background:#fff;color:#444;border:1px solid #ccc;padding:10px 14px;border-radius:8px;cursor:pointer">OK</button>
      </div>
    </div>`;
  wrap.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === wrap || t.getAttribute('data-bt-close') === '1') wrap.remove();
  });
  document.body.appendChild(wrap);
}

function escapeHtml(v: string): string {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escapeAttr(v: string): string {
  return escapeHtml(v).replace(/'/g, '&#39;');
}
