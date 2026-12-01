import * as THREE from 'three';

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise2(x * freq + i * 13.7, y * freq - i * 9.3);
    freq *= 2.05;
    amp *= 0.5;
  }
  return v;
}

export interface ObsidianPillarTextures {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

/**
 * Generates deep volcanic obsidian/basalt surface textures plus an engraved geometric
 * glyph track along the front-facing UV band (u in [0.38, 0.62]) and thin amber
 * emissive channels inside fracture bevels and selected cracks.
 */
export function generateObsidianPillarTextures(
  maxAnisotropy: number
): ObsidianPillarTextures {
  const w = 512;
  const h = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(w, h);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(w, h);

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = w;
  emissiveCanvas.height = h;
  const eCtx = emissiveCanvas.getContext('2d')!;

  // 1. Deep charcoal volcanic basalt + stratified obsidian fractures
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;

      const grain = fbm2(u * 16, v * 34, 4);
      const strata = fbm2(u * 6, v * 52, 3);
      const ridge = 1 - Math.abs(fbm2(u * 10 + strata * 0.45, v * 22, 4) * 2 - 1);
      const crackMask = Math.pow(Math.max(0, ridge - 0.74) / 0.26, 2.4);

      const frontDist = Math.abs(u - 0.5);
      const isFrontPanel =
        frontDist < 0.12 ? 1 - Math.max(0, (frontDist - 0.08) / 0.04) : 0;

      // Dark volcanic obsidian palette (keeps stone rich charcoal-black rather than mid-grey)
      const baseLum = 10 + grain * 13 + strata * 8 - crackMask * 9;
      const warmMineral = Math.max(0, strata - 0.6) * 20;

      aImg.data[idx] = Math.min(255, Math.max(5, Math.round(baseLum + warmMineral * 0.75)));
      aImg.data[idx + 1] = Math.min(255, Math.max(5, Math.round(baseLum + warmMineral * 0.45)));
      aImg.data[idx + 2] = Math.min(255, Math.max(6, Math.round(baseLum + 2)));
      aImg.data[idx + 3] = 255;

      const bumpVal = Math.min(
        255,
        Math.max(0, Math.round((grain * 0.52 + strata * 0.48) * 205 - crackMask * 125))
      );
      bImg.data[idx] = bumpVal;
      bImg.data[idx + 1] = bumpVal;
      bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;

      const roughRaw = 148 + grain * 72 - isFrontPanel * 26 - (ridge > 0.64 ? 40 : 0);
      const roughVal = Math.min(255, Math.max(72, Math.round(roughRaw)));
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // 2. Engraved geometric markings & fine amber emissive fracture seams
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const carvedDark = 'rgba(6, 7, 9, 0.95)';

  const drawEngravedLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    widthPx: number,
    glowAlpha = 0.85
  ) => {
    bCtx.strokeStyle = carvedDark;
    bCtx.lineWidth = widthPx + 1.4;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    aCtx.strokeStyle = 'rgba(184, 126, 62, 0.78)';
    aCtx.lineWidth = widthPx;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    eCtx.strokeStyle = `rgba(232, 148, 54, ${glowAlpha})`;
    eCtx.lineWidth = widthPx;
    eCtx.beginPath();
    eCtx.moveTo(x1, y1);
    eCtx.lineTo(x2, y2);
    eCtx.stroke();
  };

  const drawEngravedCircle = (
    x: number,
    y: number,
    radius: number,
    widthPx: number,
    glowAlpha = 0.9
  ) => {
    bCtx.strokeStyle = carvedDark;
    bCtx.lineWidth = widthPx + 1.4;
    bCtx.beginPath();
    bCtx.arc(x, y, radius, 0, Math.PI * 2);
    bCtx.stroke();

    aCtx.strokeStyle = 'rgba(192, 132, 66, 0.8)';
    aCtx.lineWidth = widthPx;
    aCtx.beginPath();
    aCtx.arc(x, y, radius, 0, Math.PI * 2);
    aCtx.stroke();

    eCtx.strokeStyle = `rgba(238, 152, 58, ${glowAlpha})`;
    eCtx.lineWidth = widthPx;
    eCtx.beginPath();
    eCtx.arc(x, y, radius, 0, Math.PI * 2);
    eCtx.stroke();
  };

