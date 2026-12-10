const TARGET_SIZE = 1280;
const JPEG_QUALITY = 0.92;

const IMAGE_EXTENSION_RE = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|heic|heif)$/i;

export function isLikelyImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return IMAGE_EXTENSION_RE.test(file.name || '');
}

export function formatPhotoDate(timestamp = Date.now()) {
  const d = new Date(Number.isFinite(timestamp) && timestamp > 0 ? timestamp : Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

export function deriveTitleFromFilename(filename = '') {
  const stripped = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped) return '冬日瞬间';
  // Hide generic camera hashes like IMG_20261224_193022 / mmexport173... / wx_camera_...
  if (/^(img|dsc|pxl|vid|photo|screenshot|mmexport|wx camera|microMsg)\s*\d+/i.test(stripped)) {
    return '冬日瞬间';
  }
  return stripped.slice(0, 18);
}

async function decodeImageSource(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement for browsers lacking orientation option or specific codec support.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.decoding = 'async';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`无法解析图片：${file.name || '未知文件'}`));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Center-crops an uploaded image to a square 768x768 JPEG data URL so it fits the
 * Polaroid window crisply while keeping IndexedDB footprint compact for up to 24 photos.
 */
export async function processUploadedImage(file) {
  const decoded = await decodeImageSource(file);
  let canvas = null;
  try {
    const { source, width, height } = decoded;
    if (!width || !height) {
      throw new Error(`图片尺寸无效：${file.name || '未知文件'}`);
    }

    const side = Math.min(width, height);
    const sx = (width - side) * 0.5;
    // Slight upward framing bias (0.36) when cropping tall portrait photos helps keep faces centered.
    const sy = height > width ? (height - side) * 0.36 : (height - side) * 0.5;

    canvas = document.createElement('canvas');
    canvas.width = TARGET_SIZE;
    canvas.height = TARGET_SIZE;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('浏览器不支持 Canvas 绘图');

    // Warm dark emerald backdrop for transparent PNGs
    ctx.fillStyle = '#10261e';
    ctx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);

    return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    decoded.cleanup();
  }
}

export function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
}
