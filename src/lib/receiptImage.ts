import { format } from 'date-fns';
import { fmtCurrency, fmtDuration } from './billing';
import { labelPayment, paymentSplit } from './payments';
import type { ReceiptInput } from './receipt';
import { requireStation } from './stations';

/* Brand palette (mirrors the light theme in styles/tokens.css). */
const PAPER = '#faf6ee';
const INK = '#1e2a38';
const INK_SOFT = '#4a5667';
const RED = '#c73e3a';
const RAIL = '#8a2e28';
const LINE = 'rgba(30,42,56,0.16)';

const W = 1024;
const RAIL_W = 74;
const PADX = 104; // content left edge (past the rail)
const PADR = 48;
const CONTENT_R = W - PADR;
const SERIF = "'Fraunces', Georgia, serif";
const SANS = "'Inter', system-ui, sans-serif";

/* The six brand "stamps" down the right side. */
const STAMPS: { color: string; icon: StampIcon }[] = [
  { color: '#2b7a8b', icon: 'dice' },
  { color: '#e0972a', icon: 'cards' },
  { color: '#1c1c1c', icon: 'eightball' },
  { color: '#b5432a', icon: 'pool' },
  { color: '#cf3b34', icon: 'gamepad' },
  { color: '#5d7c3f', icon: 'projector' },
];
type StampIcon = 'dice' | 'cards' | 'eightball' | 'pool' | 'gamepad' | 'projector';

interface ChargeRow {
  label: string;
  amount: number;
}

/** Pulls the displayable bits out of a receipt input. */
function receiptModel(input: ReceiptInput) {
  const { session, finalBill, payment, cashAmount, onlineAmount, endTime } = input;
  const firstName = session.guestName.split(' ')[0] ?? session.guestName;
  const start = format(session.startTime.toDate(), 'd MMM, h:mm a');
  const end = format(endTime, 'h:mm a');
  const moved = session.legs && session.legs.length > 1 ? session.legs : null;
  const stationLabel = moved ? 'Multiple tables' : requireStation(session.stationId).label;

  const charges: ChargeRow[] = moved
    ? moved.map((l) => ({ label: requireStation(l.stationId).label, amount: l.amount }))
    : [{ label: 'Time', amount: session.sessionBill }];
  for (const e of session.extrasItems) {
    charges.push({ label: e.qty && e.qty > 1 ? `${e.name} × ${e.qty}` : e.name, amount: e.amount });
  }

  const split =
    payment === 'mixed'
      ? paymentSplit({ payment, amount: finalBill, cashAmount, onlineAmount })
      : null;

  return {
    firstName,
    start,
    end,
    duration: fmtDuration(session.totalSec),
    stationLabel,
    timeCharge: session.sessionBill,
    minApplied: session.minApplied,
    charges,
    finalBill,
    payment,
    split,
  };
}

/**
 * Renders a branded receipt PNG (red rail, 8-ball header, brand stamps, charges
 * breakdown, total + payment footer) so staff can paste one tidy image into the
 * WhatsApp chat. Returns the PNG blob.
 */
