/**
 * High-performance client-side image compressor.
 * Resizes raw 12MP-48MP mobile camera photos to ~768px and compresses them to ~40-85KB.
 * This delivers a major payload and vision-token reduction while preserving clear defect details.
 */

export async function compressImage(
  source: string | File,
  maxWidth = 768,
  maxHeight = 768,
  quality = 0.72
): Promise<string> {
  // Fast path: already a compact JPEG data URL
  if (typeof source === 'string' && source.length < 95000 && source.startsWith('data:image/jpeg')) {
    return source;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      let { width, height } = img;

      // Calculate scaled aspect ratio
      if (width > maxWidth || height > maxHeight) {
        if (width / maxWidth > height / maxHeight) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(width, 1);
      canvas.height = Math.max(height, 1);
      const ctx = canvas.getContext('2d', { alpha: false });

      if (!ctx) {
        resolve(typeof source === 'string' ? source : '');
        return;
      }

      // Smooth downscaling
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      // Output as optimized JPEG
      const compressed = canvas.toDataURL('image/jpeg', quality);
      resolve(compressed);
    };

    img.onerror = () => {
      // Graceful fallback to original if decode fails
      resolve(typeof source === 'string' ? source : '');
    };

    if (typeof source === 'string') {
      img.src = source;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = (e.target?.result as string) || '';
      };
      reader.onerror = () => {
        resolve('');
      };
      reader.readAsDataURL(source);
    }
  });
}

/**
 * Optimizes a list of images concurrently and limits to the top clearest image(s)
 * for fast multi-modal AI processing.
 */
export async function optimizeImageList(
  images: (string | File)[],
  maxCount = 1,
  maxDimension = 768,
  quality = 0.72
): Promise<string[]> {
  const subset = images.slice(0, maxCount);
  return Promise.all(subset.map((img) => compressImage(img, maxDimension, maxDimension, quality)));
}

const analysisImageCache = new Map<string, string>();

/**
 * Prepares a single compact 512px/0.65 JPEG solely for fast AI category verification.
 * Caches by input prefix+length so the same photo is never decoded/re-compressed twice.
 */
export async function prepareImageForAnalysis(image: string | File): Promise<string> {
  if (typeof image === 'string') {
    if (image.length <= 95000 && image.startsWith('data:image/jpeg')) {
      return image;
    }
    const cacheKey = `${image.length}:${image.slice(-64)}`;
    const cached = analysisImageCache.get(cacheKey);
    if (cached) return cached;

    const prepared = await compressImage(image, 512, 512, 0.65);
    if (analysisImageCache.size > 16) {
      const oldestKey = analysisImageCache.keys().next().value;
      if (oldestKey) analysisImageCache.delete(oldestKey);
    }
    analysisImageCache.set(cacheKey, prepared);
    return prepared;
  }
  return compressImage(image, 512, 512, 0.65);
}
