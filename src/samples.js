const ART_SIZE = 640;
const EXPORT_SCALE = 1.5;
const EXPORT_SIZE = Math.round(ART_SIZE * EXPORT_SCALE);

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawBokeh(ctx, count, seed, palette, rMin = 2, rMax = 28) {
  const rng = makeRng(seed);
  for (let i = 0; i < count; i++) {
    const x = rng() * ART_SIZE;
    const y = rng() * ART_SIZE;
    const r = rMin + Math.pow(rng(), 2.2) * (rMax - rMin);
    const color = palette[Math.floor(rng() * palette.length)];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.inner);
    g.addColorStop(0.55, color.mid);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSparkStar(ctx, x, y, outerR, color = '#fff1c7', alpha = 0.92) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR * 1.45);
  g.addColorStop(0, 'rgba(255, 241, 199, 0.72)');
  g.addColorStop(0.4, 'rgba(235, 193, 108, 0.22)');
  g.addColorStop(1, 'rgba(235, 193, 108, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  const spikes = 4;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? outerR : outerR * 0.14;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPineSilhouette(ctx, cx, baseY, height, width, color) {
  ctx.fillStyle = color;
  const layers = 5;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const topY = baseY - height * (1 - t * 0.56);
    const botY = baseY - height * (0.62 - t * 0.62);
    const halfW = width * (0.22 + t * 0.34);
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.quadraticCurveTo(cx + halfW * 0.45, (topY + botY) * 0.58, cx + halfW, botY);
    ctx.lineTo(cx - halfW, botY);
    ctx.quadraticCurveTo(cx - halfW * 0.45, (topY + botY) * 0.58, cx, topY);
    ctx.closePath();
    ctx.fill();
  }
}