export async function renderReceiptImage(input: ReceiptInput): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Receipt images can only be rendered in a browser.');
  }
  await ensureFonts();
  const m = receiptModel(input);

  // --- Height is content-driven so long bills don't clip. ---
  const stampsTop = 300;
  const stampSize = 132;
  const stampGap = 22;
  const stampsBottom = stampsTop + 3 * stampSize + 2 * stampGap;
  const chargesTop = stampsBottom + 56;
  const rowH = 44;
  const chargesH = 48 + m.charges.length * rowH + 28 + 96 + (m.split ? 132 : 96) + 80;
  const H = Math.ceil(chargesTop + chargesH);

  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const canvas = document.createElement('canvas');
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported on this device.');
  ctx.scale(dpr, dpr);

  // Background + left rail.
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = RAIL;
  ctx.fillRect(0, 0, RAIL_W, H);
  drawRailText(ctx, H);

  drawHeader(ctx);
  dashed(ctx, PADX, 232, CONTENT_R, 232);

  // Greeting.
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `700 30px ${SANS}`;
  ctx.fillText(`Hi ${m.firstName},`, PADX, 286);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `20px ${SANS}`;
  ctx.fillText('thanks for hanging out today.', PADX, 320);

  // Left info + station panels.
  const colW = 470;
  panel(ctx, PADX, stampsTop + 18, colW, 78);
  glyph(ctx, 'clock', PADX + 28, stampsTop + 18 + 39);
  const infoY = stampsTop + 18 + 39;
  const timeStr = `${m.start}  →  ${m.end}`;
  ctx.fillStyle = INK;
  ctx.font = `600 21px ${SANS}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(timeStr, PADX + 60, infoY);
  const timeW = ctx.measureText(timeStr).width; // measure with the time font
  ctx.fillStyle = RED;
  ctx.font = `700 19px ${SANS}`;
  ctx.fillText(`(${m.duration})`, PADX + 60 + timeW + 16, infoY);

  const sp = stampsTop + 18 + 78 + 22;
  const spH = m.minApplied ? 168 : 132;
  panel(ctx, PADX, sp, colW, spH);
  glyph(ctx, 'pin', PADX + 28, sp + 38);
  ctx.fillStyle = INK;
  ctx.font = `700 23px ${SANS}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(m.stationLabel, PADX + 60, sp + 38);
  dashed(ctx, PADX + 24, sp + 70, PADX + colW - 24, sp + 70);
  glyph(ctx, 'rupee', PADX + 28, sp + 104);
  ctx.fillStyle = INK;
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText('Time', PADX + 60, sp + 104);
  ctx.textAlign = 'right';
  ctx.font = `700 24px ${SANS}`;
  ctx.fillText(fmtCurrency(m.timeCharge), PADX + colW - 24, sp + 104);
  ctx.textAlign = 'left';
  if (m.minApplied) {
    ctx.fillStyle = INK_SOFT;
    ctx.font = `16px ${SANS}`;
    ctx.fillText('Minimum charge applied (session under 30 min).', PADX + 60, sp + 138);
  }

  // Right-hand brand stamps (2 columns × 3 rows).
  const gridLeft = PADX + colW + 40;
  STAMPS.forEach((s, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    drawStamp(
      ctx,
      gridLeft + col * (stampSize + stampGap),
      stampsTop + row * (stampSize + stampGap),
      stampSize,
      s.color,
      s.icon,
    );
  });

  // --- Charges ---
  let y = chargesTop;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = RED;
  ctx.font = `700 18px ${SANS}`;
  ctx.fillText('CHARGES', PADX, y);
  y += 26;
  ctx.font = `20px ${SANS}`;
  for (const row of m.charges) {
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.fillText(row.label, PADX, y + 20);
    ctx.textAlign = 'right';
    ctx.font = `600 20px ${SANS}`;
    ctx.fillText(fmtCurrency(row.amount), CONTENT_R, y + 20);
    ctx.font = `20px ${SANS}`;
    ctx.textAlign = 'left';
    y += rowH;
  }

  // Solid rule above the total.
  y += 6;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(PADX, y);
  ctx.lineTo(PADX + 360, y);
  ctx.stroke();

  // TOTAL + payment stamp.
  y += 36;
  ctx.fillStyle = INK;
  ctx.font = `700 20px ${SANS}`;
  ctx.fillText('TOTAL', PADX, y);
  y += 46;
  ctx.font = `800 52px ${SANS}`;
  ctx.fillText(fmtCurrency(m.finalBill), PADX, y);
  const totalW = ctx.measureText(fmtCurrency(m.finalBill)).width;
  drawPaymentStamp(ctx, PADX + totalW + 30, y - 40, `(${labelPayment(m.payment).toUpperCase()})`);

  // Payment footer.
  y += 40;
  if (m.split) {
    panel(ctx, PADX, y, CONTENT_R - PADX, 96);
    const mid = (PADX + CONTENT_R) / 2;
    drawMoney(ctx, PADX + 36, y + 48);
    ctx.fillStyle = INK_SOFT;
    ctx.font = `600 18px ${SANS}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('Cash', PADX + 92, y + 48);
    ctx.fillStyle = INK;
    ctx.font = `800 26px ${SANS}`;
    ctx.fillText(fmtCurrency(m.split.cash), PADX + 150, y + 48);
    dashed(ctx, mid, y + 22, mid, y + 74);
    drawCard(ctx, mid + 36, y + 48);
    ctx.fillStyle = INK_SOFT;
    ctx.font = `600 18px ${SANS}`;
    ctx.fillText('Online', mid + 96, y + 48);
    ctx.fillStyle = INK;
    ctx.font = `800 26px ${SANS}`;
    ctx.fillText(fmtCurrency(m.split.online), mid + 168, y + 48);
    ctx.textBaseline = 'alphabetic';
    y += 96;
  }

  // Footer line.
  y += 56;
  dashed(ctx, PADX, y, CONTENT_R, y);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `18px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Come back soon for more good times. 🎲🎮', (PADX + CONTENT_R) / 2, y + 34);
  ctx.textAlign = 'left';

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not render the bill image.'));
    }, 'image/png');
  });
}

/* ---------- drawing helpers ---------- */

