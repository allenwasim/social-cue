import { format } from 'date-fns';
import { fmtCurrency, fmtDuration } from './billing';
import { labelPayment, paymentSplit } from './payments';
import type { ReceiptInput } from './receipt';
import { getStation } from './stations';

/** Station label that never throws on an unknown/legacy id (falls back to id). */
function stationLabel(id: string): string {
  return getStation(id)?.label ?? id;
}

/* Brand palette (mirrors the light theme in styles/tokens.css). */
const PAPER = '#faf6ee';
const INK = '#1e2a38';
const INK_SOFT = '#4a5667';
const RED = '#c73e3a';
const RAIL = '#8a2e28';
const LINE = 'rgba(30,42,56,0.16)';

const W = 820;
const RAIL_W = 74;
const PADX = 112; // content left edge (past the rail)
const PADR = 56;
const CR = W - PADR; // content right edge
const SERIF = "'Fraunces', Georgia, serif";
const SANS = "'Inter', system-ui, sans-serif";

interface ChargeRow {
  label: string;
  amount: number;
}

/** Pulls the displayable bits out of a receipt input. */
function receiptModel(input: ReceiptInput) {
  const { session, finalBill, payment, cashAmount, onlineAmount, endTime } = input;
  const firstName = session.guestName.split(' ')[0] ?? session.guestName;
  const moved = session.legs && session.legs.length > 1 ? session.legs : null;
  const charges: ChargeRow[] = moved
    ? moved.map((l) => ({ label: stationLabel(l.stationId), amount: l.amount }))
    : [{ label: 'Time', amount: session.sessionBill }];
  for (const e of session.extrasItems) {
    charges.push({ label: e.qty && e.qty > 1 ? `${e.name} × ${e.qty}` : e.name, amount: e.amount });
  }
  return {
    firstName,
    start: format(session.startTime.toDate(), 'd MMM, h:mm a'),
    end: format(endTime, 'h:mm a'),
    duration: fmtDuration(session.totalSec),
    stationLabel: moved ? 'Multiple tables' : stationLabel(session.stationId),
    timeCharge: session.sessionBill,
    minApplied: session.minApplied,
    charges,
    finalBill,
    payment,
    split:
      payment === 'mixed'
        ? paymentSplit({ payment, amount: finalBill, cashAmount, onlineAmount })
        : null,
  };
}

/**
 * Renders a branded receipt PNG (red rail, brand mark header, itemised charges,
 * total + payment, cash/online footer) so staff can paste one tidy image into
 * the WhatsApp chat. Returns the PNG blob.
 */
