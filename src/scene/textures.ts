import * as THREE from 'three';

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/**
 * Tileable horizontal FBM for seamless equirectangular planetary mapping
 */
function sphericalFbm(u: number, v: number, octaves = 5, scale = 4): number {
  const angle = u * Math.PI * 2;
  const lat = (v - 0.5) * Math.PI;
  const nx = Math.cos(lat) * Math.cos(angle) * scale;
  const ny = Math.sin(lat) * scale;
  const nz = Math.cos(lat) * Math.sin(angle) * scale;

  let value = 0;
  let amp = 0.5;
  let freq = 1.0;

  for (let i = 0; i < octaves; i++) {
    const sample1 = valueNoise(nx * freq + nz * freq * 0.5 + i * 17.3, ny * freq + nz * freq * 0.7);
    const sample2 = valueNoise(nz * freq - nx * freq * 0.4 + 9.1, ny * freq * 1.1 - i * 11.7);
    value += amp * (sample1 * 0.55 + sample2 * 0.45);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

export interface PlanetTextureSet {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudsMap: THREE.CanvasTexture;
}

export function generatePlanetTextures(maxAnisotropy: number): PlanetTextureSet {
  const width = 768;
  const height = 384;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(width, height);

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = width;
  cloudCanvas.height = height;
  const cloudCtx = cloudCanvas.getContext('2d')!;
  const cloudImg = cloudCtx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const polarFactor = Math.pow(Math.abs(v - 0.5) * 2, 3.6);

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const idx = (y * width + x) * 4;

      const warp = sphericalFbm(u + 0.13, v + 0.07, 3, 2.4) * 0.16;
      const elevation = sphericalFbm(u + warp, v - warp * 0.5, 5, 3.6);
      const ridge = 1 - Math.abs(sphericalFbm(u * 1.4, v * 1.4, 4, 5.5) * 2 - 1);

      // Smooth land/ocean blend instead of sharp blocky threshold
      const landBlend = Math.max(0, Math.min(1, (elevation - 0.45) / 0.12));
      const highlandT = Math.max(0, Math.min(1, (elevation - 0.50) / 0.30));
      const mineralTrace = Math.max(0, ridge - 0.62) * 1.9;

      // Deep indigo-black oceans
      const oceanR = 7 + landBlend * 14;
      const oceanG = 14 + landBlend * 22;
      const oceanB = 28 + landBlend * 34;

      // Basalt & muted silver-ochre continents (cinematic realism)
      const landR = 26 + highlandT * 48 + mineralTrace * 88;
      const landG = 32 + highlandT * 46 + mineralTrace * 56;
      const landB = 45 + highlandT * 52 + mineralTrace * 20;

      let r = oceanR * (1 - landBlend) + landR * landBlend;
      let g = oceanG * (1 - landBlend) + landG * landBlend;
      let b = oceanB * (1 - landBlend) + landB * landBlend;
      let rough = (46 + landBlend * 35) * (1 - landBlend) + (175 + highlandT * 58) * landBlend;
      let bump = (28 + landBlend * 25) * (1 - landBlend) + (88 + highlandT * 125 + ridge * 30) * landBlend;

      // Subtle polar frost caps
      if (polarFactor + elevation * 0.18 > 0.75) {
        const iceT = Math.min(1, (polarFactor + elevation * 0.18 - 0.75) * 3.2);
        r = r * (1 - iceT) + 178 * iceT;
        g = g * (1 - iceT) + 194 * iceT;
        b = b * (1 - iceT) + 214 * iceT;
        rough = rough * (1 - iceT) + 140 * iceT;
      }

      albedoImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      albedoImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      albedoImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      albedoImg.data[idx + 3] = 255;

      const bumpByte = Math.min(255, Math.max(0, Math.round(bump)));
      bumpImg.data[idx] = bumpByte;
      bumpImg.data[idx + 1] = bumpByte;
      bumpImg.data[idx + 2] = bumpByte;
      bumpImg.data[idx + 3] = 255;

      const roughByte = Math.min(255, Math.max(0, Math.round(rough)));
      roughImg.data[idx] = roughByte;
      roughImg.data[idx + 1] = roughByte;
      roughImg.data[idx + 2] = roughByte;
      roughImg.data[idx + 3] = 255;

      // Delicate swirling cyclonic cloud streaks
      const latBand = Math.sin(v * Math.PI * 7.0) * 0.11;
      const cloudShear = sphericalFbm(u + latBand, v * 1.5, 4, 4.4);
      const cloudAlpha = Math.max(0, Math.min(255, Math.round((cloudShear - 0.47) * 460)));
      cloudImg.data[idx] = 198;
      cloudImg.data[idx + 1] = 214;
      cloudImg.data[idx + 2] = 235;
      cloudImg.data[idx + 3] = cloudAlpha;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  cloudCtx.putImageData(cloudImg, 0, 0);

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

  const cloudsMap = new THREE.CanvasTexture(cloudCanvas);
  cloudsMap.colorSpace = THREE.SRGBColorSpace;
  cloudsMap.wrapS = THREE.RepeatWrapping;
  cloudsMap.wrapT = THREE.ClampToEdgeWrapping;
  cloudsMap.anisotropy = maxAnisotropy;

  return { albedoMap, bumpMap, roughnessMap, cloudsMap };
}

export function generateTerrainMicroTexture(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = (x / size) * 10;
      const ny = (y / size) * 10;
      const strata = valueNoise(nx * 0.8, ny * 2.2) * 0.6 + valueNoise(nx * 3.1, ny * 3.1) * 0.4;
      const val = Math.round(strata * 255);
      const roughVal = Math.round(180 + strata * 70);

      bImg.data[idx] = val;
      bImg.data[idx + 1] = val;
      bImg.data[idx + 2] = val;
      bImg.data[idx + 3] = 255;

      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(16, 16);
  roughnessMap.anisotropy = maxAnisotropy;

  return { bumpMap, roughnessMap };
}

export function generateParticleSprite(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.28, 'rgba(225, 236, 250, 0.65)');
  grad.addColorStop(0.65, 'rgba(130, 170, 215, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function generateStarSprite(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(245, 249, 255, 0.85)');
  grad.addColorStop(0.32, 'rgba(180, 205, 235, 0.22)');
  grad.addColorStop(0.58, 'rgba(110, 145, 190, 0.04)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