  // Dressed front panel boundary channels
  drawEngravedLine(cx - 22, h * 0.08, cx - 22, h * 0.91, 1.3, 0.58);
  drawEngravedLine(cx + 22, h * 0.08, cx + 22, h * 0.91, 1.3, 0.58);

  // Diagonal bevel shoulder fracture seams (matches glowing gold edges on reference pillars)
  drawEngravedLine(cx - 22, h * 0.16, cx - 44, h * 0.25, 1.6, 0.88);
  drawEngravedLine(cx - 44, h * 0.25, cx - 41, h * 0.48, 1.4, 0.78);
  drawEngravedLine(cx - 41, h * 0.48, cx - 48, h * 0.64, 1.7, 0.92);
  drawEngravedLine(cx - 48, h * 0.64, cx - 24, h * 0.83, 1.5, 0.82);

  drawEngravedLine(cx + 22, h * 0.18, cx + 45, h * 0.28, 1.6, 0.88);
  drawEngravedLine(cx + 45, h * 0.28, cx + 42, h * 0.54, 1.4, 0.78);
  drawEngravedLine(cx + 42, h * 0.54, cx + 47, h * 0.70, 1.7, 0.92);
  drawEngravedLine(cx + 47, h * 0.70, cx + 24, h * 0.85, 1.5, 0.82);

  // Central spine axis & celestial glyph nodes
  drawEngravedLine(cx, h * 0.09, cx, h * 0.90, 1.4, 0.78);

  const circleNodes = [0.14, 0.26, 0.43, 0.50, 0.62, 0.76, 0.84];
  circleNodes.forEach((ny, idx) => {
    const rad = idx === 2 || idx === 3 ? 13 : idx === 1 || idx === 5 ? 9 : 6;
    drawEngravedCircle(cx, h * ny, rad, 1.5, 0.9);
    if (idx === 2) {
      drawEngravedCircle(cx, h * ny, 4.5, 1.1, 0.65);
    }
  });

  // Geometric triangles & cross-ticks
  const triPositions = [0.20, 0.34, 0.56, 0.69, 0.80];
  triPositions.forEach((ny, i) => {
    const py = h * ny;
    const dir = i % 2 === 0 ? -1 : 1;
    drawEngravedLine(cx, py - 8 * dir, cx - 8, py + 6 * dir, 1.3, 0.82);
    drawEngravedLine(cx - 8, py + 6 * dir, cx + 8, py + 6 * dir, 1.3, 0.82);
    drawEngravedLine(cx + 8, py + 6 * dir, cx, py - 8 * dir, 1.3, 0.82);
  });

  for (let i = 0; i < 20; i++) {
    const py = h * (0.12 + i * 0.039);
    const half = i % 3 === 0 ? 14 : 7;
    drawEngravedLine(cx - half, py, cx + half, py, 1.0, 0.5);
  }

  // Hairline jagged amber veins inside side-rock volcanic crevices
  eCtx.strokeStyle = 'rgba(215, 132, 46, 0.52)';
  eCtx.lineWidth = 1.0;
  const crackPaths = [
    [
      [0.24, 0.21],
      [0.29, 0.29],
      [0.25, 0.37],
      [0.31, 0.46],
    ],
    [
      [0.75, 0.23],
      [0.70, 0.32],
      [0.74, 0.42],
      [0.69, 0.53],
    ],
    [
      [0.26, 0.56],
      [0.32, 0.64],
      [0.27, 0.74],
      [0.33, 0.81],
    ],
    [
      [0.74, 0.59],
      [0.69, 0.68],
      [0.73, 0.77],
      [0.67, 0.84],
    ],
  ];
  crackPaths.forEach((pts) => {
    eCtx.beginPath();
    eCtx.moveTo(w * pts[0][0], h * pts[0][1]);
    for (let k = 1; k < pts.length; k++) {
      eCtx.lineTo(w * pts[k][0], h * pts[k][1]);
    }
    eCtx.stroke();
  });

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  return { albedoMap, bumpMap, roughnessMap, emissiveMap };
}

