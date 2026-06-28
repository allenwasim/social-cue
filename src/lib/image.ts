/**
 * Downscales an image File to a JPEG data URL that fits comfortably inside a
 * Firestore document (no Cloud Storage). Shrinks to `maxDim` on the longest
 * edge and drops quality until the result is under `maxBytes`.
 */
export async function fileToDownscaledDataUrl(
  file: File,
  maxDim = 1200,
  maxBytes = 240_000,
): Promise<string> {
  const bitmap = await loadImage(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported on this device.');
  ctx.drawImage(bitmap, 0, 0, w, h);

  for (const quality of [0.72, 0.6, 0.48, 0.36, 0.28]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= maxBytes) return url;
  }
  // Last resort: hand back the smallest we produced rather than failing.
  return canvas.toDataURL('image/jpeg', 0.28);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('That file is not a readable image.'));
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
