import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import {
  GLTFLoader,
  type GLTF,
  type GLTFParser,
} from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  ASSET_SLOT_LIST,
  AssetSlotId,
  degToRadTuple,
  EXTERNAL_ASSETS,
  ExternalAssetConfig,
  getAssetUrl,
  isGlbMagicHeader,
  MODEL_BASE_PATH,
} from '../config/assets';
import {
  createAsyncConcurrencyLimiter,
  detectImageMimeType,
  sanitizeCorruptGlbImagesInMemory,
} from './glbTextureUtils';

export type AssetLoadStatus =
  | 'idle'
  | 'loading'
  | 'loaded'
  | 'missing'
  | 'error'
  | 'disabled';

export interface OpacityBinding {
  material: THREE.Material;
  baseOpacity: number;
  baseTransparent: boolean;
  baseEmissiveIntensity: number;
}

export interface LoadedAssetRecord {
  slotId: AssetSlotId;
  status: AssetLoadStatus;
  url: string;
  scene: THREE.Group | null;
  animations: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer | null;
  opacityBindings: OpacityBinding[];
  bounds: THREE.Box3 | null;
  error?: string;
}

export interface AssetProgressSnapshot {
  slotId: AssetSlotId;
  status: AssetLoadStatus;
  progress: number; // 0..1
}

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'bumpMap',
  'alphaMap',
  'lightMap',
  'envMap',
] as const;

export function disposeMaterialResources(material: THREE.Material): void {
  const matRecord = material as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const tex = matRecord[key];
    if (tex && tex instanceof THREE.Texture) {
      const img = tex.image as { close?: () => void } | undefined;
      tex.dispose();
      if (img && typeof img.close === 'function') {
        img.close();
      }
    }
  }
  material.dispose();
}

export function disposeObject3D(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m);
          disposeMaterialResources(m);
        }
      }
    }
  });
}

export function collectOpacityBindings(root: THREE.Object3D): OpacityBinding[] {
  const seen = new Set<THREE.Material>();
  const bindings: OpacityBinding[] = [];

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      const stdMat = mat as THREE.MeshStandardMaterial;
      bindings.push({
        material: mat,
        baseOpacity: typeof mat.opacity === 'number' ? mat.opacity : 1,
        baseTransparent: Boolean(mat.transparent),
        baseEmissiveIntensity:
          typeof stdMat.emissiveIntensity === 'number' ? stdMat.emissiveIntensity : 0,
      });
    }
  });

  return bindings;
}

export function applyOpacityBindings(
  bindings: readonly OpacityBinding[],
  opacity: number
): void {
  const clamped = Math.max(0, Math.min(1, opacity));
  for (let i = 0; i < bindings.length; i++) {
    const b = bindings[i];
    const targetOpacity = b.baseOpacity * clamped;
    b.material.opacity = targetOpacity;
    const shouldBeTransparent = b.baseTransparent || clamped < 0.995;
    if (b.material.transparent !== shouldBeTransparent) {
      b.material.transparent = shouldBeTransparent;
      b.material.needsUpdate = true;
    }
  }
}

let _zeroEnvMap: THREE.CubeTexture | null = null;
function getZeroEnvMap(): THREE.CubeTexture {
  if (_zeroEnvMap) return _zeroEnvMap;
  let faceImage: TexImageSource;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 1, 1);
    }
    faceImage = canvas;
  } else {
    faceImage = new ImageData(new Uint8ClampedArray([0, 0, 0, 255]), 1, 1);
  }
  const cube = new THREE.CubeTexture([
    faceImage,
    faceImage,
    faceImage,
    faceImage,
    faceImage,
    faceImage,
  ]);
  cube.needsUpdate = true;
  _zeroEnvMap = cube;
  return cube;
}

/**
 * Normalizes a loaded GLB hierarchy (optional bounding-box auto-fit, centering,
 * base grounding, configured scale/position/rotation, shadows, fog, and anisotropy).
 * Returns a wrapper THREE.Group so scene parents can safely transform it.
 */