export interface BronzeRingTextures {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates aged dark bronze / gunmetal textures with engraved orbital glyph markings
 * and degree tick calibrations along the ring circumference.
 */
export function generateBronzeRingTextures(
  maxAnisotropy: number
): BronzeRingTextures {
  const w = 1024;
  const h = 128;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(w, h);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;
      const brush = noise2(u * 180, v * 18) * 0.5 + noise2(u * 40, v * 8) * 0.5;
      const patina = fbm2(u * 12, v * 6, 3);

      const r = 64 + brush * 30 - patina * 22;
      const g = 52 + brush * 24 - patina * 18;
      const b = 42 + brush * 18 - patina * 12;

      aImg.data[idx] = Math.round(r);
      aImg.data[idx + 1] = Math.round(g);
      aImg.data[idx + 2] = Math.round(b);
      aImg.data[idx + 3] = 255;

      const bump = Math.round(115 + brush * 50);
      bImg.data[idx] = bump;
      bImg.data[idx + 1] = bump;
      bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;

      const rough = Math.round(86 + patina * 72 + brush * 26);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  bCtx.strokeStyle = 'rgba(18, 18, 18, 0.9)';
  aCtx.strokeStyle = 'rgba(28, 22, 16, 0.85)';

  [h * 0.24, h * 0.76].forEach((gy) => {
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, gy);
    bCtx.lineTo(w, gy);
    bCtx.stroke();

    aCtx.lineWidth = 1.5;
    aCtx.beginPath();
    aCtx.moveTo(0, gy);
    aCtx.lineTo(w, gy);
    aCtx.stroke();
  });

  for (let i = 0; i < 64; i++) {
    const px = (i / 64) * w;
    const isMajor = i % 4 === 0;
    const tickH = isMajor ? 16 : 8;
    bCtx.lineWidth = isMajor ? 2 : 1;
    bCtx.beginPath();
    bCtx.moveTo(px, h * 0.5 - tickH);
    bCtx.lineTo(px, h * 0.5 + tickH);
    bCtx.stroke();

    aCtx.lineWidth = isMajor ? 1.5 : 1;
    aCtx.beginPath();
    aCtx.moveTo(px, h * 0.5 - tickH);
    aCtx.lineTo(px, h * 0.5 + tickH);
    aCtx.stroke();

    if (i % 8 === 0) {
      bCtx.beginPath();
      bCtx.arc(px + 22, h * 0.5, 7, 0, Math.PI * 2);
      bCtx.stroke();
      aCtx.beginPath();
      aCtx.arc(px + 22, h * 0.5, 7, 0, Math.PI * 2);
      aCtx.stroke();
    }
  }

  const albedoMap = new THREE.CanvasTexture(aCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { albedoMap, bumpMap, roughnessMap };
}

export interface CrystalTextures {
  albedoMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates dark smoky translucent quartz albedo and restrained core-centered amber fracture glow.
 */
export function generateCrystalTextures(maxAnisotropy: number): CrystalTextures {
  const w = 256;
  const h = 256;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d')!;
  const eImg = eCtx.createImageData(w, h);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const centerBell = Math.exp(-Math.pow((v - 0.5) * 3.5, 2));
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;

      const smoky = fbm2(u * 8, v * 12, 4);
      const vein = 1 - Math.abs(fbm2(u * 13 + smoky * 0.35, v * 18, 4) * 2 - 1);
      const fractureGlow = Math.pow(Math.max(0, vein - 0.58) / 0.42, 1.9);

      // Deep smoky obsidian-quartz outer shell
      aImg.data[idx] = Math.round(18 + smoky * 28 + centerBell * 24);
      aImg.data[idx + 1] = Math.round(16 + smoky * 22 + centerBell * 15);
      aImg.data[idx + 2] = Math.round(18 + smoky * 20);
      aImg.data[idx + 3] = 255;

      // Restrained internal amber glow concentrated at waist
      const glowStrength = centerBell * (0.22 + fractureGlow * 0.92);
      eImg.data[idx] = Math.min(255, Math.round(glowStrength * 228));
      eImg.data[idx + 1] = Math.min(255, Math.round(glowStrength * 134));
      eImg.data[idx + 2] = Math.min(255, Math.round(glowStrength * 44));
      eImg.data[idx + 3] = 255;

      const bVal = Math.round(105 + vein * 130);
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(aCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { albedoMap, emissiveMap, bumpMap };
}
