import { buildWhatsAppReceipt, type ReceiptInput } from './receipt';

/** Brand colours (mirrors the light theme in styles/tokens.css). */
const PAPER = '#faf6ee';
const INK = '#1e2a38';
const INK_SOFT = '#4a5667';
const ACCENT = '#c73e3a';

const WIDTH = 720;
const PAD = 56;
const LINE_H = 38;
const FONT_BODY = "16px 'Inter', system-ui, sans-serif";

/**
 * Renders the WhatsApp receipt text into a branded PNG so the staff can paste
 * one tidy image into the chat instead of a wall of text. Carries exactly the
 * same lines as {@link buildWhatsAppReceipt}, with the brand logo as a subtle
 * watermark behind the body.
 */
export async function renderReceiptImage(input: ReceiptInput): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Receipt images can only be rendered in a browser.');
  }
  // Reuse the canonical text so the image and any text fallback never diverge.
  const lines = buildWhatsAppReceipt(input)
    .split('\n')
    .map((l) => l.replace(/[*_]/g, '').replace(/━+/g, '────────────────').trimEnd());

  const height = PAD * 2 + lines.length * LINE_H;
  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  canvas.width = WIDTH * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported on this device.');
  ctx.scale(dpr, dpr);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, height);

  await drawWatermark(ctx, height);

  // A thin accent rule down the left edge to echo the receipt-stub look.
  ctx.fillStyle = ACCENT;
  ctx.fillRect(0, 0, 6, height);

  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => {
    const y = PAD + i * LINE_H + LINE_H / 2;
    const isHeader = i === 0;
    const isTotal = line.startsWith('TOTAL');
    ctx.font =
      isHeader || isTotal ? `700 ${isHeader ? '24px' : '20px'} 'Inter', sans-serif` : FONT_BODY;
    ctx.fillStyle = isHeader ? ACCENT : isTotal ? INK : line.startsWith('  •') ? INK_SOFT : INK;
    ctx.fillText(line, PAD, y);
  });

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not render the bill image.'));
    }, 'image/png');
  });
}

/** Loads /logo.png once and stamps it faintly, centred, behind the text. */
async function drawWatermark(ctx: CanvasRenderingContext2D, height: number): Promise<void> {
  try {
    const img = await loadLogo();
    const size = Math.min(WIDTH, height) * 0.6;
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.drawImage(img, (WIDTH - size) / 2, (height - size) / 2, size, size);
    ctx.restore();
  } catch {
    // A missing logo just means no watermark — the bill text still renders.
  }
}

let logoPromise: Promise<HTMLImageElement> | null = null;
function loadLogo(): Promise<HTMLImageElement> {
  logoPromise ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('logo unavailable'));
    img.src = '/logo.png';
  });
  return logoPromise;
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