export async function renderReceiptImage(input: ReceiptInput): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Receipt images can only be rendered in a browser.');
  }
  await ensureFonts();
  const m = receiptModel(input);
  const mark = await brandMark();

  // --- Content-driven height so long bills never clip. ---
  const headerH = 232;
  const infoTop = headerH + 92;
  const infoH = 76;
  const stationTop = infoTop + infoH + 20;
  const stationH = m.minApplied ? 150 : 116;
  const chargesTop = stationTop + stationH + 48;
  const rowH = 42;
  const totalBlockH = 150;
  const footerH = m.split ? 116 : 0;
  const H = Math.ceil(chargesTop + 30 + m.charges.length * rowH + 26 + totalBlockH + footerH + 96);

  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const canvas = document.createElement('canvas');
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported on this device.');
  ctx.scale(dpr, dpr);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = RAIL;
  ctx.fillRect(0, 0, RAIL_W, H);
  drawRailText(ctx, H);

  // --- Header: the six-stamp brand mark + wordmark ---
  // Keep this as a compact header mark; the old oversized stamp grid is gone.
  if (mark) ctx.drawImage(mark, PADX, 54, 70, 124);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `800 44px ${SERIF}`;
  ctx.fillText('THE SOCIAL CUE', PADX + 90, 110);
  ctx.fillStyle = RED;
  ctx.font = `700 19px ${SANS}`;
  ctx.fillText('—  C A L I C U T  —', PADX + 92, 142);
  dashed(ctx, PADX, headerH, CR, headerH);

  // --- Greeting ---
  ctx.fillStyle = INK;
  ctx.font = `700 30px ${SANS}`;
  ctx.fillText(`Hi ${m.firstName},`, PADX, headerH + 48);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `20px ${SANS}`;
  ctx.fillText('thanks for hanging out today.', PADX, headerH + 80);

  // --- Time panel ---
  panel(ctx, PADX, infoTop, CR - PADX, infoH);
  glyph(ctx, 'clock', PADX + 30, infoTop + infoH / 2);
  const timeStr = `${m.start}  →  ${m.end}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  const timeX = PADX + 62;
  const durationStr = `(${m.duration})`;
  const timeFont = fitInlineFonts(ctx, timeStr, durationStr, CR - 26 - timeX, 21, 19);
  ctx.font = `600 ${timeFont.left}px ${SANS}`;
  ctx.fillText(timeStr, timeX, infoTop + infoH / 2);
  const timeW = ctx.measureText(timeStr).width;
  ctx.fillStyle = RED;
  ctx.font = `700 ${timeFont.right}px ${SANS}`;
  ctx.fillText(durationStr, timeX + timeW + 16, infoTop + infoH / 2);

  // --- Station panel ---
  panel(ctx, PADX, stationTop, CR - PADX, stationH);
  glyph(ctx, 'pin', PADX + 30, stationTop + 40);
  ctx.fillStyle = INK;
  ctx.font = `700 24px ${SANS}`;
  fillEllipsizedText(ctx, m.stationLabel, PADX + 62, stationTop + 40, CR - PADX - 88);
  dashed(ctx, PADX + 26, stationTop + 72, CR - 26, stationTop + 72);
  glyph(ctx, 'rupee', PADX + 30, stationTop + 106);
  ctx.fillStyle = INK;
  ctx.font = `600 22px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('Time', PADX + 62, stationTop + 106);
  ctx.textAlign = 'right';
  ctx.font = `700 24px ${SANS}`;
  ctx.fillText(fmtCurrency(m.timeCharge), CR - 26, stationTop + 106);
  ctx.textAlign = 'left';
  if (m.minApplied) {
    ctx.fillStyle = INK_SOFT;
    ctx.font = `16px ${SANS}`;
    ctx.fillText('Minimum charge applied (session under 30 min).', PADX + 62, stationTop + 134);
  }

  // --- Charges ---
  ctx.textBaseline = 'alphabetic';
  let y = chargesTop;
  ctx.fillStyle = RED;
  ctx.font = `700 18px ${SANS}`;
  ctx.fillText('CHARGES', PADX, y);
  y += 30;
  for (const row of m.charges) {
    const amount = fmtCurrency(row.amount);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.font = `20px ${SANS}`;
    const amountW = measureWithFont(ctx, `600 20px ${SANS}`, amount);
    fillEllipsizedText(ctx, row.label, PADX, y, CR - PADX - amountW - 24);
    ctx.textAlign = 'right';
    ctx.font = `600 20px ${SANS}`;
    ctx.fillText(amount, CR, y);
    ctx.textAlign = 'left';
    y += rowH;
  }

  // Rule above total.
  y += 4;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(PADX, y);
  ctx.lineTo(PADX + 320, y);
  ctx.stroke();

  // TOTAL + payment stamp.
  y += 40;
  ctx.fillStyle = INK;
  ctx.font = `700 20px ${SANS}`;
  ctx.fillText('TOTAL', PADX, y);
  y += 50;
  const total = fmtCurrency(m.finalBill);
  const paymentText = `(${labelPayment(m.payment).toUpperCase()})`;
  const stampW = paymentStampWidth(ctx, paymentText);
  const totalSize = fitFontSize(ctx, total, CR - PADX - stampW - 48, 52, 34, 800, SANS);
  ctx.font = `800 ${totalSize}px ${SANS}`;
  ctx.fillText(total, PADX, y);
  drawPaymentStamp(ctx, CR - stampW, y - 42, paymentText);

  // Mixed payment footer.
  if (m.split) {
    y += 40;
    panel(ctx, PADX, y, CR - PADX, 96);
    const mid = (PADX + CR) / 2;
    drawMoney(ctx, PADX + 38, y + 48);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = INK_SOFT;
    ctx.font = `600 18px ${SANS}`;
    ctx.fillText('Cash', PADX + 76, y + 48);
    ctx.fillStyle = INK;
    ctx.font = `800 23px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(fmtCurrency(m.split.cash), mid - 24, y + 48);
    dashed(ctx, mid, y + 22, mid, y + 74);
    drawCard(ctx, mid + 38, y + 48);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK_SOFT;
    ctx.font = `600 18px ${SANS}`;
    ctx.fillText('Online', mid + 76, y + 48);
    ctx.fillStyle = INK;
    ctx.font = `800 23px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(fmtCurrency(m.split.online), CR - 24, y + 48);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    y += 96;
  }

  // Footer.
  y += 54;
  dashed(ctx, PADX, y, CR, y);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `18px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Come back soon for more good times. 🎲🎮', (PADX + CR) / 2, y + 34);
  ctx.textAlign = 'left';

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not render the bill image.'));
    }, 'image/png');
  });
}

/* ---------- drawing helpers ---------- */

function drawRailText(ctx: CanvasRenderingContext2D, h: number) {
  ctx.save();
  ctx.translate(RAIL_W / 2, h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(250,246,238,0.92)';
  ctx.font = `700 16px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('G A M E   ★   H A N G O U T   ★   C O N N E C T   ★   R E P E A T', 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawPaymentStamp(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
  ctx.font = `800 22px ${SANS}`;
  const w = ctx.measureText(text).width + 36;
  const h = 44;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-0.04);
  roundRect(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = RED;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function paymentStampWidth(ctx: CanvasRenderingContext2D, text: string): number {
  return measureWithFont(ctx, `800 22px ${SANS}`, text) + 36;
}

function measureWithFont(ctx: CanvasRenderingContext2D, font: string, text: string): number {
  ctx.save();
  ctx.font = font;
  const width = ctx.measureText(text).width;
  ctx.restore();
  return width;
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  preferred: number,
  minimum: number,
  weight: number,
  family: string,
): number {
  let size = preferred;
  while (size > minimum && measureWithFont(ctx, `${weight} ${size}px ${family}`, text) > maxWidth) {
    size -= 1;
  }
  return size;
}

function fitInlineFonts(
  ctx: CanvasRenderingContext2D,
  left: string,
  right: string,
  maxWidth: number,
  leftPreferred: number,
  rightPreferred: number,
): { left: number; right: number } {
  let leftSize = leftPreferred;
  let rightSize = rightPreferred;
  while (leftSize > 15) {
    const width =
      measureWithFont(ctx, `600 ${leftSize}px ${SANS}`, left) +
      16 +
      measureWithFont(ctx, `700 ${rightSize}px ${SANS}`, right);
    if (width <= maxWidth) break;
    leftSize -= 1;
    rightSize = Math.max(14, rightSize - 1);
  }
  return { left: leftSize, right: rightSize };
}

function fillEllipsizedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
) {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let value = text;
  while (value.length > 1 && ctx.measureText(`${value}…`).width > maxWidth) {
    value = value.slice(0, -1);
  }
  ctx.fillText(`${value.trimEnd()}…`, x, y);
}

function glyph(
  ctx: CanvasRenderingContext2D,
  kind: 'clock' | 'pin' | 'rupee',
  cx: number,
  cy: number,
) {
  ctx.save();
  if (kind === 'rupee') {
    circle(ctx, cx, cy, 13, RED);
    ctx.fillStyle = PAPER;
    ctx.font = `700 16px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('₹', cx, cy + 1);
  } else if (kind === 'clock') {
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + 5, cy + 3);
    ctx.stroke();
  } else {
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 10, Math.PI, 0);
    ctx.lineTo(cx, cy + 12);
    ctx.closePath();
    ctx.fill();
    circle(ctx, cx, cy - 2, 4, PAPER);
  }
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawMoney(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  roundRect(ctx, cx - 22, cy - 14, 44, 28, 4);
  ctx.fillStyle = '#4caf6d';
  ctx.fill();
  ctx.strokeStyle = '#2f8a4f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  circle(ctx, cx, cy, 7, '#2f8a4f');
  ctx.restore();
}

function drawCard(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  roundRect(ctx, cx - 22, cy - 14, 44, 28, 4);
  ctx.fillStyle = '#cfd6dd';
  ctx.fill();
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(cx - 22, cy - 6, 44, 6);
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill?: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) ctx.fillStyle = fill;
  ctx.fill();
}

function dashed(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.save();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

async function ensureFonts(): Promise<void> {
  try {
    await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready;
  } catch {
    // Fonts not critical — fall back to system fonts.
  }
}

/**
 * Loads the six-stamp logo from public/rework.jpg, crops away the large white
 * canvas, and keys out the remaining white backdrop. Cached after first use.
 */
let markPromise: Promise<HTMLCanvasElement | null> | null = null;
function brandMark(): Promise<HTMLCanvasElement | null> {
  markPromise ??= loadImage('/rework.jpg')
    .then((img) => {
      const out = document.createElement('canvas');
      out.width = 164;
      out.height = 290;
      const c = out.getContext('2d');
      if (!c) return null;
      // Bounds of the complete 2 x 3 stamp logo inside the 5906px source.
      const sx = img.width * (1898 / 5906);
      const sy = img.height * (1126 / 5906);
      const sw = img.width * (1638 / 5906);
      const sh = img.height * (2904 / 5906);
      c.drawImage(img, sx, sy, sw, sh, 0, 0, out.width, out.height);
      const data = c.getImageData(0, 0, out.width, out.height);
      const px = data.data;
      // Softly key out near-white while preserving the cream artwork.
      for (let i = 0; i < px.length; i += 4) {
        const lightestEdge = Math.min(px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0);
        if (lightestEdge >= 248) px[i + 3] = 0;
        else if (lightestEdge > 232) px[i + 3] = Math.round(((248 - lightestEdge) / 16) * 255);
      }
      c.putImageData(data, 0, 0);
      return out;
    })
    .catch(() => null);
  return markPromise;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/**
 * Renders the bill and writes it to the clipboard as a PNG. Must be called from
 * a user gesture (click handler).
 *
 * The PNG is handed to `ClipboardItem` as a *promise* rather than awaiting the
 * render first: font/logo loading makes the render async, and awaiting it before
 * `clipboard.write` drops the transient user-activation in Safari/iOS — which is
 * exactly the intermittent "copy failed" some entries hit. Passing the promise
 * lets the browser keep the gesture alive until the blob resolves.
 */
export async function copyReceiptImageToClipboard(input: ReceiptInput): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('Your browser does not support copying images to the clipboard.');
  }
  if (typeof ClipboardItem === 'undefined') {
    throw new Error('ClipboardItem is unavailable in this browser.');
  }
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': renderReceiptImage(input) }),
    ]);
  } catch {
    // Browsers that reject a promise-valued ClipboardItem: render then write.
    const blob = await renderReceiptImage(input);
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
  }
}
