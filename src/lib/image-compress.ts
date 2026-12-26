'use client';

/**
 * Zero-dependency browser image compressor.
 * Shrinks 3–5 MB phone photos down to ~80–150 KB WebP/JPEG before upload,
 * multiplying free storage tiers by ~20x and making mobile uploads instant.
 */
export async function compressImageForUpload(
  file: File,
  opts: { maxWidth?: number; quality?: number } = {}
): Promise<File> {
  if (typeof window === 'undefined') return file;
  if (file.type === 'image/gif' || file.size <= 140 * 1024) {
    return file;
  }

  const maxWidth = opts.maxWidth ?? 1280;
  const quality = opts.quality ?? 0.78;

  try {
    const bitmap = await createImageBitmap(file);
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const targetMime = 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, quality)
    );
    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.webp`, { type: targetMime });
  } catch {
    return file;
  }
}
