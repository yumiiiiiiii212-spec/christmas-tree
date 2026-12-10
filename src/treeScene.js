import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { renderPolaroidBackCanvas, renderPolaroidCanvas } from './polaroidTexture.js';

const TREE_BASE_Y = -3.32;
const TREE_TOP_Y = 3.52;
const TREE_HEIGHT = TREE_TOP_Y - TREE_BASE_Y;
const TREE_MAX_RADIUS = 2.52;
const CARD_ASPECT = 540 / 668;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getTreeEnvelopeRadius(u, angle = 0) {
  const clamped = Math.max(0, Math.min(1, u));
  const taper = Math.pow(1 - clamped, 0.86) * TREE_MAX_RADIUS;
  const tierPos = (clamped * 8.2) % 1;
  const tierFlare = 1 + Math.pow(1 - tierPos, 1.35) * 0.24 * (1 - clamped * 0.45);
  const lobeFreq = 6 + Math.floor(clamped * 3);
  const lobe = 1 + Math.sin(angle * lobeFreq + clamped * 4.8) * 0.085;
  return taper * tierFlare * lobe;
}

function getSpiralPoint(u, radiusOffset = 0.14) {
  const turns = 4.9;
  const angle = u * Math.PI * 2 * turns - Math.PI * 0.35;
  const baseTaper = Math.pow(1 - u, 0.84) * (TREE_MAX_RADIUS + 0.16);
  const r = Math.max(0.05, baseTaper + radiusOffset * (1 - u * 0.65));
  const y = TREE_BASE_Y + 0.08 + u * (TREE_HEIGHT - 0.12);
  return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
}

