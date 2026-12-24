/**
 * imageOptimizer.ts
 * Client-side canvas image optimization (resize + WebP compression)
 * so profile photos and logos stay lightweight (~15–30 KB) before upload.
 */

export interface OptimizedImageResult {
  file: File;
  dataUrl: string;
  sizeBytes: number;
}

export async function optimizeAvatarImage(
  file: File,
  maxDimension = 256,
  quality = 0.82,
): Promise<OptimizedImageResult> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo decodificar la imagen.'));
      el.src = bitmapUrl;
    });

    const side = Math.min(img.width, img.height);
    const sx = Math.floor((img.width - side) / 2);
    const sy = Math.floor((img.height - side) / 2);
    const target = Math.min(side, maxDimension);

    const canvas = document.createElement('canvas');
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas no disponible');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);

    const preferWebp = canvas.toDataURL('image/webp', quality).startsWith('data:image/webp');
    const mimeType = preferWebp ? 'image/webp' : 'image/jpeg';
    const ext = preferWebp ? 'webp' : 'jpg';

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Error al comprimir imagen'))),
        mimeType,
        quality,
      );
    });

    const optimizedFile = new File([blob], `avatar.${ext}`, { type: mimeType });
    const dataUrl = canvas.toDataURL(mimeType, quality);

    return {
      file: optimizedFile,
      dataUrl,
      sizeBytes: blob.size,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
