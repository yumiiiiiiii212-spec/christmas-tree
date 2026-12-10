import { loadImageElement } from './imageUtils.js';

const LOGIC_W = 540;
const LOGIC_H = 668;
const TEX_SCALE = 2;
const CARD_W = LOGIC_W * TEX_SCALE; // 1080
const CARD_H = LOGIC_H * TEX_SCALE; // 1336
const PAD_X = 34;
const PAD_TOP = 36;
const PHOTO_SIZE = LOGIC_W - PAD_X * 2; // 472 logical -> 944x944 physical photo window

const SERIF_FONT = '"Songti SC", "Noto Serif SC", "STSong", "SimSun", Georgia, serif';
const HAND_FONT = '"Kaiti SC", "STKaiti", "KaiTi", "FangSong", "Songti SC", Georgia, serif';

function truncateText(ctx, text, maxWidth) {
  const raw = (text || '').trim();
  if (!raw) return '';
  if (ctx.measureText(raw).width <= maxWidth) return raw;
  let end = raw.length;
  while (end > 1 && ctx.measureText(`${raw.slice(0, end)}…`).width > maxWidth) {
    end--;
  }
  return `${raw.slice(0, end)}…`;
}

function drawPaperTexture(ctx, width, height) {
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#f5efe4');
  grad.addColorStop(0.55, '#ede4d4');
  grad.addColorStop(1, '#e4d8c4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm archival paper fiber speckle
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 650; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const alpha = 0.014 + rand() * 0.022;
    ctx.fillStyle = i % 2 === 0 ? `rgba(110, 86, 48, ${alpha})` : `rgba(255, 255, 250, ${alpha})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
}

export async function renderPolaroidCanvas(photo) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d', { alpha: false });

  ctx.save();
  ctx.scale(TEX_SCALE, TEX_SCALE);

  drawPaperTexture(ctx, LOGIC_W, LOGIC_H);

  // Outer recessed warm gold hairline border
  ctx.strokeStyle = 'rgba(176, 138, 69, 0.44)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, LOGIC_W - 20, LOGIC_H - 20);

  // Subtle shadow lip around the inset photograph
  ctx.fillStyle = 'rgba(24, 20, 14, 0.14)';
  ctx.fillRect(PAD_X - 2, PAD_TOP - 2, PHOTO_SIZE + 4, PHOTO_SIZE + 4);
  ctx.restore();

  // Draw photograph directly in physical 2x resolution (944x944) for maximum sharpness
  const pxX = PAD_X * TEX_SCALE;
  const pxY = PAD_TOP * TEX_SCALE;
  const pxSize = PHOTO_SIZE * TEX_SCALE;

  ctx.save();
  ctx.beginPath();
  ctx.rect(pxX, pxY, pxSize, pxSize);
  ctx.clip();

  try {
    const img = await loadImageElement(photo.imageData);
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const side = Math.min(iw, ih);
    const sx = (iw - side) * 0.5;
    const sy = ih > iw ? (ih - side) * 0.36 : (ih - side) * 0.5;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, pxX, pxY, pxSize, pxSize);
  } catch {
    ctx.fillStyle = '#0d2b20';
    ctx.fillRect(pxX, pxY, pxSize, pxSize);
  }

  // Lighter edge vignette so portrait clarity stays punchy
  const vig = ctx.createRadialGradient(
    pxX + pxSize * 0.5,
    pxY + pxSize * 0.48,
    pxSize * 0.38,
    pxX + pxSize * 0.5,
    pxY + pxSize * 0.5,
    pxSize * 0.74,
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(12, 18, 15, 0.16)');
  ctx.fillStyle = vig;
  ctx.fillRect(pxX, pxY, pxSize, pxSize);
  ctx.restore();

  ctx.save();
  ctx.scale(TEX_SCALE, TEX_SCALE);

  // Champagne-gold inner photo trim
  ctx.strokeStyle = 'rgba(191, 152, 79, 0.68)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PAD_X, PAD_TOP, PHOTO_SIZE, PHOTO_SIZE);

  // Caption area typography
  const chinTop = PAD_TOP + PHOTO_SIZE;
  const maxTextW = PHOTO_SIZE - 12;
  const titleText = (photo.title || '冬日瞬间').trim();
  const noteText = (photo.note || '').trim();
  const dateText = (photo.date || '').trim();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#1f2b25';
  ctx.font = `600 30px ${HAND_FONT}`;
  ctx.fillText(truncateText(ctx, titleText, maxTextW), LOGIC_W * 0.5, chinTop + (noteText ? 48 : 66));

  if (noteText) {
    ctx.fillStyle = '#4e544d';
    ctx.font = `400 20px ${HAND_FONT}`;
    ctx.fillText(truncateText(ctx, noteText, maxTextW), LOGIC_W * 0.5, chinTop + 90);
  }

  if (dateText) {
    ctx.fillStyle = '#9a7a3e';
    ctx.font = `500 17px ${SERIF_FONT}`;
    const label = `✦  ${truncateText(ctx, dateText, 240)}  ✦`;
    ctx.fillText(label, LOGIC_W * 0.5, LOGIC_H - 31);
  } else {
    ctx.fillStyle = 'rgba(154, 122, 62, 0.55)';
    ctx.font = `400 15px ${SERIF_FONT}`;
    ctx.fillText('✦   NOËL   ✦', LOGIC_W * 0.5, LOGIC_H - 31);
  }

  ctx.restore();
  return canvas;
}

export function renderPolaroidBackCanvas() {
  const baseW = 270;
  const baseH = 334;
  const canvas = document.createElement('canvas');
  canvas.width = baseW * 2;
  canvas.height = baseH * 2;
  const ctx = canvas.getContext('2d', { alpha: false });

  ctx.save();
  ctx.scale(2, 2);

  const bg = ctx.createLinearGradient(0, 0, baseW, baseH);
  bg.addColorStop(0, '#0d2b21');
  bg.addColorStop(0.55, '#081d16');
  bg.addColorStop(1, '#0c261d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, baseW, baseH);

  ctx.strokeStyle = 'rgba(216, 180, 106, 0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, baseW - 28, baseH - 28);

  ctx.strokeStyle = 'rgba(216, 180, 106, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(22, 22, baseW - 44, baseH - 44);

  ctx.save();
  ctx.translate(baseW * 0.5, baseH * 0.48);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(229, 194, 120, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.restore();

  ctx.fillStyle = 'rgba(241, 210, 142, 0.8)';
  ctx.font = `500 22px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', baseW * 0.5, baseH * 0.48);

  ctx.fillStyle = 'rgba(229, 194, 120, 0.56)';
  ctx.font = `400 12px ${SERIF_FONT}`;
  ctx.fillText('MERRY CHRISTMAS', baseW * 0.5, baseH * 0.67);

  ctx.restore();
  return canvas;
}