export function prepareExternalModel(
  rawScene: THREE.Group,
  config: ExternalAssetConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): { wrapper: THREE.Group; bounds: THREE.Box3 } {
  const wrapper = new THREE.Group();
  wrapper.name = `external_${config.id}_root`;

  const innerPivot = new THREE.Group();
  innerPivot.name = `external_${config.id}_inner`;
  innerPivot.add(rawScene);

  const zeroEnv = config.envMapIntensity === 0 ? getZeroEnvMap() : null;

  // 1. Apply material defaults, shadow flags, fog participation & texture anisotropy
  rawScene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;

    mesh.castShadow = !isSoftwareGl && config.castShadow;
    mesh.receiveShadow = !isSoftwareGl && config.receiveShadow;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      if ('fog' in mat) {
        (mat as THREE.MeshStandardMaterial).fog = true;
      }
      if ('envMapIntensity' in mat) {
        const std = mat as THREE.MeshStandardMaterial;
        std.envMapIntensity = config.envMapIntensity;
        // Three.js replaces envMapIntensity with scene.environmentIntensity whenever mat.envMap === null;
        // assigning a black 1x1 CubeTexture locks IBL strictly to zero for deep-space planet & sun.
        if (zeroEnv) {
          std.envMap = zeroEnv;
        }
      }
      // Distant glowing sky Sun must not trigger a secondary full-scene transmission FBO pass
      if (config.id === 'sun' && 'transmission' in mat) {
        const phys = mat as THREE.MeshPhysicalMaterial;
        phys.transmission = 0;
        phys.transmissionMap = null;
      }
      const matRec = mat as unknown as Record<string, unknown>;
      for (const key of TEXTURE_KEYS) {
        const tex = matRec[key];
        if (tex && tex instanceof THREE.Texture) {
          tex.anisotropy = Math.min(tex.anisotropy || 1, maxAnisotropy);
        }
      }
    }
  });

  // 2. Measure initial GLB bounding box for optional auto-normalization & centering
  rawScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(rawScene);

  if (!rawBox.isEmpty()) {
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    let fitFactor = 1;
    if (config.autoFitSize && config.autoFitSize > 0) {
      const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z);
      if (maxDim > 0.0001) {
        fitFactor = config.autoFitSize / maxDim;
      }
    }

    rawScene.scale.multiplyScalar(fitFactor);

    if (config.autoCenter) {
      rawScene.position.x -= rawCenter.x * fitFactor;
      rawScene.position.z -= rawCenter.z * fitFactor;
      if (config.groundToBase) {
        rawScene.position.y -= rawBox.min.y * fitFactor;
      } else {
        rawScene.position.y -= rawCenter.y * fitFactor;
      }
    } else if (config.groundToBase) {
      rawScene.position.y -= rawBox.min.y * fitFactor;
    }
  }

  // 3. Apply user-configured transforms from src/config/assets.ts
  innerPivot.scale.set(config.scale[0], config.scale[1], config.scale[2]);
  const [rx, ry, rz] = degToRadTuple(config.rotationDeg);
  innerPivot.rotation.set(rx, ry, rz);
  innerPivot.position.set(config.position[0], config.position[1], config.position[2]);

  wrapper.add(innerPivot);
  wrapper.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(wrapper);
  return { wrapper, bounds };
}