function createSoftGlowTexture(innerRgba, midRgba, size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.28, midRgba);
  grad.addColorStop(0.65, 'rgba(218, 174, 86, 0.05)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrossFlareTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;

  const drawRay = (angle, length, thickness, alpha) => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-length, 0, length, 0);
    grad.addColorStop(0, 'rgba(255, 238, 190, 0)');
    grad.addColorStop(0.42, `rgba(255, 232, 168, ${alpha * 0.42})`);
    grad.addColorStop(0.5, `rgba(255, 250, 234, ${alpha})`);
    grad.addColorStop(0.58, `rgba(255, 232, 168, ${alpha * 0.42})`);
    grad.addColorStop(1, 'rgba(255, 238, 190, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, length, thickness, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, half * 0.94, 2.2, 0.92);
  drawRay(Math.PI / 2, half * 0.98, 2.4, 0.96);
  drawRay(Math.PI / 4, half * 0.48, 1.35, 0.5);
  drawRay(-Math.PI / 4, half * 0.48, 1.35, 0.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBethlehemStarGeometry() {
  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  // Faceted 8-point crown star elongated slightly on Y for luxury finial elegance
  const spikes = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const isVertical = i === 0 || i === 4;
    const isHorizontal = i === 2 || i === 6;
    const tipR = isVertical ? (i === 0 ? 0.52 : 0.44) : isHorizontal ? 0.37 : 0.23;
    const innerAngle = angle + Math.PI / 8;
    const innerR = 0.088;
    spikes.push({
      tip: [Math.sin(angle) * tipR, Math.cos(angle) * tipR, 0],
      valley: [Math.sin(innerAngle) * innerR, Math.cos(innerAngle) * innerR, 0],
    });
  }

  const frontApex = [0, 0, 0.115];
  const backApex = [0, 0, -0.115];

  for (let i = 0; i < 8; i++) {
    const prev = spikes[(i + 7) % 8];
    const curr = spikes[i];
    // Front facets
    pushTri(frontApex, curr.tip, curr.valley);
    pushTri(frontApex, prev.valley, curr.tip);
    // Back facets
    pushTri(backApex, curr.valley, curr.tip);
    pushTri(backApex, curr.tip, prev.valley);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createForestSilhouetteTexture(width = 1440, height = 360) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);

  const rng = createRng(882244);

  const drawRidge = (baseY, amp, freqA, freqB, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 8) {
      const t = (x / width) * Math.PI * 2;
      const y = baseY + Math.sin(t * freqA + 0.6) * amp + Math.cos(t * freqB + 1.9) * (amp * 0.52);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  };

  const drawPine = (cx, baseY, h, w, color) => {
    ctx.fillStyle = color;
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const frac = i / (tiers - 1);
      const topY = baseY - h * (1 - frac * 0.48);
      const botY = baseY - h * (0.58 - frac * 0.58);
      const hw = w * (0.24 + frac * 0.34);
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx + hw, botY);
      ctx.lineTo(cx - hw, botY);
      ctx.closePath();
      ctx.fill();
    }
  };

  // Far misty snow ridge & faint pine treeline
  drawRidge(height * 0.64, 24, 3, 7, 'rgba(9, 34, 25, 0.52)');
  for (let i = 0; i < 64; i++) {
    const x = rng() * width;
    const h = 38 + rng() * 58;
    const w = h * (0.52 + rng() * 0.22);
    const y = height * 0.68 + (rng() - 0.5) * 18;
    drawPine(x, y, h, w, 'rgba(7, 28, 21, 0.54)');
    if (x < 70) drawPine(x + width, y, h, w, 'rgba(7, 28, 21, 0.54)');
    if (x > width - 70) drawPine(x - width, y, h, w, 'rgba(7, 28, 21, 0.54)');
  }

  // Near darker pine treeline
  drawRidge(height * 0.74, 18, 4, 9, 'rgba(4, 18, 13, 0.84)');
  for (let i = 0; i < 82; i++) {
    const x = rng() * width;
    const h = 48 + rng() * 82;
    const w = h * (0.48 + rng() * 0.24);
    const y = height * 0.79 + (rng() - 0.5) * 16;
    drawPine(x, y, h, w, 'rgba(3, 14, 10, 0.9)');
    if (x < 90) drawPine(x + width, y, h, w, 'rgba(3, 14, 10, 0.9)');
    if (x > width - 90) drawPine(x - width, y, h, w, 'rgba(3, 14, 10, 0.9)');
  }

  // Soft horizon mist wash fading smoothly back to transparent at bottom edge
  const mist = ctx.createLinearGradient(0, height * 0.62, 0, height);
  mist.addColorStop(0, 'rgba(14, 52, 38, 0)');
  mist.addColorStop(0.45, 'rgba(6, 22, 16, 0.42)');
  mist.addColorStop(0.82, 'rgba(3, 12, 9, 0.72)');
  mist.addColorStop(1, 'rgba(3, 12, 9, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, height * 0.62, width, height * 0.38);

  // Feather the very bottom 14% alpha cleanly to zero so no cylinder rim is ever visible
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const fadeMask = ctx.createLinearGradient(0, 0, 0, height);
  fadeMask.addColorStop(0, 'rgba(255,255,255,1)');
  fadeMask.addColorStop(0.82, 'rgba(255,255,255,1)');
  fadeMask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fadeMask;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createCrescentMoonTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;

  // Soft champagne-ivory outer halo
  const halo = ctx.createRadialGradient(half, half, size * 0.08, half, half, half);
  halo.addColorStop(0, 'rgba(255, 238, 192, 0.36)');
  halo.addColorStop(0.45, 'rgba(232, 194, 114, 0.12)');
  halo.addColorStop(1, 'rgba(232, 194, 114, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Crisp glowing crescent punched on a tiny scratch canvas
  const moonC = document.createElement('canvas');
  moonC.width = size;
  moonC.height = size;
  const mctx = moonC.getContext('2d');
  const moonGrad = mctx.createRadialGradient(half - 10, half - 10, 4, half, half, size * 0.22);
  moonGrad.addColorStop(0, '#fff9e6');
  moonGrad.addColorStop(0.7, '#f5d996');
  moonGrad.addColorStop(1, '#d9b15e');
  mctx.fillStyle = moonGrad;
  mctx.beginPath();
  mctx.arc(half, half, size * 0.2, 0, Math.PI * 2);
  mctx.fill();

  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath();
  mctx.arc(half + size * 0.085, half - size * 0.045, size * 0.185, 0, Math.PI * 2);
  mctx.fill();

  ctx.drawImage(moonC, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getSnowGroundHeight(x, z) {
  const r = Math.hypot(x, z);
  // Wide soft pillowy rolling snowdrifts starting smoothly outside the cozy tree clearing
  const driftMask = THREE.MathUtils.smoothstep(r, 3.2, 13.5);
  const hills =
    Math.sin(x * 0.16 + 0.5) * Math.cos(z * 0.14 - 0.3) * 0.72 +
    Math.sin(x * 0.31 - z * 0.24) * 0.28 +
    Math.cos(r * 0.22 - 1.1) * 0.32;
  const micro = Math.sin(x * 1.15 + z * 0.85) * 0.022 + Math.cos(x * 0.72 - z * 1.32) * 0.018;
  const horizonLift = THREE.MathUtils.smoothstep(r, 12.0, 34.0) * 1.25;

  // Subtle cushioned mound directly under tree trunk
  const treeMound = Math.exp(-r * r * 0.48) * 0.1;

  return hills * driftMask + micro * (0.45 + driftMask * 0.9) + horizonLift + treeMound;
}

function createScallopedPineTreeGeometry() {
  // Merge 5 tiered drooping scalloped spruce bough layers into one shared unit-height (y: 0.45..4.15) geometry
  const tiers = [
    { yBase: 0.48, height: 1.32, radius: 1.18, lobes: 8, droop: 0.16, phase: 0.0 },
    { yBase: 1.18, height: 1.24, radius: 0.98, lobes: 7, droop: 0.15, phase: 0.55 },
    { yBase: 1.84, height: 1.12, radius: 0.78, lobes: 7, droop: 0.13, phase: 1.15 },
    { yBase: 2.44, height: 0.98, radius: 0.58, lobes: 6, droop: 0.11, phase: 1.8 },
    { yBase: 2.98, height: 0.84, radius: 0.37, lobes: 5, droop: 0.08, phase: 2.45 },
  ];

  const radialSegs = 24;
  const heightSegs = 5;
  const positions = [];
  const tipMasks = [];
  const layerMasks = [];
  const lobeMasks = [];
  const tierVs = [];
  const indices = [];
  let vertexOffset = 0;

  tiers.forEach((tier, tIdx) => {
    const layerNorm = tIdx / (tiers.length - 1);
    for (let iy = 0; iy <= heightSegs; iy++) {
      const v = iy / heightSegs; // 0 = wide bottom skirt, 1 = apex
      const taper = Math.pow(1 - v, 0.88);
      for (let ix = 0; ix <= radialSegs; ix++) {
        const u = ix / radialSegs;
        const theta = u * Math.PI * 2;
        const lobeWave = 0.5 + 0.5 * Math.cos(theta * tier.lobes + tier.phase);
        const subWave = 0.5 + 0.5 * Math.sin(theta * tier.lobes * 2.0 - tier.phase * 1.4);
        const flare = (1 - v) * (0.3 * lobeWave + 0.09 * subWave);
        const r = tier.radius * taper * (0.78 + flare);
        // Gentle bough droop where branch lobes protrude near the lower skirt
        const yDroop = Math.pow(1 - v, 1.7) * tier.droop * (0.42 + 0.58 * lobeWave);
        const y = tier.yBase + v * tier.height - yDroop;

        positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
        tipMasks.push((1 - v) * (0.55 + 0.45 * lobeWave));
        layerMasks.push(layerNorm * 0.5 + v * 0.5);
        lobeMasks.push(lobeWave * 0.78 + subWave * 0.22);
        tierVs.push(v);
      }
    }

    const stride = radialSegs + 1;
    for (let iy = 0; iy < heightSegs; iy++) {
      for (let ix = 0; ix < radialSegs; ix++) {
        const a = vertexOffset + iy * stride + ix;
        const b = vertexOffset + (iy + 1) * stride + ix;
        const c = vertexOffset + (iy + 1) * stride + (ix + 1);
        const d = vertexOffset + iy * stride + (ix + 1);
        indices.push(a, b, d, b, c, d);
      }
    }
    vertexOffset += (heightSegs + 1) * stride;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tipMasks, 1));
  geo.setAttribute('aLayer', new THREE.Float32BufferAttribute(layerMasks, 1));
  geo.setAttribute('aLobe', new THREE.Float32BufferAttribute(lobeMasks, 1));
  geo.setAttribute('aTierV', new THREE.Float32BufferAttribute(tierVs, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createContactShadowTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, size * 0.08, half, half, half);
  g.addColorStop(0, 'rgba(18, 38, 52, 0.58)');
  g.addColorStop(0.55, 'rgba(24, 48, 64, 0.28)');
  g.addColorStop(1, 'rgba(24, 48, 64, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTaperedSpiralGeometry(segments = 320, radialSegments = 8, radiusOffset = 0.13) {
  const samplePts = [];
  const controlCount = 72;
  for (let i = 0; i <= controlCount; i++) {
    samplePts.push(getSpiralPoint(i / controlCount, radiusOffset));
  }
  const curve = new THREE.CatmullRomCurve3(samplePts);
  const frames = curve.computeFrenetFrames(segments, false);

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const center = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const taperEnds = Math.sin(u * Math.PI);
    const radius = 0.008 + Math.pow(taperEnds, 0.72) * (0.026 * (1 - u * 0.42));

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      // Slight ribbon flattening
      const rx = radius * 1.35 * cosT;
      const ry = radius * 0.52 * sinT;
      const px = center.x + N.x * rx + B.x * ry;
      const py = center.y + N.y * rx + B.y * ry;
      const pz = center.z + N.z * rx + B.z * ry;
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  const ringStride = radialSegments + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

const MORPH_PARTICLE_VERTEX = /* glsl */ `
  attribute vec3 aTreePos;
  attribute vec3 aNebulaPos;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aKind;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSoftness;

  void main() {
    vec3 pos = mix(aTreePos, aNebulaPos, uMorph);

    // Sweeping vortex arc while morphing between Christmas tree and nebula ring
    float arc = sin(uMorph * 3.14159265);
    float swirlAngle = arc * (1.35 + aKind * 0.75 + length(pos.xz) * 0.11);
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
    pos.y += arc * sin(aPhase * 2.0) * 0.42;

    // Gentle living shimmer breath
    float breath = sin(uTime * (0.65 + aSpeed * 0.25) + aPhase);
    float swayAmp = mix(0.032, 0.095, uMorph);
    pos.y += breath * swayAmp;
    pos.x += cos(uTime * 0.45 + aPhase * 1.3) * swayAmp * 0.55;
    pos.z += sin(uTime * 0.42 + aPhase * 1.7) * swayAmp * 0.55;

    float twinkle = 0.58 + 0.42 * sin(uTime * (1.4 + aSpeed * 2.1) + aPhase * 3.7);
    // Boost peak champagne sparkles gently over the bloom threshold
    float sparkBoost = aKind > 1.5 ? mix(0.62, 1.36, pow(twinkle, 1.8)) : mix(0.76, 1.08, twinkle);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(1.8, -mvPosition.z);
    float sizePulse = aKind > 1.5 ? (0.78 + 0.36 * twinkle) : (0.9 + 0.16 * twinkle);
    gl_PointSize = clamp(aSize * sizePulse * uPixelRatio * (11.5 / dist), 1.4, 52.0);
    gl_Position = projectionMatrix * mvPosition;

    vColor = aColor * sparkBoost;
    vAlpha = aKind > 2.5
      ? mix(0.32, 0.18, uMorph) * (0.8 + 0.2 * twinkle)
      : mix(0.72, 1.0, twinkle);
    vSoftness = aKind > 2.5 ? 0.18 : 0.42;
  }
`;

const MORPH_PARTICLE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSoftness;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float radial = smoothstep(0.5, 0.0, d);
    float core = pow(radial, mix(2.7, 1.75, vSoftness));
    gl_FragColor = vec4(vColor, core * vAlpha);
  }
`;

export class ChristmasTreeScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.onSelectChange = callbacks.onSelectChange || (() => {});
    this.onHoverChange = callbacks.onHoverChange || (() => {});
    this.onUserInteract = callbacks.onUserInteract || (() => {});
    this.onInspectFocused = callbacks.onInspectFocused || (() => {});
    this.onGiftClick = callbacks.onGiftClick || (() => {});

    this.mode = 'tree'; // 'tree' | 'ring'
    this.morphValue = 0;
    this.targetMorph = 0;

    this.photos = [];
    this.cardEntries = new Map();
    this.pickableMeshes = [];
    this.pickableGiftMeshes = [];
    this.giftEntries = new Map();
    this.selectedId = null;
    this.hoveredId = null;
    this.activeGiftId = null;
    this.hoveredGiftId = null;
    this.syncVersion = 0;

    this.isDisposed = false;
    this.isCompactMobile = this.detectCompactMobile();
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.pointerDownPos = null;
    this.activePointers = new Set();
    this.hadMultiTouch = false;
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2(-99, -99);

    this.cameraGoalPos = null;
    this.cameraGoalTarget = null;
    this.savedOverview = null;
    this.tempVecA = new THREE.Vector3();
    this.tempVecB = new THREE.Vector3();
    this.tempQuat = new THREE.Quaternion();
    this.tempMat = new THREE.Matrix4();
    this.tempEuler = new THREE.Euler();
    this.tempScale = new THREE.Vector3();
    this.tempColor = new THREE.Color();

    this.initRenderer();
    this.initScene();
    this.initBackdrop();
    this.initDeepSkyDetails();
    this.initFoliageAndAura();
    this.initSpiralRibbon();
    this.initTopperStar();
    this.initOrnaments();
    this.initGroundHalo();
    this.initSnowGround();
    this.initSnowPines();
    this.initGiftBoxes();
    this.initSnowfall();
    this.initCardResources();
    this.bindEvents();

    this.applyDefaultCamera(true);
    this.animate();
  }

  detectCompactMobile() {
    const w = Math.min(window.innerWidth || 1280, window.screen?.width || window.innerWidth || 1280);
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return w <= 780 || (coarse && w <= 1024);
  }

  getTargetPixelRatio() {
    const cap = this.isCompactMobile ? 2.5 : 2;
    return Math.min(window.devicePixelRatio || 1, cap);
  }

  initRenderer() {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.pixelRatio = this.getTargetPixelRatio();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.maxAnisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy() || 1);

    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = this.isCompactMobile ? 0.78 : 1.0;
    this.controls.zoomSpeed = this.isCompactMobile ? 0.85 : 1.0;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 28;
    this.controls.minPolarAngle = Math.PI * 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.66;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.24;

    this.controls.addEventListener('start', () => {
      if (!this.selectedId) {
        this.cameraGoalPos = null;
        this.cameraGoalTarget = null;
      }
      this.onUserInteract();
    });

    this.scene = new THREE.Scene();

    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(width, height);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.5, 0.56, 0.96);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
  }

  initScene() {
    this.scene.background = new THREE.Color(0x020806);
    this.cardsGroup = new THREE.Group();
    this.scene.add(this.cardsGroup);
  }

  initBackdrop() {
    const skyGeo = new THREE.SphereGeometry(62, 40, 28);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uMorph;
        varying vec3 vDir;

        void main() {
          float y = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 abyss = vec3(0.0014, 0.0052, 0.0038);
          vec3 deepPine = vec3(0.0034, 0.0155, 0.0110);
          vec3 horizonMist = vec3(0.0068, 0.0275, 0.0195);
          vec3 warmHint = vec3(0.022, 0.024, 0.012);

          float horizonBand = exp(-pow((vDir.y + 0.14) * 3.1, 2.0));
          vec3 col = mix(abyss, deepPine, smoothstep(0.05, 0.42, y) * (1.0 - smoothstep(0.55, 0.96, y)));
          col = mix(col, horizonMist, horizonBand * 0.75);
          col += warmHint * exp(-pow((vDir.y + 0.22) * 4.5, 2.0)) * 0.45;

          // Flowing silk emerald & champagne-gold aurora ribbons (integer azimuth frequencies = 100% seamless)
          float az = atan(vDir.x, vDir.z);
          float bandEnv = smoothstep(0.02, 0.22, vDir.y) * (1.0 - smoothstep(0.36, 0.68, vDir.y));
          float waveA = sin(az * 2.0 + uTime * 0.12 + sin(az * 4.0 - uTime * 0.08) * 0.7);
          float curtainA = exp(-pow((vDir.y - (0.24 + waveA * 0.085)) * 7.8, 2.0));
          float shimmerA = 0.58 + 0.42 * sin(az * 9.0 + uTime * 0.28 + vDir.y * 6.0);

          float waveB = cos(az * 3.0 - uTime * 0.09 + sin(az * 2.0 + uTime * 0.06) * 0.65);
          float curtainB = exp(-pow((vDir.y - (0.31 + waveB * 0.075)) * 9.5, 2.0));
          float shimmerB = 0.55 + 0.45 * sin(az * 12.0 - uTime * 0.22);

          vec3 jadeAurora = vec3(0.015, 0.095, 0.068) * curtainA * shimmerA * bandEnv;
          vec3 goldAurora = vec3(0.078, 0.058, 0.022) * curtainB * shimmerB * bandEnv;
          float auroraScale = mix(1.0, 0.78, uMorph);
          col += (jadeAurora + goldAurora * 0.85) * auroraScale;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyMesh);
  }

  initDeepSkyDetails() {
    // 1. 360-degree distant misty snow-pine forest silhouette
    const forestTex = createForestSilhouetteTexture();
    const forestGeo = new THREE.CylinderGeometry(35, 35, 13.8, 56, 1, true);
    this.forestMat = new THREE.MeshBasicMaterial({
      map: forestTex,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      opacity: 0.92,
    });
    this.forestMesh = new THREE.Mesh(forestGeo, this.forestMat);
    this.forestMesh.position.y = -0.35;
    this.scene.add(this.forestMesh);

    // 2. Soft champagne crescent moon in the upper left-back night sky
    const moonTex = createCrescentMoonTexture(256);
    this.moonMat = new THREE.SpriteMaterial({
      map: moonTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
    });
    this.moonSprite = new THREE.Sprite(this.moonMat);
    this.moonSprite.position.set(-16.2, 9.8, -26.5);
    this.moonSprite.scale.set(4.5, 4.5, 1);
    this.scene.add(this.moonSprite);

    // 3. Deep multi-layer twinkling starfield filling wide & mobile sky flanks
    const starCount = this.isCompactMobile ? 520 : 920;
    const rng = createRng(19981225);
    const sPos = new Float32Array(starCount * 3);
    const sCol = new Float32Array(starCount * 3);
    const sSize = new Float32Array(starCount);
    const sPhase = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      const theta = rng() * Math.PI * 2;
      const y = -0.06 + Math.pow(rng(), 0.72) * 0.94;
      const horiz = Math.sqrt(Math.max(0.01, 1 - y * y));
      const r = 27 + rng() * 25;
      sPos[i3] = Math.cos(theta) * horiz * r;
      sPos[i3 + 1] = y * r - 1.5;
      sPos[i3 + 2] = Math.sin(theta) * horiz * r;

      const tint = rng();
      if (tint < 0.42) {
        // Warm champagne star
        sCol[i3] = 0.95;
        sCol[i3 + 1] = 0.82;
        sCol[i3 + 2] = 0.56;
      } else if (tint < 0.78) {
        // Crisp ivory star
        sCol[i3] = 0.85;
        sCol[i3 + 1] = 0.9;
        sCol[i3 + 2] = 0.86;
      } else {
        // Pale mint-emerald star
        sCol[i3] = 0.46;
        sCol[i3 + 1] = 0.82;
        sCol[i3 + 2] = 0.68;
      }
      sSize[i] = 1.6 + Math.pow(rng(), 2.2) * 4.4;
      sPhase[i] = rng() * Math.PI * 2;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));

    this.deepStarMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float twinkle = 0.48 + 0.52 * sin(uTime * 1.15 + aPhase * 4.2);
          gl_PointSize = clamp(aSize * (0.82 + 0.28 * twinkle) * uPixelRatio, 1.2, 10.0);
          vColor = aColor;
          vAlpha = 0.28 + 0.52 * twinkle;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = pow(smoothstep(0.5, 0.0, d), 2.1);
          gl_FragColor = vec4(vColor, core * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.deepStarPoints = new THREE.Points(starGeo, this.deepStarMat);
    this.deepStarPoints.frustumCulled = false;
    this.scene.add(this.deepStarPoints);

    // 4. Two occasional golden shooting stars gliding across the upper sky
    this.shootingStars = [];
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0, -1, 0, 0], 3),
    );
    streakGeo.setAttribute(
      'color',
      new THREE.Float32BufferAttribute([1.5, 1.32, 0.85, 0.0, 0.0, 0.0], 3),
    );
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(streakGeo, mat);
      line.visible = false;
      this.scene.add(line);
      this.shootingStars.push({
        line,
        mat,
        active: false,
        timer: 2.5 + i * 5.2,
        duration: 1.15,
        age: 0,
        start: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        speed: 18,
        length: 4.2,
      });
    }
  }

  initSnowGround() {
    const segs = this.isCompactMobile ? 72 : 112;
    const geo = new THREE.PlaneGeometry(76, 76, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getSnowGroundHeight(x, z));
    }
    geo.computeVertexNormals();

    this.snowGroundMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec2 xz = vWorldPos.xz;
          float r = length(xz);
          if (r > 36.5) discard;

          // Multi-scale wind-swept snowdrifts and soft powdery micro-grain
          float nLarge = vnoise(xz * 0.42);
          float nMed = vnoise(xz * 1.45 + vec2(2.3, -1.7));
          float nFine = vnoise(xz * 5.8 - vec2(4.1, 3.2));
          vec3 N = normalize(vNormalW + vec3(
            (nMed - 0.5) * 0.16 + (nFine - 0.5) * 0.08,
            0.0,
            (nLarge - 0.5) * 0.14 + (nFine - 0.5) * 0.08
          ));

          // Bright fairytale moonlit powdery snow kept neatly below bloom threshold (0.96)
          vec3 moonDir = normalize(vec3(-0.52, 0.68, -0.52));
          vec3 fillDir = normalize(vec3(0.35, 0.85, 0.42));
          float moonDiff = clamp(dot(N, moonDir) * 0.5 + 0.5, 0.0, 1.0);
          float fillDiff = clamp(dot(N, fillDir) * 0.5 + 0.5, 0.0, 1.0);

          vec3 snowShadow = vec3(0.11, 0.19, 0.25);
          vec3 snowMid = vec3(0.24, 0.33, 0.40);
          vec3 snowBright = vec3(0.37, 0.46, 0.53);
          vec3 col = mix(snowShadow, snowMid, smoothstep(0.22, 0.72, fillDiff));
          col = mix(col, snowBright, smoothstep(0.46, 0.92, moonDiff) * (0.55 + 0.45 * nLarge));
          // Powder sparkle pillow lift right across foreground drifts
          col += vec3(0.035, 0.042, 0.046) * (nFine - 0.45);

          // Warm golden champagne light pool spilled beneath the Christmas tree
          float treePool = exp(-r * r * 0.072);
          float treeCore = exp(-r * r * 0.24);
          col += vec3(0.34, 0.24, 0.09) * treePool;
          col += vec3(0.18, 0.13, 0.045) * treeCore;

          // Subtle recessed cool-blue contact shadows beneath the 4 tree-base gift boxes
          vec2 g0 = (xz - vec2(-2.02, 1.98));
          vec2 g1 = (xz - vec2(2.06, 1.85));
          vec2 g2 = (xz - vec2(2.22, -1.75));
          vec2 g3 = (xz - vec2(-2.18, -1.84));
          float giftAO =
            exp(-dot(g0, g0) * 4.2) +
            exp(-dot(g1, g1) * 4.8) +
            exp(-dot(g2, g2) * 4.8) +
            exp(-dot(g3, g3) * 4.4);
          col *= 1.0 - min(0.5, giftAO * 0.46);

          // Delicate twinkling diamond snow crystals across sunlit foreground snow
          vec2 cell = floor(xz * 10.5);
          float rnd = hash21(cell);
          if (rnd > 0.968 && r < 18.0) {
            vec2 local = fract(xz * 10.5) - 0.5;
            float dotMask = smoothstep(0.32, 0.0, length(local));
            float tw = pow(0.5 + 0.5 * sin(uTime * 2.4 + rnd * 90.0), 4.0);
            float nearFade = 1.0 - smoothstep(8.0, 18.0, r);
            col += vec3(0.75, 0.72, 0.58) * dotMask * tw * nearFade;
          }

          // Smooth twilight haze fading far snowfield effortlessly into the pine horizon
          vec3 fogCol = vec3(0.012, 0.036, 0.030);
          float fogFactor = smoothstep(11.5, 32.0, r);
          col = mix(col, fogCol, fogFactor);
          float edgeAlpha = 1.0 - smoothstep(24.0, 34.5, r);

          // Cap gentle snow radiance below bloom threshold so the bright snow stays silky textured
          col = min(col, vec3(0.88, 0.86, 0.82));
          gl_FragColor = vec4(col, edgeAlpha * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: true,
    });

    this.snowGroundMesh = new THREE.Mesh(geo, this.snowGroundMat);
    this.snowGroundMesh.position.y = TREE_BASE_Y - 0.16;
    this.snowGroundMesh.renderOrder = 0;
    this.scene.add(this.snowGroundMesh);
  }

  initSnowPines() {
    // Curated scenic amphitheater of snow-laden Nordic spruces framing wide desktop & 360° orbit views
    // while keeping the inner clearing (r < 7.5) wide open for the hero tree, gifts, and Polaroids.
    const placements = [
      // Hero mid-ground framing flanks — kept open directly behind x∈[-5.6, 5.6] so the glowing hero tree pops sharply
      [-6.8, -3.2, 0.94, 0.2],
      [-9.5, -1.6, 1.26, 1.3],
      [-11.8, -5.6, 1.48, 2.4],
      [-8.2, -8.2, 1.22, 0.85],
      [-6.6, -12.2, 1.36, 1.95],
      [6.9, -2.9, 0.98, 2.1],
      [9.8, -1.3, 1.34, 0.45],
      [12.2, -5.2, 1.54, 1.6],
      [8.5, -8.4, 1.2, 2.75],
      [6.8, -12.4, 1.4, 0.9],
      // Soft side wings for wide ultrawide framing and parallax while orbiting
      [-13.8, 2.8, 1.34, 0.7],
      [-10.4, 6.2, 0.94, 2.2],
      [13.6, 3.2, 1.28, 1.75],
      [10.8, 6.6, 0.88, 0.3],
      // Far perimeter ring framing left, right, and rear depth
      [-15.8, -9.8, 1.68, 1.1],
      [-10.6, -15.2, 1.64, 2.6],
      [-4.9, -18.5, 1.42, 0.4],
      [5.4, -18.2, 1.46, 2.05],
      [10.8, -15.0, 1.66, 1.85],
      [16.2, -9.2, 1.72, 2.9],
      [-6.8, 11.8, 1.14, 1.4],
      [7.4, 12.2, 1.18, 2.5],
      [-17.2, -2.4, 1.56, 0.5],
      [17.4, -1.9, 1.6, 2.15],
      [-15.2, 8.6, 1.44, 1.25],
      [15.4, 9.0, 1.48, 0.65],
    ];

    const active = this.isCompactMobile ? placements.slice(0, 18) : placements;
    const count = active.length;

    const foliageGeo = createScallopedPineTreeGeometry();
    const trunkGeo = new THREE.CylinderGeometry(0.065, 0.145, 0.86, 7);
    trunkGeo.translate(0, 0.43, 0);
    const shadowGeo = new THREE.PlaneGeometry(3.25, 3.25);
    shadowGeo.rotateX(-Math.PI / 2);

    this.snowPineMat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute float aTip;
        attribute float aLayer;
        attribute float aLobe;
        attribute float aTierV;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying vec3 vLocalPos;
        varying float vTip;
        varying float vLayer;
        varying float vLobe;
        varying float vTierV;
        void main() {
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          vLocalPos = position;
          vTip = aTip;
          vLayer = aLayer;
          vLobe = aLobe;
          vTierV = aTierV;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying vec3 vLocalPos;
        varying float vTip;
        varying float vLayer;
        varying float vLobe;
        varying float vTierV;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.12);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 N = normalize(vNormalW);
          float r = length(vWorldPos.xz);

          // Crisp organic snow-drift patches resting on protruding branch ridges & snowy crowns
          float needleGrain = hash21(floor(vLocalPos.xz * 22.0 + vLocalPos.y * 16.0));
          float clump = 0.5 + 0.5 * sin(vLocalPos.x * 7.4 + vLocalPos.y * 5.6) * cos(vLocalPos.z * 7.1 - vLocalPos.y * 4.9);

          // Concentrate snow on upper-facing drooping branch lobe crests; keep recesses and undersides rich Nordic pine green
          float midBandSnow = smoothstep(0.16, 0.58, vTierV) * (1.0 - smoothstep(0.76, 0.96, vTierV) * (1.0 - smoothstep(0.75, 0.98, vLayer)));
          float snowField = vLobe * 0.54 + midBandSnow * 0.34 + vLayer * 0.24 + clump * 0.22 + (needleGrain - 0.5) * 0.14;
          float snowMask = smoothstep(0.72, 0.96, snowField);

          // Sheltered underside shadow under each overhanging bough tier
          float tierAO = 0.44 + 0.56 * smoothstep(0.95, 0.28, vTierV) * (0.65 + 0.35 * vLobe);
          if (vLayer > 0.82) tierAO = max(tierAO, 0.78);

          vec3 moonDir = normalize(vec3(-0.52, 0.72, -0.48));
          float moonLit = clamp(dot(N, moonDir) * 0.5 + 0.5, 0.0, 1.0);

          // Deep lush Nordic emerald-spruce evergreen foliage peeking richly beneath snow blankets
          vec3 pineDeep = vec3(0.006, 0.028, 0.020);
          vec3 pineRich = vec3(0.018, 0.088, 0.058);
          vec3 pineCol = mix(pineDeep, pineRich, moonLit * (0.48 + 0.52 * vLayer) * (0.82 + 0.36 * needleGrain)) * tierAO;

          // Cool powdery moonlit snow cushions nestled along branch ridges
          vec3 snowShade = vec3(0.14, 0.23, 0.30);
          vec3 snowBright = vec3(0.42, 0.52, 0.59);
          vec3 snowCol = mix(snowShade, snowBright, smoothstep(0.2, 0.88, moonLit)) * (0.76 + 0.24 * tierAO);

          vec3 col = mix(pineCol, snowCol, snowMask);

          // Warm golden candlelight bounce radiating subtly from the central Christmas tree
          vec3 toCenter = normalize(vec3(-vWorldPos.x, 1.6 - vWorldPos.y, -vWorldPos.z));
          float centerFace = max(dot(N, toCenter), 0.0);
          float warmFalloff = exp(-r * r * 0.009);
          col += mix(vec3(0.08, 0.06, 0.02), vec3(0.28, 0.20, 0.075), snowMask) * centerFace * warmFalloff;

          // Smooth twilight haze dissolving far trees into the pine horizon
          vec3 fogCol = vec3(0.012, 0.036, 0.030);
          float fogFactor = smoothstep(13.0, 31.5, r);
          col = mix(col, fogCol, fogFactor);

          col = min(col, vec3(0.82, 0.80, 0.77));
          gl_FragColor = vec4(col, uOpacity);
        }
      `,
      transparent: true,
      depthWrite: true,
    });

    this.snowPineTrunkMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#231b15'),
      transparent: true,
      opacity: 1,
    });

    const shadowTex = createContactShadowTexture(128);
    this.snowPineShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });

    this.snowPinesGroup = new THREE.Group();
    const foliageMesh = new THREE.InstancedMesh(foliageGeo, this.snowPineMat, count);
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, this.snowPineTrunkMat, count);
    const shadowMesh = new THREE.InstancedMesh(shadowGeo, this.snowPineShadowMat, count);
    foliageMesh.frustumCulled = false;
    trunkMesh.frustumCulled = false;
    shadowMesh.frustumCulled = false;
    shadowMesh.renderOrder = 1;

    const baseFloorY = TREE_BASE_Y - 0.16;
    active.forEach(([x, z, scale, yaw], i) => {
      const groundY = baseFloorY + getSnowGroundHeight(x, z);
      const tiltX = Math.sin(yaw * 2.1) * 0.028;
      const tiltZ = Math.cos(yaw * 1.7) * 0.028;
      this.tempEuler.set(tiltX, yaw, tiltZ);
      this.tempQuat.setFromEuler(this.tempEuler);
      this.tempScale.set(scale * (0.94 + (i % 3) * 0.06), scale, scale * (0.94 + (i % 3) * 0.06));
      this.tempVecA.set(x, groundY - 0.14 * scale, z);
      this.tempMat.compose(this.tempVecA, this.tempQuat, this.tempScale);
      foliageMesh.setMatrixAt(i, this.tempMat);
      trunkMesh.setMatrixAt(i, this.tempMat);

      this.tempQuat.identity();
      this.tempScale.set(scale, 1, scale);
      this.tempVecA.set(x, groundY + 0.03, z);
      this.tempMat.compose(this.tempVecA, this.tempQuat, this.tempScale);
      shadowMesh.setMatrixAt(i, this.tempMat);
    });

    foliageMesh.instanceMatrix.needsUpdate = true;
    trunkMesh.instanceMatrix.needsUpdate = true;
    shadowMesh.instanceMatrix.needsUpdate = true;

    this.snowPinesGroup.add(shadowMesh, trunkMesh, foliageMesh);
    this.scene.add(this.snowPinesGroup);
  }

  initGiftBoxes() {
    // Soft ambient + key lights solely for satin gift boxes (MeshBasic/ShaderMaterial unaffected)
    this.giftHemiLight = new THREE.HemisphereLight(0xfff1d4, 0x0b2c20, 1.35);
    this.giftKeyLight = new THREE.DirectionalLight(0xffe7b8, 1.9);
    this.giftKeyLight.position.set(5, 9, 7);
    this.scene.add(this.giftHemiLight, this.giftKeyLight);

    this.giftsGroup = new THREE.Group();
    this.scene.add(this.giftsGroup);

    const glowTex = createSoftGlowTexture('rgba(255, 232, 166, 0.92)', 'rgba(232, 184, 88, 0.28)');
    const bowLoopGeo = new THREE.TorusGeometry(0.11, 0.026, 10, 22);
    const knotGeo = new THREE.SphereGeometry(0.042, 10, 10);

    const specs = [
      {
        id: 'gift-emerald',
        pos: [-2.02, TREE_BASE_Y - 0.14, 1.98],
        yaw: 0.44,
        size: [0.64, 0.5, 0.64],
        boxColor: 0x0e543c,
        ribbonColor: 0xe6be6c,
      },
      {
        id: 'gift-ruby',
        pos: [2.06, TREE_BASE_Y - 0.14, 1.85],
        yaw: -0.56,
        size: [0.58, 0.44, 0.58],
        boxColor: 0x7c1c2e,
        ribbonColor: 0xf1cc7f,
      },
      {
        id: 'gift-champagne',
        pos: [2.22, TREE_BASE_Y - 0.14, -1.75],
        yaw: -2.28,
        size: [0.56, 0.46, 0.56],
        boxColor: 0xb98d44,
        ribbonColor: 0x135940,
      },
      {
        id: 'gift-pine',
        pos: [-2.18, TREE_BASE_Y - 0.14, -1.84],
        yaw: 2.42,
        size: [0.6, 0.48, 0.6],
        boxColor: 0x134234,
        ribbonColor: 0xe6b97a,
      },
    ];

    specs.forEach((spec, idx) => {
      const [w, h, d] = spec.size;
      const root = new THREE.Group();
      root.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      root.rotation.y = spec.yaw;

      const boxMat = new THREE.MeshStandardMaterial({
        color: spec.boxColor,
        roughness: 0.42,
        metalness: 0.18,
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: spec.ribbonColor,
        roughness: 0.28,
        metalness: 0.58,
        emissive: new THREE.Color(spec.ribbonColor),
        emissiveIntensity: 0.16,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      body.position.y = h * 0.5;
      body.userData.giftId = spec.id;
      root.add(body);

      const bandW = w * 0.17;
      const bandA = new THREE.Mesh(new THREE.BoxGeometry(bandW, h + 0.008, d + 0.012), ribbonMat);
      bandA.position.y = h * 0.5;
      bandA.userData.giftId = spec.id;
      const bandB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, h + 0.008, bandW), ribbonMat);
      bandB.position.y = h * 0.5;
      bandB.userData.giftId = spec.id;
      root.add(bandA, bandB);

      // Hinged lid pivoting cleanly along the back top edge
      const lidH = h * 0.24;
      const lidW = w + 0.055;
      const lidD = d + 0.055;
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, h, -lidD * 0.5);

      const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(lidW, lidH, lidD), boxMat);
      lidMesh.position.set(0, lidH * 0.5 - 0.02, lidD * 0.5);
      lidMesh.userData.giftId = spec.id;
      lidPivot.add(lidMesh);

      const lidBandA = new THREE.Mesh(new THREE.BoxGeometry(bandW, lidH + 0.01, lidD + 0.01), ribbonMat);
      lidBandA.position.copy(lidMesh.position);
      lidBandA.userData.giftId = spec.id;
      const lidBandB = new THREE.Mesh(new THREE.BoxGeometry(lidW + 0.01, lidH + 0.01, bandW), ribbonMat);
      lidBandB.position.copy(lidMesh.position);
      lidBandB.userData.giftId = spec.id;
      lidPivot.add(lidBandA, lidBandB);

      // Sculpted double-loop bow sitting on top of the lid
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0, lidH - 0.005, lidD * 0.5);

      const loopL = new THREE.Mesh(bowLoopGeo, ribbonMat);
      loopL.position.set(-0.085, 0.045, 0);
      loopL.rotation.set(0.22, 0.25, 0.55);
      loopL.scale.set(1.05, 0.72, 0.9);
      loopL.userData.giftId = spec.id;

      const loopR = new THREE.Mesh(bowLoopGeo, ribbonMat);
      loopR.position.set(0.085, 0.045, 0);
      loopR.rotation.set(0.22, -0.25, -0.55);
      loopR.scale.set(1.05, 0.72, 0.9);
      loopR.userData.giftId = spec.id;

      const knot = new THREE.Mesh(knotGeo, ribbonMat);
      knot.position.set(0, 0.032, 0);
      knot.userData.giftId = spec.id;

      bowGroup.add(loopL, loopR, knot);
      lidPivot.add(bowGroup);
      root.add(lidPivot);

      // Warm golden aura rising softly from inside the gift box (brighter when packed with a surprise)
      const glowMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color(1.35, 1.08, 0.56),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.28,
      });
      const glowSprite = new THREE.Sprite(glowMat);
      glowSprite.position.set(0, h + 0.14, 0);
      glowSprite.scale.set(1.05, 1.05, 1);
      root.add(glowSprite);

      this.giftsGroup.add(root);
      this.pickableGiftMeshes.push(body, lidMesh, bandA, bandB, lidBandA, lidBandB);
      this.giftEntries.set(spec.id, {
        id: spec.id,
        root,
        lidPivot,
        ribbonMat,
        glowMat,
        glowSprite,
        baseY: spec.pos[1],
        hasContent: false,
        openAmount: 0,
        hoverAmount: 0,
        phase: idx * 1.65 + 0.4,
      });
    });
  }

  setGiftStates(gifts = []) {
    const filledSet = new Set(
      gifts.filter((g) => Boolean(g.imageData || g.title || g.message)).map((g) => g.id),
    );
    for (const [id, entry] of this.giftEntries.entries()) {
      entry.hasContent = filledSet.has(id);
    }
  }

  setActiveGift(id) {
    this.activeGiftId = id && this.giftEntries.has(id) ? id : null;
  }

  initFoliageAndAura() {
    const foliageCount = this.isCompactMobile ? 6400 : 10400;
    const auraCount = this.isCompactMobile ? 560 : 950;
    const sizeBoost = this.isCompactMobile ? 1.2 : 1.0;
    const total = foliageCount + auraCount;
    const rng = createRng(20261225);

    const treePos = new Float32Array(total * 3);
    const nebulaPos = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);
    const sizes = new Float32Array(total);
    const phases = new Float32Array(total);
    const speeds = new Float32Array(total);
    const kinds = new Float32Array(total);

    for (let i = 0; i < total; i++) {
      const i3 = i * 3;
      const isAura = i >= foliageCount;

      if (!isAura) {
        // Area-weighted height sampling so the lower wider tiers remain lush and dense
        const u = 1 - Math.sqrt(rng());
        const angle = rng() * Math.PI * 2;
        const maxR = getTreeEnvelopeRadius(u, angle);
        const isGoldTip = rng() < 0.145;
        const shellFrac = isGoldTip
          ? 0.8 + rng() * 0.23
          : 0.22 + 0.78 * Math.pow(rng(), 0.4);
        const r = maxR * shellFrac;
        const y = TREE_BASE_Y + u * TREE_HEIGHT + (rng() - 0.5) * 0.12;

        treePos[i3] = Math.cos(angle) * r;
        treePos[i3 + 1] = y;
        treePos[i3 + 2] = Math.sin(angle) * r;

        // Expansive swirling emerald-gold cosmic shell framing the photo carousel
        const nBand = rng();
        if (nBand < 0.62) {
          const na = rng() * Math.PI * 2;
          const nr = 3.2 + rng() * 6.8;
          const wave = Math.sin(na * 2.0 + nr * 0.45) * 0.72;
          nebulaPos[i3] = Math.cos(na) * nr;
          nebulaPos[i3 + 1] = (rng() - 0.5) * 2.35 + wave + (Math.abs(nr - 5.4) < 1.1 ? (rng() < 0.5 ? 1.35 : -1.35) : 0);
          nebulaPos[i3 + 2] = Math.sin(na) * nr;
        } else {
          const theta = rng() * Math.PI * 2;
          const phi = Math.acos(2 * rng() - 1);
          const nr = 6.2 + rng() * 6.2;
          nebulaPos[i3] = nr * Math.sin(phi) * Math.cos(theta);
          nebulaPos[i3 + 1] = nr * Math.cos(phi) * 0.58;
          nebulaPos[i3 + 2] = nr * Math.sin(phi) * Math.sin(theta);
        }

        if (isGoldTip) {
          const bright = rng() < 0.38;
          colors[i3] = bright ? 1.48 : 1.02;
          colors[i3 + 1] = bright ? 1.14 : 0.78;
          colors[i3 + 2] = bright ? 0.52 : 0.34;
          sizes[i] = (bright ? 5.6 + rng() * 4.4 : 3.4 + rng() * 3.2) * sizeBoost;
          kinds[i] = 2.0;
        } else {
          // Layered imperial emerald -> luminous malachite -> delicate frosted jade tips
          const edgeMix = Math.max(0, (shellFrac - 0.45) / 0.55);
          const heightMix = u * 0.36;
          const jade = Math.min(1, edgeMix * 0.72 + heightMix + rng() * 0.16);
          colors[i3] = 0.006 + jade * 0.044;
          colors[i3 + 1] = 0.088 + jade * 0.33;
          colors[i3 + 2] = 0.048 + jade * 0.185;
          sizes[i] = (2.6 + rng() * 4.1 * (0.7 + edgeMix * 0.44)) * sizeBoost;
          kinds[i] = 0.4 + edgeMix * 0.6;
        }
      } else {
        // Warm soft emerald & candlelight core mist deep within the tree trunk axis
        const u = Math.pow(rng(), 0.72);
        const angle = rng() * Math.PI * 2;
        const r = Math.pow(1 - u, 0.9) * TREE_MAX_RADIUS * (0.06 + rng() * 0.48);
        treePos[i3] = Math.cos(angle) * r;
        treePos[i3 + 1] = TREE_BASE_Y + 0.15 + u * (TREE_HEIGHT - 0.35);
        treePos[i3 + 2] = Math.sin(angle) * r;

        const na = rng() * Math.PI * 2;
        const nr = 1.6 + rng() * 7.4;
        nebulaPos[i3] = Math.cos(na) * nr;
        nebulaPos[i3 + 1] = (rng() - 0.5) * 3.1;
        nebulaPos[i3 + 2] = Math.sin(na) * nr;

        const warm = rng() < 0.46;
        if (warm) {
          colors[i3] = 0.42;
          colors[i3 + 1] = 0.3;
          colors[i3 + 2] = 0.11;
        } else {
          colors[i3] = 0.02;
          colors[i3 + 1] = 0.17;
          colors[i3 + 2] = 0.105;
        }
        sizes[i] = 14 + rng() * 20;
        kinds[i] = 3.0;
      }

      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.4 + rng() * 1.1;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(treePos.slice(), 3));
    geometry.setAttribute('aTreePos', new THREE.BufferAttribute(treePos, 3));
    geometry.setAttribute('aNebulaPos', new THREE.BufferAttribute(nebulaPos, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

    this.foliageMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
      },
      vertexShader: MORPH_PARTICLE_VERTEX,
      fragmentShader: MORPH_PARTICLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.foliagePoints = new THREE.Points(geometry, this.foliageMat);
    this.foliagePoints.frustumCulled = false;
    this.scene.add(this.foliagePoints);
  }

  initSpiralRibbon() {
    // Primary glowing gossamer golden ribbon filament
    const ribbonGeo = createTaperedSpiralGeometry(320, 8, 0.13);
    this.ribbonMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float endFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          float pulse = 0.72 + 0.56 * pow(0.5 + 0.5 * sin(vUv.x * 34.0 - uTime * 2.2), 2.4);
          float coreBand = 0.68 + 0.32 * sin(vUv.y * 6.2831853);
          vec3 gold = mix(vec3(0.95, 0.68, 0.25), vec3(1.58, 1.28, 0.68), clamp(pulse - 0.35, 0.0, 1.0));
          gl_FragColor = vec4(gold * coreBand, endFade * 0.66 * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.ribbonMesh = new THREE.Mesh(ribbonGeo, this.ribbonMat);
    this.scene.add(this.ribbonMesh);

    // Sparkling stardust dust enveloping the dual helix ribbon
    const dustCount = this.isCompactMobile ? 1500 : 2400;
    const dustSizeBoost = this.isCompactMobile ? 1.16 : 1.0;
    const rng = createRng(778899);
    const treePos = new Float32Array(dustCount * 3);
    const nebulaPos = new Float32Array(dustCount * 3);
    const colors = new Float32Array(dustCount * 3);
    const sizes = new Float32Array(dustCount);
    const phases = new Float32Array(dustCount);
    const speeds = new Float32Array(dustCount);
    const kinds = new Float32Array(dustCount);

    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      const isSecondary = i % 4 === 0;
      const u = Math.pow(rng(), 0.88);
      const basePt = getSpiralPoint(u, isSecondary ? 0.25 : 0.13);
      if (isSecondary) {
        const halfTurn = Math.PI;
        const cx = basePt.x * Math.cos(halfTurn) - basePt.z * Math.sin(halfTurn);
        const cz = basePt.x * Math.sin(halfTurn) + basePt.z * Math.cos(halfTurn);
        basePt.x = cx;
        basePt.z = cz;
      }

      const spread = (isSecondary ? 0.18 : 0.13) * (1 - u * 0.45);
      treePos[i3] = basePt.x + (rng() - 0.5) * spread * 2;
      treePos[i3 + 1] = basePt.y + (rng() - 0.5) * spread * 2.1;
      treePos[i3 + 2] = basePt.z + (rng() - 0.5) * spread * 2;

      // Morph into twin tilted celestial champagne orbital rings around the carousel
      const ringAngle = u * Math.PI * 2 * 3 + (rng() - 0.5) * 0.22;
      const tilt = isSecondary ? -0.26 : 0.24;
      const nr = (isSecondary ? 6.5 : 4.2) + (rng() - 0.5) * 0.52;
      const rx = Math.cos(ringAngle) * nr;
      const rz = Math.sin(ringAngle) * nr;
      const ry = Math.sin(ringAngle) * nr * Math.sin(tilt) + (rng() - 0.5) * 0.24;
      nebulaPos[i3] = rx;
      nebulaPos[i3 + 1] = ry + (isSecondary ? -0.35 : 0.35);
      nebulaPos[i3 + 2] = rz;

      const glint = rng() < 0.42;
      colors[i3] = glint ? 1.62 : 1.15;
      colors[i3 + 1] = glint ? 1.32 : 0.88;
      colors[i3 + 2] = glint ? 0.68 : 0.38;
      sizes[i] = (glint ? 5.2 + rng() * 4.2 : 2.6 + rng() * 2.8) * dustSizeBoost;
      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.7 + rng() * 1.4;
      kinds[i] = 2.0;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(treePos.slice(), 3));
    dustGeo.setAttribute('aTreePos', new THREE.BufferAttribute(treePos, 3));
    dustGeo.setAttribute('aNebulaPos', new THREE.BufferAttribute(nebulaPos, 3));
    dustGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    dustGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    dustGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    dustGeo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

    this.ribbonDustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
      },
      vertexShader: MORPH_PARTICLE_VERTEX,
      fragmentShader: MORPH_PARTICLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.ribbonDustPoints = new THREE.Points(dustGeo, this.ribbonDustMat);
    this.ribbonDustPoints.frustumCulled = false;
    this.scene.add(this.ribbonDustPoints);
  }

  initTopperStar() {
    this.starGroup = new THREE.Group();
    this.starGroup.position.set(0, TREE_TOP_Y + 0.36, 0);

    const starGeo = createBethlehemStarGeometry();
    this.starCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.92, 1.56, 0.88),
    });
    this.starMesh = new THREE.Mesh(starGeo, this.starCoreMat);
    this.starGroup.add(this.starMesh);

    const glowTex = createSoftGlowTexture('rgba(255, 244, 206, 0.92)', 'rgba(244, 198, 104, 0.34)');
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(1.25, 1.04, 0.62),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.starHalo = new THREE.Sprite(haloMat);
    this.starHalo.scale.set(2.35, 2.35, 1);
    this.starGroup.add(this.starHalo);

    const flareTex = createCrossFlareTexture();
    const flareMat = new THREE.SpriteMaterial({
      map: flareTex,
      color: new THREE.Color(1.38, 1.18, 0.78),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.9,
    });
    this.starFlare = new THREE.Sprite(flareMat);
    this.starFlare.scale.set(2.7, 2.9, 1);
    this.starGroup.add(this.starFlare);

    // Delicate orbit of micro sparks framing the topper star
    const sparkCount = 40;
    const rng = createRng(554433);
    const pos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const r = 0.42 + rng() * 0.52;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sparkMat = new THREE.PointsMaterial({
      map: glowTex,
      color: new THREE.Color(1.5, 1.24, 0.7),
      size: 0.14,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.82,
    });
    this.starSparks = new THREE.Points(sparkGeo, sparkMat);
    this.starGroup.add(this.starSparks);

    this.scene.add(this.starGroup);
  }

  initOrnaments() {
    const createBaubleMaterial = (baseHex, rimHex, specStrength) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBase: { value: new THREE.Color(baseHex) },
          uRim: { value: new THREE.Color(rimHex) },
          uSpec: { value: specStrength },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormalW;
          varying vec3 vViewDir;
          void main() {
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uBase;
          uniform vec3 uRim;
          uniform float uSpec;
          varying vec3 vNormalW;
          varying vec3 vViewDir;
          void main() {
            vec3 lightDir = normalize(vec3(0.45, 0.78, 0.42));
            float diff = 0.36 + 0.64 * max(dot(vNormalW, lightDir), 0.0);
            float fresnel = pow(1.0 - max(dot(vNormalW, vViewDir), 0.0), 2.3);
            vec3 halfVec = normalize(lightDir + vViewDir);
            float spec = pow(max(dot(vNormalW, halfVec), 0.0), 22.0) * uSpec;
            vec3 col = uBase * diff + uRim * fresnel * 0.92 + vec3(1.5, 1.28, 0.84) * spec;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });

    const sphereGeo = new THREE.SphereGeometry(1, 16, 14);
    const goldCount = 34;
    const rubyCount = 14;
    const total = goldCount + rubyCount;
    const rng = createRng(332211);

    this.goldOrnaments = [];
    this.rubyOrnaments = [];

    for (let i = 0; i < total; i++) {
      const t = (i + 0.45) / total;
      const u = 0.07 + (1 - Math.sqrt(1 - t * 0.92)) * 0.84;
      const angle = i * GOLDEN_ANGLE * 2.1 + 0.7;
      const r = getTreeEnvelopeRadius(u, angle) * (0.91 + rng() * 0.11);
      const y = TREE_BASE_Y + u * TREE_HEIGHT;

      const na = rng() * Math.PI * 2;
      const nr = 4.6 + rng() * 5.6;
      const item = {
        treePos: new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
        nebulaPos: new THREE.Vector3(Math.cos(na) * nr, (rng() - 0.5) * 3.8, Math.sin(na) * nr),
        scale: 0.062 + rng() * 0.044 * (1 - u * 0.35),
        phase: rng() * Math.PI * 2,
      };

      if (i % 3 === 0 && this.rubyOrnaments.length < rubyCount) {
        this.rubyOrnaments.push(item);
      } else if (this.goldOrnaments.length < goldCount) {
        this.goldOrnaments.push(item);
      } else {
        this.rubyOrnaments.push(item);
      }
    }

    this.goldBaubleMat = createBaubleMaterial('#c99a42', '#ffe39c', 1.18);
    this.rubyBaubleMat = createBaubleMaterial('#6b1420', '#de4f63', 0.95);

    this.goldBaubleMesh = new THREE.InstancedMesh(sphereGeo, this.goldBaubleMat, this.goldOrnaments.length);
    this.rubyBaubleMesh = new THREE.InstancedMesh(sphereGeo, this.rubyBaubleMat, this.rubyOrnaments.length);
    this.goldBaubleMesh.frustumCulled = false;
    this.rubyBaubleMesh.frustumCulled = false;

    this.scene.add(this.goldBaubleMesh);
    this.scene.add(this.rubyBaubleMesh);
  }

  initGroundHalo() {
    const planeGeo = new THREE.PlaneGeometry(10.5, 10.5);
    const haloTex = createSoftGlowTexture('rgba(220, 180, 96, 0.24)', 'rgba(32, 134, 95, 0.14)');
    this.groundPlaneMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.85,
    });
    this.groundPlane = new THREE.Mesh(planeGeo, this.groundPlaneMat);
    this.groundPlane.rotation.x = -Math.PI / 2;
    this.groundPlane.position.y = TREE_BASE_Y - 0.03;
    this.scene.add(this.groundPlane);

    const ringCount = 680;
    const rng = createRng(991122);
    const positions = new Float32Array(ringCount * 3);
    const colors = new Float32Array(ringCount * 3);
    for (let i = 0; i < ringCount; i++) {
      const i3 = i * 3;
      const angle = rng() * Math.PI * 2;
      const band = rng() < 0.55 ? 2.75 + (rng() - 0.5) * 0.45 : 1.1 + rng() * 3.2;
      positions[i3] = Math.cos(angle) * band;
      positions[i3 + 1] = TREE_BASE_Y - 0.02 + (rng() - 0.5) * 0.08;
      positions[i3 + 2] = Math.sin(angle) * band;
      const isGold = rng() < 0.6;
      colors[i3] = isGold ? 0.95 : 0.14;
      colors[i3 + 1] = isGold ? 0.74 : 0.48;
      colors[i3 + 2] = isGold ? 0.34 : 0.34;
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ringGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const dotTex = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 64);
    this.groundRingMat = new THREE.PointsMaterial({
      map: dotTex,
      size: 0.11,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.56,
    });
    this.groundRing = new THREE.Points(ringGeo, this.groundRingMat);
    this.scene.add(this.groundRing);
  }

  initSnowfall() {
    const count = this.isCompactMobile ? 260 : 420;
    const rng = createRng(606060);
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r = 1.2 + Math.sqrt(rng()) * 15;
      const a = rng() * Math.PI * 2;
      positions[i3] = Math.cos(a) * r;
      positions[i3 + 1] = (rng() - 0.5) * 14.5;
      positions[i3 + 2] = Math.sin(a) * r;
      speeds[i] = 0.24 + rng() * 0.44;
      phases[i] = rng() * Math.PI * 2;
      sizes[i] = 2.4 + Math.pow(rng(), 1.8) * 5.2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.snowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute float aSpeed;
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          float span = 14.5;
          p.y = mod(p.y - uTime * aSpeed + span * 0.5, span) - span * 0.5;
          p.x += sin(uTime * 0.42 + aPhase) * 0.42;
          p.z += cos(uTime * 0.36 + aPhase * 1.3) * 0.34;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = max(2.2, -mv.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (10.5 / dist), 1.4, 24.0);
          gl_Position = projectionMatrix * mv;
          float edgeY = smoothstep(7.25, 5.2, abs(p.y));
          vAlpha = edgeY * (0.28 + 0.22 * sin(uTime * 0.9 + aPhase));
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float alpha = pow(smoothstep(0.5, 0.0, d), 1.8) * vAlpha;
          gl_FragColor = vec4(0.86, 0.88, 0.84, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.snowPoints = new THREE.Points(geo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);

    // Soft foreground/flank bokeh snowfall layer for rich wide-screen depth of field
    const bokehCount = this.isCompactMobile ? 54 : 96;
    const bRng = createRng(414141);
    const bPos = new Float32Array(bokehCount * 3);
    const bSpeed = new Float32Array(bokehCount);
    const bPhase = new Float32Array(bokehCount);
    const bSize = new Float32Array(bokehCount);
    const bWarm = new Float32Array(bokehCount);

    for (let i = 0; i < bokehCount; i++) {
      const i3 = i * 3;
      const r = 4.6 + Math.sqrt(bRng()) * 14.5;
      const a = bRng() * Math.PI * 2;
      bPos[i3] = Math.cos(a) * r;
      bPos[i3 + 1] = (bRng() - 0.5) * 14.0;
      bPos[i3 + 2] = Math.sin(a) * r;
      bSpeed[i] = 0.14 + bRng() * 0.24;
      bPhase[i] = bRng() * Math.PI * 2;
      bSize[i] = 10.0 + Math.pow(bRng(), 1.4) * 18.0;
      bWarm[i] = bRng() < 0.45 ? 1.0 : 0.0;
    }

    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute('aSpeed', new THREE.BufferAttribute(bSpeed, 1));
    bGeo.setAttribute('aPhase', new THREE.BufferAttribute(bPhase, 1));
    bGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));
    bGeo.setAttribute('aWarm', new THREE.BufferAttribute(bWarm, 1));

    this.bokehSnowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute float aSpeed;
        attribute float aPhase;
        attribute float aSize;
        attribute float aWarm;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        varying float vWarm;
        void main() {
          vec3 p = position;
          float span = 14.0;
          p.y = mod(p.y - uTime * aSpeed + span * 0.5, span) - span * 0.5;
          p.x += sin(uTime * 0.28 + aPhase) * 0.65;
          p.z += cos(uTime * 0.24 + aPhase * 1.2) * 0.55;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = max(3.0, -mv.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (11.0 / dist), 4.0, 42.0);
          gl_Position = projectionMatrix * mv;
          float edgeY = smoothstep(7.0, 4.6, abs(p.y));
          vAlpha = edgeY * (0.09 + 0.07 * sin(uTime * 0.65 + aPhase));
          vWarm = aWarm;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vWarm;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float soft = pow(smoothstep(0.5, 0.06, d), 1.45);
          vec3 col = mix(vec3(0.76, 0.88, 0.82), vec3(0.96, 0.82, 0.48), vWarm);
          gl_FragColor = vec4(col, soft * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.bokehSnowPoints = new THREE.Points(bGeo, this.bokehSnowMat);
    this.bokehSnowPoints.frustumCulled = false;
    this.scene.add(this.bokehSnowPoints);
  }

  initCardResources() {
    this.cardFrontGeo = new THREE.PlaneGeometry(CARD_ASPECT, 1);
    this.cardBackGeo = new THREE.PlaneGeometry(CARD_ASPECT, 1);
    this.cardBodyGeo = new THREE.BoxGeometry(CARD_ASPECT + 0.018, 1.018, 0.014);
    this.cardClipGeo = new THREE.BoxGeometry(0.115, 0.068, 0.032);
    this.cardPinGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.085, 8);

    const backCanvas = renderPolaroidBackCanvas();
    this.cardBackTexture = new THREE.CanvasTexture(backCanvas);
    this.cardBackTexture.colorSpace = THREE.SRGBColorSpace;
    this.cardBackTexture.anisotropy = this.maxAnisotropy;

    this.cardBackMat = new THREE.MeshBasicMaterial({
      map: this.cardBackTexture,
      color: new THREE.Color(0.82, 0.82, 0.82),
    });
    this.cardRimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#6f582c'),
    });
    this.cardClipMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#b6924a'),
    });
  }

  getDefaultOverview(mode = this.mode) {
    const aspect = Math.max(0.4, this.camera.aspect || 1);
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) * 0.5);
    const hTan = tanHalfFov * aspect;

    if (mode === 'ring') {
      const ringRadius = this.getRingRadius(this.photos.length);
      const fitWidthDist = (ringRadius * 0.92) / hTan;
      const dist = Math.min(25.5, Math.max(ringRadius + 6.4, fitWidthDist));
      return {
        position: new THREE.Vector3(0, aspect < 0.72 ? 2.1 : 1.55, dist),
        target: new THREE.Vector3(0, -0.05, 0),
      };
    }

    const fitTreeWidthDist = 3.55 / hTan;
    const dist = Math.min(25.0, Math.max(14.45, fitTreeWidthDist));
    return {
      position: new THREE.Vector3(0, aspect < 0.72 ? 0.52 : 0.68, dist),
      target: new THREE.Vector3(0, -0.32, 0),
    };
  }

  applyDefaultCamera(immediate = false) {
    const { position, target } = this.getDefaultOverview(this.mode);
    if (immediate) {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
    } else {
      this.cameraGoalPos = position.clone();
      this.cameraGoalTarget = target.clone();
    }
  }

  getCardScale(count) {
    if (count <= 6) return 1.06;
    if (count <= 12) return 0.94;
    if (count <= 18) return 0.83;
    return 0.74;
  }

  getRingRadius(count) {
    return Math.min(6.45, Math.max(4.15, 2.95 + count * 0.155));
  }

  computeCardLayouts(photos) {
    const count = photos.length;
    const scale = this.getCardScale(count);
    const ringRadius = this.getRingRadius(count);

    photos.forEach((photo, index) => {
      const entry = this.cardEntries.get(photo.id);
      if (!entry) return;

      // Tree layout: sweep smoothly from lower bough skirt toward the golden crown
      const t = count === 1 ? 0.44 : (index + 0.48) / count;
      const u = 0.14 + (1 - Math.pow(1 - t, 0.72)) * 0.62;
      const angle =
        count <= 6
          ? (index / Math.max(1, count)) * Math.PI * 2 + 0.34
          : index * GOLDEN_ANGLE + 0.35;
      const envelope = getTreeEnvelopeRadius(u, angle);
      const r = Math.max(0.84, envelope + 0.44);
      const y = TREE_BASE_Y + u * TREE_HEIGHT;

      entry.treePos.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const outwardYaw = Math.atan2(entry.treePos.x, entry.treePos.z);
      const gentleTiltZ = ((index % 2 === 0 ? 1 : -1) * (0.045 + (index % 3) * 0.022));
      entry.treeEuler.set(-0.18, outwardYaw, gentleTiltZ, 'YXZ');
      entry.treeQuat.setFromEuler(entry.treeEuler);

      // Nebula photo ring layout: panoramic floating gallery around the equator
      const ringAngle = (index / Math.max(1, count)) * Math.PI * 2;
      const ry = count > 2 ? Math.sin(ringAngle * 2) * 0.26 : 0;
      entry.ringPos.set(Math.sin(ringAngle) * ringRadius, ry, Math.cos(ringAngle) * ringRadius);
      entry.ringEuler.set(-0.02, ringAngle, (index % 2 === 0 ? 1 : -1) * 0.025, 'YXZ');
      entry.ringQuat.setFromEuler(entry.ringEuler);

      entry.baseScale = scale;
      entry.phase = index * 1.17 + 0.4;
    });
  }

  getPhotoSignature(photo) {
    const imgKey = photo.imageData ? `${photo.imageData.length}:${photo.imageData.slice(-36)}` : '';
    return `${photo.title || ''}|${photo.note || ''}|${photo.date || ''}|${imgKey}`;
  }

  async setPhotos(photos) {
    this.photos = [...photos];
    const version = ++this.syncVersion;
    const incomingIds = new Set(photos.map((p) => p.id));

    // Dispose removed entries
    for (const [id, entry] of this.cardEntries.entries()) {
      if (!incomingIds.has(id)) {
        this.cardsGroup.remove(entry.group);
        entry.frontMat.dispose();
        if (entry.texture) entry.texture.dispose();
        this.cardEntries.delete(id);
      }
    }

    if (this.selectedId && !incomingIds.has(this.selectedId)) {
      this.clearSelection(false);
    }
    if (this.hoveredId && !incomingIds.has(this.hoveredId)) {
      this.hoveredId = null;
      this.container.style.cursor = 'grab';
      this.onHoverChange(null);
    }

    // Create missing entries or update stale textures in parallel
    const tasks = photos.map(async (photo) => {
      const signature = this.getPhotoSignature(photo);
      let entry = this.cardEntries.get(photo.id);
      const needsTexture = !entry || entry.signature !== signature;

      if (!entry) {
        const group = new THREE.Group();
        const frontMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.84, 0.83, 0.81),
        });
        const frontMesh = new THREE.Mesh(this.cardFrontGeo, frontMat);
        frontMesh.position.z = 0.0082;
        frontMesh.userData.photoId = photo.id;

        const backMesh = new THREE.Mesh(this.cardBackGeo, this.cardBackMat);
        backMesh.rotation.y = Math.PI;
        backMesh.position.z = -0.0082;
        backMesh.userData.photoId = photo.id;

        const bodyMesh = new THREE.Mesh(this.cardBodyGeo, this.cardRimMat);
        bodyMesh.userData.photoId = photo.id;

        const clipMesh = new THREE.Mesh(this.cardClipGeo, this.cardClipMat);
        clipMesh.position.set(0, 0.515, 0.004);

        const pinMesh = new THREE.Mesh(this.cardPinGeo, this.cardClipMat);
        pinMesh.position.set(0, 0.58, 0.0);

        group.add(bodyMesh, frontMesh, backMesh, clipMesh, pinMesh);
        this.cardsGroup.add(group);

        entry = {
          id: photo.id,
          signature: '',
          group,
          frontMesh,
          backMesh,
          bodyMesh,
          frontMat,
          texture: null,
          treePos: new THREE.Vector3(),
          ringPos: new THREE.Vector3(),
          treeEuler: new THREE.Euler(),
          ringEuler: new THREE.Euler(),
          treeQuat: new THREE.Quaternion(),
          ringQuat: new THREE.Quaternion(),
          baseScale: 1,
          currentScaleBoost: 1,
          currentBrightness: 0.84,
          phase: 0,
        };
        this.cardEntries.set(photo.id, entry);
      }

      if (needsTexture) {
        const canvas = await renderPolaroidCanvas(photo);
        if (this.isDisposed || version !== this.syncVersion || !this.cardEntries.has(photo.id)) {
          return;
        }
        const nextTex = new THREE.CanvasTexture(canvas);
        nextTex.colorSpace = THREE.SRGBColorSpace;
        nextTex.minFilter = THREE.LinearMipmapLinearFilter;
        nextTex.magFilter = THREE.LinearFilter;
        nextTex.generateMipmaps = true;
        nextTex.anisotropy = this.maxAnisotropy;
        nextTex.needsUpdate = true;
        if (entry.texture) entry.texture.dispose();
        entry.texture = nextTex;
        entry.frontMat.map = nextTex;
        entry.frontMat.needsUpdate = true;
        entry.signature = signature;
      }
    });

    this.computeCardLayouts(this.photos);
    this.rebuildPickables();

    await Promise.all(tasks);
    if (!this.isDisposed && this.selectedId) {
      this.updateFocusCameraGoal(this.selectedId);
    }
  }

  rebuildPickables() {
    this.pickableMeshes = [];
    for (const entry of this.cardEntries.values()) {
      this.pickableMeshes.push(entry.frontMesh, entry.backMesh);
    }
  }

  setMode(mode) {
    const next = mode === 'ring' ? 'ring' : 'tree';
    if (this.mode === next) return;
    this.mode = next;
    this.targetMorph = next === 'ring' ? 1 : 0;

    if (this.selectedId) {
      this.updateFocusCameraGoal(this.selectedId);
    } else {
      this.applyDefaultCamera(false);
    }
  }

  updateFocusCameraGoal(id) {
    const entry = this.cardEntries.get(id);
    if (!entry) return;

    const anchorPos = this.mode === 'ring' ? entry.ringPos : entry.treePos;
    const yaw = this.mode === 'ring' ? entry.ringEuler.y : entry.treeEuler.y;
    const focusQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0, 'YXZ'));
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(focusQuat).normalize();

    const focusedHeight = entry.baseScale * 1.12;
    const focusedWidth = focusedHeight * CARD_ASPECT;
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(0.42, this.camera.aspect || 1);
    const isNarrow = aspect < 0.72;
    const distByHeight = (focusedHeight * 0.5) / (Math.tan(vFovRad * 0.5) * (isNarrow ? 0.56 : 0.55));
    const distByWidth = (focusedWidth * 0.5) / (Math.tan(vFovRad * 0.5) * aspect * (isNarrow ? 0.85 : 0.72));
    const distance = Math.max(2.25, distByHeight, distByWidth);

    const cardCenter = anchorPos.clone().addScaledVector(forward, 0.42);
    this.cameraGoalTarget = cardCenter.clone().add(new THREE.Vector3(0, -focusedHeight * (isNarrow ? 0.14 : 0.12), 0));
    this.cameraGoalPos = this.cameraGoalTarget.clone().addScaledVector(forward, distance);
    this.controls.minDistance = 1.6;
  }

  focusPhoto(id) {
    if (!this.cardEntries.has(id)) return;
    if (!this.selectedId) {
      this.savedOverview = {
        position: this.camera.position.clone(),
        target: this.controls.target.clone(),
      };
    }
    this.selectedId = id;
    this.controls.autoRotate = false;
    this.updateFocusCameraGoal(id);
    this.onSelectChange(id);
  }

  clearSelection(restoreCamera = true) {
    if (!this.selectedId && !restoreCamera) return;
    const hadSelection = this.selectedId !== null;
    this.selectedId = null;
    this.controls.minDistance = 4.2;
    this.controls.autoRotate = true;

    if (restoreCamera) {
      if (this.savedOverview) {
        this.cameraGoalPos = this.savedOverview.position.clone();
        this.cameraGoalTarget = this.savedOverview.target.clone();
        this.savedOverview = null;
      } else {
        this.applyDefaultCamera(false);
      }
    }
    if (hadSelection) {
      this.onSelectChange(null);
    }
  }

  setAutoRotatePaused(paused) {
    this.externalPause = paused;
    this.controls.autoRotate = !paused && !this.selectedId;
  }

  bindEvents() {
    const dom = this.renderer.domElement;
    dom.style.cursor = 'grab';

    this.handleResize = () => {
      if (this.isDisposed) return;
      const width = Math.max(1, this.container.clientWidth || window.innerWidth);
      const height = Math.max(1, this.container.clientHeight || window.innerHeight);
      const prevAspect = this.camera.aspect;
      this.isCompactMobile = this.detectCompactMobile();
      this.pixelRatio = this.getTargetPixelRatio();

      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(width, height);
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(width, height);
      this.bloomPass.resolution.set(width, height);

      this.foliageMat.uniforms.uPixelRatio.value = this.pixelRatio;
      this.ribbonDustMat.uniforms.uPixelRatio.value = this.pixelRatio;
      this.snowMat.uniforms.uPixelRatio.value = this.pixelRatio;
      if (this.deepStarMat) this.deepStarMat.uniforms.uPixelRatio.value = this.pixelRatio;
      if (this.bokehSnowMat) this.bokehSnowMat.uniforms.uPixelRatio.value = this.pixelRatio;

      if (this.selectedId) {
        this.updateFocusCameraGoal(this.selectedId);
      } else if ((prevAspect < 1) !== (this.camera.aspect < 1)) {
        this.applyDefaultCamera(false);
      }
    };

    const updateNdc = (event) => {
      const rect = dom.getBoundingClientRect();
      this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    this.handlePointerDown = (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      this.activePointers.add(event.pointerId);
      if (this.activePointers.size > 1) {
        this.hadMultiTouch = true;
        this.pointerDownPos = null;
        return;
      }
      this.hadMultiTouch = false;
      this.pointerDownPos = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        type: event.pointerType,
      };
      if (event.pointerType === 'mouse' && !this.hoveredId) {
        dom.style.cursor = 'grabbing';
      }
    };

    this.handlePointerMove = (event) => {
      if (event.pointerType !== 'mouse') return;
      updateNdc(event);
      if (this.pointerDownPos) return;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const targets =
        this.mode === 'tree' && this.morphValue < 0.25
          ? [...this.pickableMeshes, ...this.pickableGiftMeshes]
          : this.pickableMeshes;
      const hits = this.raycaster.intersectObjects(targets, false);
      const hitData = hits.length > 0 ? hits[0].object.userData : null;
      const hitPhotoId = hitData?.photoId || null;
      const hitGiftId = hitData?.giftId || null;

      if (hitPhotoId !== this.hoveredId || hitGiftId !== this.hoveredGiftId) {
        this.hoveredId = hitPhotoId;
        this.hoveredGiftId = hitGiftId;
        dom.style.cursor = hitPhotoId || hitGiftId ? 'pointer' : 'grab';
        this.onHoverChange(hitPhotoId);
      }
    };

    this.handlePointerUp = (event) => {
      this.activePointers.delete(event.pointerId);
      const down = this.pointerDownPos;
      const wasMulti = this.hadMultiTouch;
      if (this.activePointers.size === 0) {
        this.pointerDownPos = null;
        this.hadMultiTouch = false;
      }
      if (!down || down.id !== event.pointerId || wasMulti) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      const tapTolerance = event.pointerType === 'touch' ? 12 : 6;
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      if (moved < tapTolerance) {
        updateNdc(event);
        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        const targets =
          this.mode === 'tree' && this.morphValue < 0.25
            ? [...this.pickableMeshes, ...this.pickableGiftMeshes]
            : this.pickableMeshes;
        const hits = this.raycaster.intersectObjects(targets, false);
        if (hits.length > 0) {
          const hitData = hits[0].object.userData;
          if (hitData?.photoId) {
            if (hitData.photoId === this.selectedId) {
              this.onInspectFocused(hitData.photoId);
            } else {
              this.focusPhoto(hitData.photoId);
            }
            this.onUserInteract();
          } else if (hitData?.giftId) {
            this.setActiveGift(hitData.giftId);
            this.onGiftClick(hitData.giftId);
            this.onUserInteract();
          }
        } else if (this.selectedId) {
          this.clearSelection(true);
        }
      }
      if (event.pointerType === 'mouse') {
        dom.style.cursor = this.hoveredId || this.hoveredGiftId ? 'pointer' : 'grab';
      }
    };

    this.handlePointerCancel = (event) => {
      this.activePointers.delete(event.pointerId);
      if (this.activePointers.size === 0) {
        this.pointerDownPos = null;
        this.hadMultiTouch = false;
      }
    };

    this.handlePointerLeave = (event) => {
      if (event.pointerType !== 'mouse') return;
      this.activePointers.delete(event.pointerId);
      this.pointerDownPos = null;
      if (this.hoveredId || this.hoveredGiftId) {
        this.hoveredId = null;
        this.hoveredGiftId = null;
        this.onHoverChange(null);
      }
      dom.style.cursor = 'grab';
    };

    window.addEventListener('resize', this.handleResize);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerCancel);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
  }

  updateOrnaments(mesh, list, easedMorph, time) {
    const arc = Math.sin(easedMorph * Math.PI);
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      this.tempVecA.lerpVectors(item.treePos, item.nebulaPos, easedMorph);
      if (arc > 0.001) {
        const angle = arc * 1.45;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const nx = this.tempVecA.x * c - this.tempVecA.z * s;
        const nz = this.tempVecA.x * s + this.tempVecA.z * c;
        this.tempVecA.x = nx;
        this.tempVecA.z = nz;
      }
      this.tempVecA.y += Math.sin(time * 0.9 + item.phase) * 0.032;
      const sc = item.scale * (1 - easedMorph * 0.34) * (0.94 + 0.08 * Math.sin(time * 1.8 + item.phase));
      this.tempScale.set(sc, sc, sc);
      this.tempQuat.identity();
      this.tempMat.compose(this.tempVecA, this.tempQuat, this.tempScale);
      mesh.setMatrixAt(i, this.tempMat);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  updateCards(easedMorph, time, dt) {
    const smooth = 1 - Math.exp(-dt * 8.5);
    const arc = Math.sin(easedMorph * Math.PI);

    for (const entry of this.cardEntries.values()) {
      const isSelected = entry.id === this.selectedId;
      const isHovered = entry.id === this.hoveredId && !isSelected;

      this.tempVecA.lerpVectors(entry.treePos, entry.ringPos, easedMorph);
      if (arc > 0.001) {
        const swirl = arc * 0.9;
        const c = Math.cos(swirl);
        const s = Math.sin(swirl);
        const nx = this.tempVecA.x * c - this.tempVecA.z * s;
        const nz = this.tempVecA.x * s + this.tempVecA.z * c;
        this.tempVecA.x = nx;
        this.tempVecA.z = nz;
      }

      if (isSelected) {
        const yaw = this.mode === 'ring' ? entry.ringEuler.y : entry.treeEuler.y;
        this.tempEuler.set(0, yaw, 0, 'YXZ');
        this.tempQuat.setFromEuler(this.tempEuler);
        this.tempVecB.set(0, 0, 1).applyQuaternion(this.tempQuat);
        this.tempVecA.addScaledVector(this.tempVecB, 0.42);
      } else {
        this.tempQuat.slerpQuaternions(entry.treeQuat, entry.ringQuat, easedMorph);
        // Whisper-soft floating breeze sway
        const swayZ = Math.sin(time * 0.95 + entry.phase) * 0.028;
        const swayX = Math.cos(time * 0.72 + entry.phase) * 0.018;
        const swayQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(swayX, 0, swayZ));
        this.tempQuat.multiply(swayQ);
        this.tempVecA.y += Math.sin(time * 0.85 + entry.phase) * 0.042;
        if (isHovered) {
          this.tempVecB.set(0, 0, 1).applyQuaternion(this.tempQuat);
          this.tempVecA.addScaledVector(this.tempVecB, 0.16);
        }
      }

      entry.group.position.copy(this.tempVecA);
      entry.group.quaternion.copy(this.tempQuat);

      const targetBoost = isSelected ? 1.12 : isHovered ? 1.08 : 1.0;
      entry.currentScaleBoost += (targetBoost - entry.currentScaleBoost) * smooth;
      const finalScale = entry.baseScale * entry.currentScaleBoost;
      entry.group.scale.setScalar(finalScale);

      // Keep brightness comfortably balanced under UnrealBloomPass threshold (0.96)
      // so Polaroid cardstock stays warm ivory and photos never blow out.
      const targetBright = isSelected ? 0.94 : this.selectedId ? 0.46 : isHovered ? 0.91 : 0.85;
      entry.currentBrightness += (targetBright - entry.currentBrightness) * smooth;
      this.tempColor.setRGB(
        entry.currentBrightness,
        entry.currentBrightness * 0.99,
        entry.currentBrightness * 0.96,
      );
      entry.frontMat.color.copy(this.tempColor);
    }
  }

  animate() {
    if (this.isDisposed) return;
    this.rafId = requestAnimationFrame(() => this.animate());

    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;
    const t = this.elapsed;

    // Smooth morph progress 0 (tree) <-> 1 (nebula photo ring)
    const morphStep = dt * 1.15;
    if (Math.abs(this.targetMorph - this.morphValue) <= morphStep) {
      this.morphValue = this.targetMorph;
    } else {
      this.morphValue += Math.sign(this.targetMorph - this.morphValue) * morphStep;
    }
    const easedMorph = easeInOutCubic(this.morphValue);

    this.foliageMat.uniforms.uTime.value = t;
    this.foliageMat.uniforms.uMorph.value = easedMorph;

    this.ribbonDustMat.uniforms.uTime.value = t;
    this.ribbonDustMat.uniforms.uMorph.value = easedMorph;

    this.ribbonMat.uniforms.uTime.value = t;
    this.ribbonMat.uniforms.uOpacity.value = Math.max(0, 1 - easedMorph * 1.55);
    this.ribbonMesh.scale.setScalar(1 + easedMorph * 0.6);
    this.ribbonMesh.rotation.y = easedMorph * 1.3;
    this.ribbonMesh.visible = this.ribbonMat.uniforms.uOpacity.value > 0.01;

    // Topper star hovers gracefully higher as a zenith north star in ring mode
    this.starGroup.position.y = THREE.MathUtils.lerp(TREE_TOP_Y + 0.36, 2.85, easedMorph) + Math.sin(t * 1.35) * 0.05;
    this.starGroup.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.72, easedMorph));
    this.starMesh.rotation.y = t * 0.55;
    const pulse = 1 + Math.sin(t * 2.4) * 0.08;
    this.starHalo.scale.set(2.3 * pulse, 2.3 * pulse, 1);
    this.starFlare.material.rotation = t * 0.14;
    this.starFlare.scale.set(2.65 * pulse, 2.85 * pulse, 1);
    this.starSparks.rotation.y = -t * 0.42;
    this.starSparks.rotation.x = Math.sin(t * 0.35) * 0.25;

    this.updateOrnaments(this.goldBaubleMesh, this.goldOrnaments, easedMorph, t);
    this.updateOrnaments(this.rubyBaubleMesh, this.rubyOrnaments, easedMorph, t);

    // Ground snowfield & ring gently dissipate when transforming into nebula ring
    const groundAlpha = Math.max(0, 1 - easedMorph * 1.25);
    this.groundPlaneMat.opacity = 0.22 * groundAlpha;
    this.groundRingMat.opacity = 0.68 * groundAlpha;
    this.groundRing.rotation.y = t * 0.06;
    this.groundPlane.visible = groundAlpha > 0.01;
    this.groundRing.visible = groundAlpha > 0.01;
    if (this.snowGroundMat) {
      this.snowGroundMat.uniforms.uTime.value = t;
      this.snowGroundMat.uniforms.uOpacity.value = groundAlpha;
      this.snowGroundMesh.visible = groundAlpha > 0.01;
    }
    if (this.snowPinesGroup) {
      const pineAlpha = Math.max(0, 1 - easedMorph * 1.4);
      this.snowPineMat.uniforms.uOpacity.value = pineAlpha;
      this.snowPineTrunkMat.opacity = pineAlpha;
      this.snowPineShadowMat.opacity = 0.85 * pineAlpha;
      this.snowPinesGroup.position.y = -easedMorph * 1.1;
      this.snowPinesGroup.visible = pineAlpha > 0.01;
    }

    this.snowMat.uniforms.uTime.value = t;
    if (this.skyMat) {
      this.skyMat.uniforms.uTime.value = t;
      this.skyMat.uniforms.uMorph.value = easedMorph;
    }
    if (this.deepStarMat) {
      this.deepStarMat.uniforms.uTime.value = t;
    }
    if (this.bokehSnowMat) {
      this.bokehSnowMat.uniforms.uTime.value = t;
    }
    if (this.forestMat) {
      const forestOpacity = 0.92 * Math.max(0, 1 - easedMorph * 1.15);
      this.forestMat.opacity = forestOpacity;
      this.forestMesh.visible = forestOpacity > 0.01;
    }
    if (this.moonMat) {
      this.moonMat.opacity = 0.82 * (1 - easedMorph * 0.45);
    }
    this.updateShootingStars(dt);
    this.updateGiftBoxes(easedMorph, t, dt);

    this.updateCards(easedMorph, t, dt);

    if (this.cameraGoalPos && this.cameraGoalTarget) {
      const camLerp = 1 - Math.exp(-dt * 5.8);
      this.camera.position.lerp(this.cameraGoalPos, camLerp);
      this.controls.target.lerp(this.cameraGoalTarget, camLerp);
      if (
        !this.selectedId &&
        this.camera.position.distanceTo(this.cameraGoalPos) < 0.03 &&
        this.controls.target.distanceTo(this.cameraGoalTarget) < 0.03
      ) {
        this.cameraGoalPos = null;
        this.cameraGoalTarget = null;
      }
    }

    this.controls.autoRotate =
      !this.externalPause &&
      !this.selectedId &&
      !this.hoveredId &&
      !this.hoveredGiftId &&
      !this.activeGiftId;
    this.controls.autoRotateSpeed = THREE.MathUtils.lerp(0.24, 0.1, easedMorph);
    this.controls.update();
    this.composer.render();
  }

  updateShootingStars(dt) {
    if (!this.shootingStars) return;
    for (const star of this.shootingStars) {
      if (!star.active) {
        star.timer -= dt;
        if (star.timer <= 0) {
          star.active = true;
          star.age = 0;
          star.duration = 0.95 + Math.random() * 0.55;
          star.speed = 16 + Math.random() * 10;
          star.length = 3.2 + Math.random() * 2.4;

          const az = (Math.random() - 0.5) * Math.PI * 1.7;
          const dist = 28 + Math.random() * 12;
          const startY = 8.5 + Math.random() * 9.5;
          star.start.set(Math.sin(az) * dist, startY, -Math.cos(az) * dist);
          const sideSign = Math.random() < 0.5 ? 1 : -1;
          star.dir.set(sideSign * (0.82 + Math.random() * 0.25), -(0.32 + Math.random() * 0.22), (Math.random() - 0.5) * 0.25).normalize();

          star.line.visible = true;
          star.line.position.copy(star.start);
          const target = star.start.clone().add(star.dir);
          star.line.lookAt(target);
          star.line.rotateY(-Math.PI * 0.5);
          star.line.scale.set(star.length, 1, 1);
        }
      } else {
        star.age += dt;
        const p = star.age / star.duration;
        if (p >= 1) {
          star.active = false;
          star.line.visible = false;
          star.mat.opacity = 0;
          star.timer = 6.5 + Math.random() * 8.5;
        } else {
          star.line.position.copy(star.start).addScaledVector(star.dir, star.age * star.speed);
          const fade = Math.sin(p * Math.PI);
          star.mat.opacity = fade * 0.78;
        }
      }
    }
  }

  updateGiftBoxes(easedMorph, time, dt) {
    if (!this.giftsGroup) return;
    const vis = Math.max(0, 1 - easedMorph * 1.65);
    this.giftsGroup.visible = vis > 0.01;
    if (!this.giftsGroup.visible) return;

    const smooth = 1 - Math.exp(-dt * 9.0);
    for (const entry of this.giftEntries.values()) {
      const isOpen = entry.id === this.activeGiftId;
      const isHover = entry.id === this.hoveredGiftId && !isOpen;

      const targetOpen = isOpen ? 1 : isHover ? 0.17 : 0;
      entry.openAmount += (targetOpen - entry.openAmount) * smooth;
      entry.lidPivot.rotation.x = -entry.openAmount * 1.18;

      const targetHover = isOpen ? 1 : isHover ? 0.75 : 0;
      entry.hoverAmount += (targetHover - entry.hoverAmount) * smooth;

      const floatY = entry.hoverAmount * 0.075 + Math.sin(time * 1.4 + entry.phase) * (entry.hasContent ? 0.015 : 0.005);
      entry.root.position.y = entry.baseY + floatY - easedMorph * 0.6;
      entry.root.scale.setScalar(vis * (1 + entry.hoverAmount * 0.055));

      const pulse = 0.78 + 0.22 * Math.sin(time * 2.2 + entry.phase);
      const baseGlow = entry.hasContent ? 0.64 : 0.24;
      entry.glowMat.opacity = (baseGlow * pulse + entry.hoverAmount * 0.25 + (isOpen ? 0.32 : 0)) * vis;
      const gs = (entry.hasContent ? 1.32 : 0.92) + entry.hoverAmount * 0.24 + (isOpen ? 0.4 : 0);
      entry.glowSprite.scale.set(gs, gs, 1);
      entry.ribbonMat.emissiveIntensity = (entry.hasContent ? 0.28 : 0.14) + entry.hoverAmount * 0.16;
    }
  }

  /**
   * Synchronously renders the current 3D view angle into a crisp offscreen canvas
   * sized for the requested postcard aperture, then restores live viewport dimensions.
   */
  captureFrame(width = 1040, height = 1120) {
    const prevW = Math.max(1, this.container.clientWidth || window.innerWidth);
    const prevH = Math.max(1, this.container.clientHeight || window.innerHeight);
    const prevRatio = this.pixelRatio;
    const prevAspect = this.camera.aspect;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(1);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
    this.foliageMat.uniforms.uPixelRatio.value = 1.35;
    this.ribbonDustMat.uniforms.uPixelRatio.value = 1.35;
    this.snowMat.uniforms.uPixelRatio.value = 1.35;
    if (this.deepStarMat) this.deepStarMat.uniforms.uPixelRatio.value = 1.35;
    if (this.bokehSnowMat) this.bokehSnowMat.uniforms.uPixelRatio.value = 1.35;

    this.composer.render();

    const snapshot = document.createElement('canvas');
    snapshot.width = width;
    snapshot.height = height;
    const ctx = snapshot.getContext('2d', { alpha: false });
    ctx.drawImage(this.renderer.domElement, 0, 0, width, height);

    // Restore viewport size cleanly
    this.camera.aspect = prevAspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(prevRatio);
    this.renderer.setSize(prevW, prevH, false);
    this.composer.setPixelRatio(prevRatio);
    this.composer.setSize(prevW, prevH);
    this.bloomPass.resolution.set(prevW, prevH);
    this.foliageMat.uniforms.uPixelRatio.value = prevRatio;
    this.ribbonDustMat.uniforms.uPixelRatio.value = prevRatio;
    this.snowMat.uniforms.uPixelRatio.value = prevRatio;
    if (this.deepStarMat) this.deepStarMat.uniforms.uPixelRatio.value = prevRatio;
    if (this.bokehSnowMat) this.bokehSnowMat.uniforms.uPixelRatio.value = prevRatio;
    this.composer.render();

    return snapshot;
  }

  dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.handleResize);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerCancel);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    this.controls.dispose();
    for (const entry of this.cardEntries.values()) {
      entry.frontMat.dispose();
      if (entry.texture) entry.texture.dispose();
    }
    this.cardEntries.clear();
    this.cardFrontGeo.dispose();
    this.cardBackGeo.dispose();
    this.cardBodyGeo.dispose();
    this.cardClipGeo.dispose();
    this.cardPinGeo.dispose();
    this.cardBackTexture.dispose();
    this.cardBackMat.dispose();
    this.cardRimMat.dispose();
    this.cardClipMat.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    dom.remove();
  }
}