function paintStarlight(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, ART_SIZE);
  bg.addColorStop(0, '#051812');
  bg.addColorStop(0.58, '#0c3527');
  bg.addColorStop(1, '#1d3c2b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

  const glow = ctx.createRadialGradient(320, 210, 12, 320, 220, 270);
  glow.addColorStop(0, 'rgba(255, 228, 160, 0.52)');
  glow.addColorStop(0.45, 'rgba(216, 170, 82, 0.16)');
  glow.addColorStop(1, 'rgba(10, 42, 31, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

  drawBokeh(ctx, 55, 101, [
    { inner: 'rgba(255,244,210,0.85)', mid: 'rgba(244,205,122,0.28)' },
    { inner: 'rgba(145,224,189,0.5)', mid: 'rgba(72,175,134,0.12)' },
  ], 1.5, 16);

  drawSparkStar(ctx, 320, 198, 72, '#fff4d4', 0.98);
  drawSparkStar(ctx, 215, 140, 22, '#f9e1a2', 0.78);
  drawSparkStar(ctx, 438, 152, 26, '#f9e1a2', 0.8);
  drawSparkStar(ctx, 412, 275, 18, '#fff4d4', 0.68);

  // Layered misty hills & pines
  ctx.fillStyle = '#072219';
  ctx.beginPath();
  ctx.moveTo(0, 495);
  ctx.quadraticCurveTo(190, 438, 360, 482);
  ctx.quadraticCurveTo(510, 515, 640, 466);
  ctx.lineTo(640, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  drawPineSilhouette(ctx, 118, 565, 210, 145, '#04150f');
  drawPineSilhouette(ctx, 215, 595, 165, 118, '#051a13');
  drawPineSilhouette(ctx, 505, 575, 235, 160, '#04150f');
  drawPineSilhouette(ctx, 415, 608, 148, 108, '#061f16');
  drawPineSilhouette(ctx, 320, 616, 178, 126, '#03110c');
}

function paintSnowPines(ctx) {
  const bg = ctx.createLinearGradient(0, 0, ART_SIZE, ART_SIZE);
  bg.addColorStop(0, '#09241c');
  bg.addColorStop(0.5, '#124234');
  bg.addColorStop(1, '#071b14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

  // Soft golden crescent moon
  const moonGlow = ctx.createRadialGradient(448, 158, 16, 448, 158, 150);
  moonGlow.addColorStop(0, 'rgba(255, 235, 182, 0.5)');
  moonGlow.addColorStop(1, 'rgba(255, 235, 182, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(448, 158, 150, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(448, 158, 46, 0, Math.PI * 2);
  ctx.fillStyle = '#fae7b6';
  ctx.fill();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.restore();

  ctx.fillStyle = '#0e362a';
  ctx.beginPath();
  ctx.arc(467, 146, 42, 0, Math.PI * 2);
  ctx.fill();

  // Snow slope
  const snow = ctx.createLinearGradient(0, 445, 0, 640);
  snow.addColorStop(0, 'rgba(232, 238, 228, 0.34)');
  snow.addColorStop(1, 'rgba(15, 48, 37, 0.85)');
  ctx.fillStyle = snow;
  ctx.beginPath();
  ctx.moveTo(0, 488);
  ctx.bezierCurveTo(180, 425, 420, 520, 640, 452);
  ctx.lineTo(640, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  drawPineSilhouette(ctx, 195, 562, 290, 210, '#072219');
  drawPineSilhouette(ctx, 355, 590, 230, 170, '#0a2d22');
  drawPineSilhouette(ctx, 82, 608, 195, 140, '#051912');

  // Subtle golden lights dotted on hero pine
  const lights = [
    [195, 326], [166, 385], [222, 396], [148, 446], [202, 456], [244, 466], [132, 512], [186, 518], [238, 522],
  ];
  lights.forEach(([lx, ly]) => drawSparkStar(ctx, lx, ly, 12, '#ffe9a8', 0.92));

  drawBokeh(ctx, 90, 202, [
    { inner: 'rgba(255,252,244,0.88)', mid: 'rgba(235,244,238,0.28)' },
    { inner: 'rgba(255,233,174,0.6)', mid: 'rgba(255,216,128,0.16)' },
  ], 1.5, 11);
}

function paintCandleWish(ctx) {
  const bg = ctx.createRadialGradient(320, 290, 20, 320, 320, 420);
  bg.addColorStop(0, '#4f3a18');
  bg.addColorStop(0.38, '#173628');
  bg.addColorStop(1, '#04120d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

  drawBokeh(ctx, 42, 303, [
    { inner: 'rgba(255,222,142,0.52)', mid: 'rgba(230,174,78,0.18)' },
    { inner: 'rgba(214,98,98,0.28)', mid: 'rgba(166,46,62,0.08)' },
  ], 10, 48);

  // Brass holder
  const plate = ctx.createLinearGradient(200, 525, 440, 525);
  plate.addColorStop(0, '#6e5120');
  plate.addColorStop(0.5, '#f0cc7b');
  plate.addColorStop(1, '#6a4c1d');
  ctx.fillStyle = plate;
  ctx.beginPath();
  ctx.ellipse(320, 535, 122, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ivory pillar candle
  const body = ctx.createLinearGradient(264, 340, 376, 340);
  body.addColorStop(0, '#c7b89c');
  body.addColorStop(0.45, '#f7efdf');
  body.addColorStop(0.82, '#e2d2b4');
  body.addColorStop(1, '#a99677');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(264, 328, 112, 204, [18, 18, 8, 8]);
  ctx.fill();

  const waxTop = ctx.createRadialGradient(320, 330, 4, 320, 330, 58);
  waxTop.addColorStop(0, '#fff4cf');
  waxTop.addColorStop(1, '#d7c39f');
  ctx.fillStyle = waxTop;
  ctx.beginPath();
  ctx.ellipse(320, 332, 56, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wick
  ctx.strokeStyle = '#332212';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(320, 330);
  ctx.lineTo(320, 304);
  ctx.stroke();

  // Flame halo
  const halo = ctx.createRadialGradient(320, 266, 8, 320, 266, 175);
  halo.addColorStop(0, 'rgba(255, 240, 184, 0.85)');
  halo.addColorStop(0.32, 'rgba(246, 192, 88, 0.36)');
  halo.addColorStop(1, 'rgba(246, 192, 88, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(320, 266, 175, 0, Math.PI * 2);
  ctx.fill();

  // Tear flame
  const flame = ctx.createLinearGradient(320, 206, 320, 308);
  flame.addColorStop(0, '#fffbe8');
  flame.addColorStop(0.55, '#ffd46e');
  flame.addColorStop(1, '#df842c');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(320, 204);
  ctx.bezierCurveTo(352, 246, 348, 298, 320, 307);
  ctx.bezierCurveTo(292, 298, 288, 246, 320, 204);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 253, 242, 0.92)';
  ctx.beginPath();
  ctx.ellipse(320, 274, 9, 20, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintGoldDust(ctx) {
  const bg = ctx.createLinearGradient(0, 0, ART_SIZE, ART_SIZE);
  bg.addColorStop(0, '#04140e');
  bg.addColorStop(0.5, '#0b3224');
  bg.addColorStop(1, '#04120c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

  // Flowing golden ribbon arc
  ctx.save();
  for (let band = 0; band < 3; band++) {
    ctx.strokeStyle =
      band === 1 ? 'rgba(255, 232, 166, 0.72)' : 'rgba(226, 180, 88, 0.24)';
    ctx.lineWidth = band === 1 ? 3 : 16 - band * 4;
    ctx.beginPath();
    for (let t = 0; t <= 1; t += 0.01) {
      const angle = t * Math.PI * 5.2;
      const radius = 26 + t * 205;
      const x = 320 + Math.cos(angle) * radius;
      const y = 112 + t * 435 + Math.sin(angle) * 26;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  const rng = makeRng(404);
  for (let i = 0; i < 240; i++) {
    const t = rng();
    const angle = t * Math.PI * 5.2 + (rng() - 0.5) * 0.45;
    const radius = 20 + t * 212 + (rng() - 0.5) * 28;
    const x = 320 + Math.cos(angle) * radius;
    const y = 112 + t * 435 + Math.sin(angle) * 28 + (rng() - 0.5) * 18;
    const r = 1.2 + rng() * 3.8;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(92, 212, 162, 0.72)' : 'rgba(255, 232, 165, 0.85)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSparkStar(ctx, 320, 108, 42, '#fff4d2', 0.96);
  drawBokeh(ctx, 26, 405, [
    { inner: 'rgba(255,227,150,0.42)', mid: 'rgba(230,180,82,0.12)' },
  ], 12, 38);
}

function paintFrostMandala(ctx) {
  const bg = ctx.createRadialGradient(320, 320, 20, 320, 320, 440);
  bg.addColorStop(0, '#124637');
  bg.addColorStop(0.55, '#08251c');
  bg.addColorStop(1, '#030f0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

  drawBokeh(ctx, 50, 505, [
    { inner: 'rgba(182, 238, 216, 0.4)', mid: 'rgba(98, 192, 158, 0.1)' },
    { inner: 'rgba(255, 233, 175, 0.55)', mid: 'rgba(232, 186, 94, 0.12)' },
  ], 4, 30);

  ctx.save();
  ctx.translate(320, 320);
  for (let arm = 0; arm < 6; arm++) {
    ctx.save();
    ctx.rotate((arm * Math.PI) / 3);
    ctx.strokeStyle = '#f5dea4';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -196);
    ctx.stroke();

    const branches = [
      [64, 34],
      [112, 52],
      [154, 32],
    ];
    branches.forEach(([dist, len]) => {
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, -dist);
      ctx.lineTo(-len * 0.78, -dist - len * 0.68);
      ctx.moveTo(0, -dist);
      ctx.lineTo(len * 0.78, -dist - len * 0.68);
      ctx.stroke();
    });

    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.arc(0, -206, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(245, 222, 164, 0.42)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 146, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  drawSparkStar(ctx, 320, 320, 44, '#fff6dc', 0.96);
}

function paintShootingStar(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, ART_SIZE);
  bg.addColorStop(0, '#030e0a');
  bg.addColorStop(0.52, '#0a2d22');
  bg.addColorStop(1, '#143b2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

  // Subtle aurora ribbon in jade & gold
  const aurora = ctx.createLinearGradient(60, 120, 580, 360);
  aurora.addColorStop(0, 'rgba(62, 198, 144, 0)');
  aurora.addColorStop(0.35, 'rgba(62, 198, 144, 0.24)');
  aurora.addColorStop(0.68, 'rgba(242, 202, 114, 0.22)');
  aurora.addColorStop(1, 'rgba(242, 202, 114, 0)');
  ctx.fillStyle = aurora;
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.bezierCurveTo(180, 145, 430, 345, 640, 160);
  ctx.lineTo(640, 295);
  ctx.bezierCurveTo(420, 440, 195, 275, 0, 395);
  ctx.closePath();
  ctx.fill();

  drawBokeh(ctx, 72, 606, [
    { inner: 'rgba(255,247,224,0.88)', mid: 'rgba(245,212,135,0.22)' },
  ], 1, 7);

  // Shooting star streak
  const trail = ctx.createLinearGradient(125, 165, 478, 292);
  trail.addColorStop(0, 'rgba(255, 240, 196, 0)');
  trail.addColorStop(0.75, 'rgba(255, 232, 168, 0.55)');
  trail.addColorStop(1, 'rgba(255, 250, 232, 0.98)');
  ctx.strokeStyle = trail;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(125, 165);
  ctx.lineTo(478, 292);
  ctx.stroke();
  drawSparkStar(ctx, 478, 292, 46, '#fff6dc', 0.98);

  // Ornamental gold horizon bauble glow reflection
  ctx.fillStyle = '#04140e';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.quadraticCurveTo(220, 465, 430, 512);
  ctx.quadraticCurveTo(560, 535, 640, 492);
  ctx.lineTo(640, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  const ridgeTrees = [
    [68, 565, 140, 96],
    [152, 578, 185, 126],
    [252, 595, 130, 88],
    [378, 600, 152, 102],
    [475, 588, 200, 132],
    [570, 572, 155, 104],
  ];
  ridgeTrees.forEach(([x, y, h, w]) => drawPineSilhouette(ctx, x, y, h, w, '#030e0a'));
}

const SAMPLE_DEFS = [
  {
    id: 'sample-starlight',
    title: '冬夜初星',
    note: '愿所有温柔的光，都恰好落在你肩上',
    date: '2026.12.20',
    paint: paintStarlight,
  },
  {
    id: 'sample-snow-pines',
    title: '松间落雪',
    note: '林深微寒，幸好今年也有暖意相伴',
    date: '2026.12.21',
    paint: paintSnowPines,
  },
  {
    id: 'sample-candle-wish',
    title: '烛火轻语',
    note: '把未说出口的小心愿，折进今夜微光里',
    date: '2026.12.22',
    paint: paintCandleWish,
  },
  {
    id: 'sample-gold-dust',
    title: '金尘漫舞',
    note: '平凡的日子串起来，便是闪闪发光的纪念',
    date: '2026.12.23',
    paint: paintGoldDust,
  },
  {
    id: 'sample-frost-mandala',
    title: '霜花如信',
    note: '每一片飘落的雪，都在替我问候你',
    date: '2026.12.24',
    paint: paintFrostMandala,
  },
  {
    id: 'sample-shooting-star',
    title: '岁暮长明',
    note: '圣诞快乐，愿新岁依旧并肩看星河',
    date: '2026.12.25',
    paint: paintShootingStar,
  },
];

export function createSamplePhotos() {
  const now = Date.now();
  return SAMPLE_DEFS.map((def, index) => {
    const canvas = document.createElement('canvas');
    canvas.width = EXPORT_SIZE;
    canvas.height = EXPORT_SIZE;
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.save();
    ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
    def.paint(ctx);
    ctx.restore();
    return {
      id: def.id,
      title: def.title,
      note: def.note,
      date: def.date,
      imageData: canvas.toDataURL('image/jpeg', 0.93),
      isSample: true,
      order: index,
      createdAt: now + index,
    };
  });
}
