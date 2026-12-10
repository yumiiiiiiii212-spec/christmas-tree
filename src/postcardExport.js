const DISPLAY_SERIF = '"Cormorant Garamond", "Didot", "Bodoni MT", "Songti SC", "Noto Serif SC", Georgia, serif';
const BODY_SERIF = '"Songti SC", "Noto Serif SC", "STSong", "SimSun", Georgia, serif';

export const CARD_PRESETS = Object.freeze({
  portrait: {
    width: 1200,
    height: 1600,
    captureWidth: 1016,
    captureHeight: 1020,
    label: '竖版贺卡 (3:4)',
  },
  landscape: {
    width: 1600,
    height: 1200,
    captureWidth: 860,
    captureHeight: 1024,
    label: '横版明信片 (4:3)',
  },
});

function wrapMultilineText(ctx, text, maxWidth, maxLines = 4) {
  const paragraphs = (text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim());

  const lines = [];
  for (const para of paragraphs) {
    if (!para) continue;
    let current = '';
    for (const ch of Array.from(para)) {
      const candidate = current + ch;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) break;
      } else {
        current = candidate;
      }
    }
    if (lines.length >= maxLines) break;
    if (current) lines.push(current);
    if (lines.length >= maxLines) break;
  }
  return lines.slice(0, maxLines);
}

