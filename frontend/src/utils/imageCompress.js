/**
 * Client-side image optimisation for menu / category uploads.
 *
 * Resizes the picture down to `maxWidth` (never upscales) and re-encodes it as
 * WebP (or JPEG when the browser cannot encode WebP) at `quality`. This keeps
 * phone photos a few hundred KB before they ever reach the backend.
 */

const DEFAULT_MAX_WIDTH = 800;
const DEFAULT_QUALITY = 0.8;

const canEncodeWebp = () => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
};

const loadBitmap = (file) =>
  new Promise((resolve, reject) => {
    // createImageBitmap is fast and avoids an object URL round trip.
    if (typeof window !== 'undefined' && 'createImageBitmap' in window) {
      window
        .createImageBitmap(file)
        .then(resolve)
        .catch(() => loadWithImageTag(file).then(resolve).catch(reject));
      return;
    }

    loadWithImageTag(file).then(resolve).catch(reject);
  });

const loadWithImageTag = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image file'));
    };

    img.src = url;
  });

const buildFileName = (originalName, mimeType) => {
  const base = String(originalName || 'image').replace(/\.[^.]+$/, '') || 'image';
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  return `${base}.${ext}`;
};

/**
 * @param {File} file                 image picked by the user
 * @param {object} [options]
 * @param {number} [options.maxWidth] longest edge in px (default 800)
 * @param {number} [options.quality]  0–1 encoder quality (default 0.8)
 * @returns {Promise<File>} a compressed File ready for FormData
 */
export async function compressImage(
  file,
  { maxWidth = DEFAULT_MAX_WIDTH, quality = DEFAULT_QUALITY } = {}
) {
  if (!file) throw new Error('No image selected');

  const bitmap = await loadBitmap(file);
  const sourceWidth = bitmap.width || bitmap.naturalWidth;
  const sourceHeight = bitmap.height || bitmap.naturalHeight;

  if (!sourceWidth || !sourceHeight) {
    throw new Error('Could not read that image file');
  }

  const scale = Math.min(1, maxWidth / sourceWidth);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image compression is not supported in this browser');

  // White backing keeps transparent PNGs readable after JPEG re-encoding.
  const mimeType = canEncodeWebp() ? 'image/webp' : 'image/jpeg';

  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.drawImage(bitmap, 0, 0, width, height);

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, mimeType, quality)
  );

  if (bitmap.close) bitmap.close();

  if (!blob) throw new Error('Could not compress that image');

  return new File([blob], buildFileName(file.name, mimeType), {
    type: mimeType,
    lastModified: Date.now(),
  });
}

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

export const MAX_SOURCE_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB before compression

export const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