function drawHeader(ctx: CanvasRenderingContext2D) {
  // 8-ball logo.
  const cx = PADX + 34;
  const cy = 110;
  circle(ctx, cx, cy, 36, INK);
  circle(ctx, cx, cy, 15, PAPER);
  ctx.fillStyle = INK;
  ctx.font = `700 16px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('8', cx, cy + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = INK;
  ctx.font = `800 46px ${SERIF}`;
  ctx.fillText('THE SOCIAL CUE', PADX + 90, 122);
  ctx.fillStyle = RED;
  ctx.font = `700 20px ${SANS}`;
  ctx.fillText('—  C A L I C U T  —', PADX + 92, 156);
}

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

function drawStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  color: string,
  icon: StampIcon,
) {
  roundRect(ctx, x, y, s, s, 10);
  ctx.fillStyle = color;
  ctx.fill();
  // Scalloped (postage) edge: stamp paper-coloured circles around the border.
  const r = 6;
  const n = Math.round(s / (r * 2.1));
  const step = s / n;
  ctx.fillStyle = PAPER;
  for (let i = 0; i <= n; i++) {
    const p = i * step;
    circle(ctx, x + p, y, r);
    circle(ctx, x + p, y + s, r);
    circle(ctx, x, y + p, r);
    circle(ctx, x + s, y + p, r);
  }
  drawStampIcon(ctx, icon, x, y, s);
}

function drawStampIcon(
  ctx: CanvasRenderingContext2D,
  icon: StampIcon,
  x: number,
  y: number,
  s: number,
) {
  const cx = x + s / 2;
  const cy = y + s / 2;
  ctx.save();
  ctx.strokeStyle = PAPER;
  ctx.fillStyle = PAPER;
  ctx.lineWidth = s * 0.035;
  ctx.lineJoin = 'round';
  const u = s * 0.16;
  switch (icon) {
    case 'dice': {
      strokeRound(ctx, cx - u * 1.7, cy - u * 0.3, u * 1.7, u * 1.7, 6);
      strokeRound(ctx, cx + u * 0.1, cy - u * 1.6, u * 1.7, u * 1.7, 6);
      const pips: [number, number][] = [
        [-1, 0.5],
        [-0.4, 1.1],
      ];
      for (const [dx, dy] of pips)
        dot(ctx, cx - u * 0.85 + dx * u * 0.5, cy + u * 0.55 + dy * u * 0.5, s * 0.02);
      break;
    }
    case 'cards': {
      strokeRound(ctx, cx - u * 1.5, cy - u, u * 1.7, u * 2.2, 6);
      strokeRound(ctx, cx - u * 0.3, cy - u * 1.3, u * 1.7, u * 2.2, 6);
      break;
    }
    case 'eightball': {
      circle(ctx, cx, cy, s * 0.26, PAPER);
      ctx.fillStyle = '#1c1c1c';
      ctx.font = `700 ${s * 0.22}px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('8', cx, cy + 1);
      break;
    }
    case 'pool': {
      strokeRound(ctx, cx - u * 1.4, cy - u * 1.4, u * 2.8, u * 2.8, 8);
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.06, 0, Math.PI * 2);
      ctx.stroke();
      const corners: [number, number][] = [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ];
      for (const [dx, dy] of corners) dot(ctx, cx + dx * u, cy + dy * u, s * 0.018);
      break;
    }
    case 'gamepad': {
      strokeRound(ctx, cx - u * 1.8, cy - u, u * 3.6, u * 2, u);
      dot(ctx, cx + u, cy - u * 0.2, s * 0.02);
      dot(ctx, cx + u * 1.4, cy + u * 0.3, s * 0.02);
      ctx.beginPath();
      ctx.moveTo(cx - u * 1.2, cy);
      ctx.lineTo(cx - u * 0.4, cy);
      ctx.moveTo(cx - u * 0.8, cy - u * 0.4);
      ctx.lineTo(cx - u * 0.8, cy + u * 0.4);
      ctx.stroke();
      break;
    }
    case 'projector': {
      strokeRound(ctx, cx - u * 1.8, cy - u, u * 3.2, u * 2, 6);
      ctx.beginPath();
      ctx.arc(cx - u * 0.4, cy, s * 0.09, 0, Math.PI * 2);
      ctx.stroke();
      dot(ctx, cx + u * 0.9, cy - u * 0.4, s * 0.016);
      break;
    }
  }
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/* small icon glyphs used in the left-hand panels */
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

function strokeRound(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill?: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  } else {
    ctx.fill();
  }
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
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
 * Renders the bill and writes it to the clipboard as a PNG. Must be called from
 * a user gesture (click handler) for the clipboard write to be allowed.
 */
export async function copyReceiptImageToClipboard(input: ReceiptInput): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('Your browser does not support copying images to the clipboard.');
  }
  if (typeof ClipboardItem === 'undefined') {
    throw new Error('ClipboardItem is unavailable in this browser.');
  }
  const blob = await renderReceiptImage(input);
  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
}