function drawCornerOrnament(ctx, x, y, sx, sy) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = 'rgba(232, 198, 128, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(0, 0);
  ctx.lineTo(22, 0);
  ctx.stroke();

  ctx.fillStyle = 'rgba(243, 214, 152, 0.85)';
  ctx.beginPath();
  ctx.moveTo(8, 2);
  ctx.lineTo(12, 8);
  ctx.lineTo(8, 14);
  ctx.lineTo(4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGoldDivider(ctx, cx, y, halfSpan) {
  const grad = ctx.createLinearGradient(cx - halfSpan, y, cx + halfSpan, y);
  grad.addColorStop(0, 'rgba(226, 190, 118, 0)');
  grad.addColorStop(0.35, 'rgba(226, 190, 118, 0.58)');
  grad.addColorStop(0.5, 'rgba(250, 226, 170, 0.92)');
  grad.addColorStop(0.65, 'rgba(226, 190, 118, 0.58)');
  grad.addColorStop(1, 'rgba(226, 190, 118, 0)');

  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - halfSpan, y);
  ctx.lineTo(cx - 18, y);
  ctx.moveTo(cx + 18, y);
  ctx.lineTo(cx + halfSpan, y);
  ctx.stroke();

  ctx.fillStyle = '#f2d596';
  ctx.font = `400 18px ${BODY_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', cx, y + 1);
}

function drawFramedSnapshot(ctx, snapshot, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (snapshot) {
    const sw = snapshot.width;
    const sh = snapshot.height;
    const targetRatio = w / h;
    const srcRatio = sw / sh;
    let sx = 0;
    let sy = 0;
    let cw = sw;
    let ch = sh;
    if (srcRatio > targetRatio) {
      cw = sh * targetRatio;
      sx = (sw - cw) * 0.5;
    } else {
      ch = sw / targetRatio;
      sy = (sh - ch) * 0.5;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(snapshot, sx, sy, cw, ch, x, y, w, h);
  } else {
    ctx.fillStyle = '#051711';
    ctx.fillRect(x, y, w, h);
  }

  // Soft perimeter fade so the glowing scene blends seamlessly into the stationery frame
  const topFade = ctx.createLinearGradient(0, y, 0, y + 72);
  topFade.addColorStop(0, 'rgba(4, 16, 12, 0.52)');
  topFade.addColorStop(1, 'rgba(4, 16, 12, 0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(x, y, w, 72);

  const botFade = ctx.createLinearGradient(0, y + h - 130, 0, y + h);
  botFade.addColorStop(0, 'rgba(4, 16, 12, 0)');
  botFade.addColorStop(1, 'rgba(4, 16, 12, 0.84)');
  ctx.fillStyle = botFade;
  ctx.fillRect(x, y + h - 130, w, 130);

  ctx.restore();

  ctx.strokeStyle = 'rgba(226, 190, 118, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, w, h);
}

function drawHeadline(ctx, text, cx, y, maxWidth, baseSize) {
  const safe = (text || 'Merry Christmas').trim();
  let size = baseSize;
  while (size > 34) {
    ctx.font = `italic 600 ${size}px ${DISPLAY_SERIF}`;
    if (ctx.measureText(safe).width <= maxWidth) break;
    size -= 2;
  }
  const grad = ctx.createLinearGradient(cx, y - size * 0.55, cx, y + size * 0.55);
  grad.addColorStop(0, '#fff7e2');
  grad.addColorStop(0.55, '#f2d493');
  grad.addColorStop(1, '#cfa454');
  ctx.fillStyle = grad;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(safe, cx, y);
}

export function renderPostcardToCanvas(targetCanvas, snapshot, settings) {
  const aspect = settings.aspect === 'landscape' ? 'landscape' : 'portrait';
  const preset = CARD_PRESETS[aspect];
  const { width, height } = preset;

  if (targetCanvas.width !== width || targetCanvas.height !== height) {
    targetCanvas.width = width;
    targetCanvas.height = height;
  }

  const ctx = targetCanvas.getContext('2d', { alpha: false });

  // Velvety emerald-obsidian stationery gradient
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.36, 40, width * 0.5, height * 0.5, Math.max(width, height) * 0.78);
  bg.addColorStop(0, '#092219');
  bg.addColorStop(0.58, '#04120d');
  bg.addColorStop(1, '#020806');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative border sparkle flecks
  let seed = 202612;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 65; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 1 + rand() * 2.4;
    ctx.fillStyle = `rgba(243, 214, 152, ${0.08 + rand() * 0.22})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Double hairline stationery filigree border
  ctx.strokeStyle = 'rgba(226, 190, 118, 0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  ctx.strokeStyle = 'rgba(226, 190, 118, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  drawCornerOrnament(ctx, 56, 56, 1, 1);
  drawCornerOrnament(ctx, width - 56, 56, -1, 1);
  drawCornerOrnament(ctx, 56, height - 56, 1, -1);
  drawCornerOrnament(ctx, width - 56, height - 56, -1, -1);

  const recipient = (settings.recipient || '').trim();
  const headline = (settings.headline || 'Merry Christmas').trim();
  const signature = (settings.signature || '').trim();

  if (aspect === 'portrait') {
    ctx.fillStyle = 'rgba(232, 198, 128, 0.72)';
    ctx.font = `500 19px ${BODY_SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦   S E A S O N ’ S   G R E E T I N G S   ✦', width * 0.5, 82);

    drawFramedSnapshot(ctx, snapshot, 92, 114, 1016, 1020);

    const cx = width * 0.5;
    if (recipient) {
      ctx.fillStyle = 'rgba(241, 211, 146, 0.88)';
      ctx.font = `500 28px ${BODY_SERIF}`;
      ctx.fillText(recipient, cx, 1192);
    }

    drawHeadline(ctx, headline, cx, recipient ? 1262 : 1236, 940, 74);
    drawGoldDivider(ctx, cx, 1322, 190);

    ctx.fillStyle = 'rgba(244, 239, 229, 0.9)';
    ctx.font = `400 27px ${BODY_SERIF}`;
    const lines = wrapMultilineText(ctx, settings.message, 880, 3);
    const lineH = 44;
    const startY = lines.length <= 1 ? 1396 : 1378 - ((lines.length - 2) * lineH) * 0.45;
    lines.forEach((line, i) => {
      ctx.fillText(line, cx, startY + i * lineH);
    });

    if (signature) {
      ctx.fillStyle = 'rgba(218, 187, 126, 0.76)';
      ctx.font = `400 22px ${BODY_SERIF}`;
      ctx.fillText(signature, cx, 1508);
    }
  } else {
    drawFramedSnapshot(ctx, snapshot, 84, 88, 860, 1024);

    const cx = 1252;
    const colW = 470;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(232, 198, 128, 0.72)';
    ctx.font = `500 17px ${BODY_SERIF}`;
    ctx.fillText('✦   W I N T E R   G R E E T I N G   ✦', cx, 260);

    if (recipient) {
      ctx.fillStyle = 'rgba(241, 211, 146, 0.9)';
      ctx.font = `500 30px ${BODY_SERIF}`;
      ctx.fillText(recipient, cx, 368);
    }

    drawHeadline(ctx, headline, cx, 468, colW, 68);
    drawGoldDivider(ctx, cx, 558, 145);

    ctx.fillStyle = 'rgba(244, 239, 229, 0.9)';
    ctx.font = `400 27px ${BODY_SERIF}`;
    const lines = wrapMultilineText(ctx, settings.message, colW - 12, 5);
    const lineH = 50;
    const blockStart = 690 - ((lines.length - 1) * lineH) * 0.5;
    lines.forEach((line, i) => {
      ctx.fillText(line, cx, blockStart + i * lineH);
    });

    if (signature) {
      ctx.fillStyle = 'rgba(218, 187, 126, 0.78)';
      ctx.font = `400 22px ${BODY_SERIF}`;
      ctx.fillText(signature, cx, 934);
    }
  }
}

export function downloadPostcardPng(canvas, preferShare = false) {
  return new Promise((resolve, reject) => {
    const now = new Date();
    const stamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
      '-',
      String(now.getHours()).padStart(2, '0'),
      String(now.getMinutes()).padStart(2, '0'),
    ].join('');
    const filename = `圣诞贺卡-${stamp}.png`;

    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('导出 PNG 失败'));
        return;
      }

      if (preferShare && typeof File === 'function' && typeof navigator !== 'undefined' && navigator.share) {
        try {
          const file = new File([blob], filename, { type: 'image/png' });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: 'Noël 圣诞贺卡',
            });
            resolve({ filename, method: 'share' });
            return;
          }
        } catch (err) {
          if (err && err.name === 'AbortError') {
            resolve({ filename, method: 'cancelled' });
            return;
          }
          // Fall through cleanly to direct anchor download if share sheet fails
        }
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve({ filename, method: 'download' });
    }, 'image/png');
  });
}