function decodeBlobViaDataUrlImage(blob: Blob): Promise<THREE.Texture> {
  return new Promise<THREE.Texture>((resolve, reject) => {
    if (typeof FileReader === 'undefined' || typeof Image === 'undefined') {
      reject(new Error('Image decoding unavailable'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty data URL'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.needsUpdate = true;
        resolve(tex);
      };
      img.onerror = () => reject(new Error('HTMLImageElement failed'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(blob);
  });
}

async function decodeEmbeddedBufferViewToTexture(
  bufferView: ArrayBuffer | ArrayBufferView,
  declaredMime?: string
): Promise<{ texture: THREE.Texture; mimeType: string }> {
  const viewBytes =
    bufferView instanceof ArrayBuffer
      ? new Uint8Array(bufferView)
      : new Uint8Array(bufferView.buffer, bufferView.byteOffset, bufferView.byteLength);
  // Copy into a standalone Uint8Array backed by a clean ArrayBuffer for Blob compatibility
  const bytesCopy = new Uint8Array(viewBytes);
  const mimeType = detectImageMimeType(bytesCopy, declaredMime);
  const blob = new Blob([bytesCopy], { type: mimeType });

  if (typeof createImageBitmap === 'function') {
    const attempts: Array<ImageBitmapOptions | undefined> = [
      { premultiplyAlpha: 'none', colorSpaceConversion: 'none' },
      undefined,
      { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: 1024, resizeQuality: 'high' },
    ];
    for (const opts of attempts) {
      try {
        const bitmap = opts
          ? await createImageBitmap(blob, opts)
          : await createImageBitmap(blob);
        const tex = new THREE.Texture(bitmap);
        tex.needsUpdate = true;
        return { texture: tex, mimeType };
      } catch {
        // Continue to next decode tier
      }
    }
  }

  try {
    const tex = await decodeBlobViaDataUrlImage(blob);
    return { texture: tex, mimeType };
  } catch {
    // Final safe fallback so GLTFLoader never emits "Couldn't load texture blob:..."
    const fallback = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    fallback.needsUpdate = true;
    return { texture: fallback, mimeType };
  }
}

/**
 * Reusable central GLB asset manager.
 * - Single-flight deduplication (never loads the same GLB twice)
 * - Direct in-memory Blob texture decoding (eliminates blob: URL fetch failures & concurrent OOM spikes)
 * - Graceful missing-file & HTML-fallback detection (zero crash, automatic procedural fallback)
 * - Streaming progress tracking when Content-Length is available
 * - Clean resource disposal on unmount
 */
export class AetherAssetManager {
  private readonly loadingManager: THREE.LoadingManager;
  private readonly gltfLoader: GLTFLoader;
  private readonly dracoLoader: DRACOLoader;
  private readonly ktx2Loader: KTX2Loader | null = null;
  private readonly decodeLimiter = createAsyncConcurrencyLimiter(2);
  private readonly records = new Map<AssetSlotId, LoadedAssetRecord>();
  private readonly inFlight = new Map<AssetSlotId, Promise<LoadedAssetRecord>>();
  private readonly listeners = new Set<(snap: AssetProgressSnapshot) => void>();
  private readonly maxAnisotropy: number;
  private readonly isSoftwareGl: boolean;
  private disposed = false;

  constructor(
    maxAnisotropy: number,
    isSoftwareGl: boolean,
    renderer?: THREE.WebGLRenderer
  ) {
    this.maxAnisotropy = maxAnisotropy;
    this.isSoftwareGl = isSoftwareGl;
    this.loadingManager = new THREE.LoadingManager();
    this.gltfLoader = new GLTFLoader(this.loadingManager);
    this.gltfLoader.setResourcePath(`${MODEL_BASE_PATH}/`);

    // Decode embedded bufferView images directly in memory without creating/fetching blob: URLs
    const decodeLimiter = this.decodeLimiter;
    this.gltfLoader.register((parser: GLTFParser) => ({
      name: 'AetherDirectEmbeddedTextureLoader',
      beforeRoot: () => {
        const origLoadImageSource = parser.loadImageSource.bind(parser);
        const parserAny = parser as unknown as {
          sourceCache: Record<number, Promise<THREE.Texture> | undefined>;
        };
        parser.loadImageSource = (sourceIndex: number, loader: THREE.Loader) => {
          const cached = parserAny.sourceCache[sourceIndex];
          if (cached !== undefined) {
            return cached.then((texture) => texture.clone());
          }
          const sourceDef = parser.json?.images?.[sourceIndex] as
            | {
                bufferView?: number;
                uri?: string;
                mimeType?: string;
                extras?: unknown;
              }
            | undefined;
          const isKtx2 = Boolean((loader as { isKTX2Loader?: boolean })?.isKTX2Loader);
          if (!sourceDef || isKtx2 || sourceDef.bufferView === undefined) {
            return origLoadImageSource(sourceIndex, loader);
          }

          const bvIndex = sourceDef.bufferView;
          const promise = parser
            .getDependency('bufferView', bvIndex)
            .then((bufferView: ArrayBuffer | ArrayBufferView) =>
              decodeLimiter.run(() =>
                decodeEmbeddedBufferViewToTexture(bufferView, sourceDef.mimeType)
              )
            )
            .then(({ texture, mimeType }) => {
              if (sourceDef.extras !== undefined && typeof sourceDef.extras === 'object') {
                Object.assign(texture.userData, sourceDef.extras);
              }
              texture.userData.mimeType = mimeType;
              return texture;
            });

          parserAny.sourceCache[sourceIndex] = promise;
          return promise;
        };
        return null;
      },
    }));

    // Local Draco WASM/JS decoder (bundled in public/assets/decoders/draco/)
    this.dracoLoader = new DRACOLoader(this.loadingManager);
    this.dracoLoader.setDecoderPath('/assets/decoders/draco/');
    this.dracoLoader.preload();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    // Local Meshopt decoder for EXT_meshopt_compression
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    // Local KTX2 Basis transcoder for KHR_texture_basisu
    if (renderer) {
      this.ktx2Loader = new KTX2Loader(this.loadingManager);
      this.ktx2Loader.setTranscoderPath('/assets/decoders/basis/');
      this.ktx2Loader.detectSupport(renderer);
      this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    }
  }

  onProgress(cb: (snap: AssetProgressSnapshot) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emitProgress(slotId: AssetSlotId, status: AssetLoadStatus, progress: number): void {
    const snap: AssetProgressSnapshot = { slotId, status, progress };
    this.listeners.forEach((cb) => cb(snap));
  }

  getRecord(slotId: AssetSlotId): LoadedAssetRecord | undefined {
    return this.records.get(slotId);
  }

  /**
   * Triggers lazy loading for any enabled slots whose `loadThresholdProgress`
   * has been reached by the current scroll progress.
   */
  preloadForProgress(
    progress: number,
    onSlotReady?: (record: LoadedAssetRecord) => void
  ): void {
    if (this.disposed) return;

    for (const config of ASSET_SLOT_LIST) {
      if (!config.enabled) continue;
      if (progress + 0.02 < config.loadThresholdProgress) continue;
      if (this.records.has(config.id) || this.inFlight.has(config.id)) continue;

      void this.loadSlot(config.id).then((record) => {
        if (!this.disposed && onSlotReady) {
          onSlotReady(record);
        }
      });
    }
  }

  async loadSlot(slotId: AssetSlotId): Promise<LoadedAssetRecord> {
    const config = EXTERNAL_ASSETS[slotId];
    const url = getAssetUrl(config);

    if (!config.enabled) {
      const disabledRec: LoadedAssetRecord = {
        slotId,
        status: 'disabled',
        url,
        scene: null,
        animations: [],
        mixer: null,
        opacityBindings: [],
        bounds: null,
      };
      this.records.set(slotId, disabledRec);
      this.emitProgress(slotId, 'disabled', 1);
      return disabledRec;
    }

    const existing = this.records.get(slotId);
    if (existing) return existing;

    const pending = this.inFlight.get(slotId);
    if (pending) return pending;

    const promise = this.fetchAndParseSlot(config, url).finally(() => {
      this.inFlight.delete(slotId);
    });

    this.inFlight.set(slotId, promise);
    return promise;
  }

  private async fetchAndParseSlot(
    config: ExternalAssetConfig,
    url: string
  ): Promise<LoadedAssetRecord> {
    this.emitProgress(config.id, 'loading', 0);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'model/gltf-binary,application/octet-stream,*/*',
        },
      });

      if (this.disposed) {
        return {
          slotId: config.id,
          status: 'missing',
          url,
          scene: null,
          animations: [],
          mixer: null,
          opacityBindings: [],
          bounds: null,
        };
      }

      if (!response.ok) {
        const missingRec: LoadedAssetRecord = {
          slotId: config.id,
          status: 'missing',
          url,
          scene: null,
          animations: [],
          mixer: null,
          opacityBindings: [],
          bounds: null,
        };
        this.records.set(config.id, missingRec);
        this.emitProgress(config.id, 'missing', 1);
        return missingRec;
      }

      // Guard against Vite / static SPA HTML fallbacks returning 200 OK text/html
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        const missingRec: LoadedAssetRecord = {
          slotId: config.id,
          status: 'missing',
          url,
          scene: null,
          animations: [],
          mixer: null,
          opacityBindings: [],
          bounds: null,
        };
        this.records.set(config.id, missingRec);
        this.emitProgress(config.id, 'missing', 1);
        return missingRec;
      }

      // Stream ArrayBuffer with progress reporting when Content-Length is known
      const buffer = await this.readArrayBufferWithProgress(response, (ratio) => {
        this.emitProgress(config.id, 'loading', ratio);
      });

      if (this.disposed) {
        return {
          slotId: config.id,
          status: 'missing',
          url,
          scene: null,
          animations: [],
          mixer: null,
          opacityBindings: [],
          bounds: null,
        };
      }

      // Validate binary GLB magic header before passing to GLTFLoader
      if (!isGlbMagicHeader(buffer)) {
        const missingRec: LoadedAssetRecord = {
          slotId: config.id,
          status: 'missing',
          url,
          scene: null,
          animations: [],
          mixer: null,
          opacityBindings: [],
          bounds: null,
        };
        this.records.set(config.id, missingRec);
        this.emitProgress(config.id, 'missing', 1);
        return missingRec;
      }

      const parsedBuffer = sanitizeCorruptGlbImagesInMemory(buffer);
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        this.gltfLoader.parse(parsedBuffer, `${MODEL_BASE_PATH}/`, resolve, reject);
      });

      if (this.disposed) {
        disposeObject3D(gltf.scene);
        return {
          slotId: config.id,
          status: 'missing',
          url,
          scene: null,
          animations: [],
          mixer: null,
          opacityBindings: [],
          bounds: null,
        };
      }

      const { wrapper, bounds } = prepareExternalModel(
        gltf.scene,
        config,
        this.maxAnisotropy,
        this.isSoftwareGl
      );

      let mixer: THREE.AnimationMixer | null = null;
      if (config.playEmbeddedAnimations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(gltf.scene);
        gltf.animations.forEach((clip) => {
          mixer?.clipAction(clip).play();
        });
      }

      const opacityBindings = collectOpacityBindings(wrapper);

      const loadedRec: LoadedAssetRecord = {
        slotId: config.id,
        status: 'loaded',
        url,
        scene: wrapper,
        animations: gltf.animations,
        mixer,
        opacityBindings,
        bounds,
      };
      this.records.set(config.id, loadedRec);
      this.emitProgress(config.id, 'loaded', 1);
      return loadedRec;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[AETHER AssetLoader] Falling back to procedural "${config.id}" (${url}): ${message}`);
      const errorRec: LoadedAssetRecord = {
        slotId: config.id,
        status: 'error',
        url,
        scene: null,
        animations: [],
        mixer: null,
        opacityBindings: [],
        bounds: null,
        error: message,
      };
      this.records.set(config.id, errorRec);
      this.emitProgress(config.id, 'error', 1);
      return errorRec;
    }
  }

  private async readArrayBufferWithProgress(
    response: Response,
    onRatio: (ratio: number) => void
  ): Promise<ArrayBuffer> {
    const contentLengthHeader = response.headers.get('content-length');
    const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;

    if (!response.body || !Number.isFinite(totalBytes) || totalBytes <= 0) {
      const buf = await response.arrayBuffer();
      onRatio(1);
      return buf;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        onRatio(Math.min(1, received / totalBytes));
      }
    }

    const merged = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return merged.buffer;
  }

  updateMixers(dt: number): void {
    if (this.disposed) return;
    this.records.forEach((rec) => {
      if (rec.mixer && rec.scene?.visible) {
        rec.mixer.update(dt);
      }
    });
  }

  dispose(): void {
    this.disposed = true;
    this.inFlight.clear();
    this.listeners.clear();
    this.dracoLoader.dispose();
    this.ktx2Loader?.dispose();
    this.records.forEach((rec) => {
      if (rec.mixer) {
        rec.mixer.stopAllAction();
        if (rec.scene) rec.mixer.uncacheRoot(rec.scene);
      }
      if (rec.scene) {
        disposeObject3D(rec.scene);
      }
    });
    this.records.clear();
  }
}
