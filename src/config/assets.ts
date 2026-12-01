/**
 * AETHER — Central External 3D Asset Configuration
 *
 * Upload your GLB files into: public/assets/models/
 * The app automatically detects and loads any present GLB file and falls back
 * seamlessly to the built-in procedural 3D geometry whenever a file is missing
 * or fails to load.
 *
 * You can adjust scale, position, rotation (in degrees), or disable an external
 * model from this single file without touching any scene code.
 */

export const MODEL_BASE_PATH = '/assets/models';

export type AssetSlotId =
  | 'planet'
  | 'spacecraft'
  | 'asteroids'
  | 'sun'
  | 'terrainTexture'
  | 'landscape'
  | 'artifact'
  | 'floatingRocks'
  | 'horizon';

export interface ExternalAssetConfig {
  /** Logical slot identifier */
  id: AssetSlotId;
  /** Exact filename expected inside public/assets/models/ */
  filename: string;
  /** Which chapters use this asset */
  chapters: string;
  /** Set to false to force the built-in procedural version even if the GLB file exists */
  enabled: boolean;
  /** Automatically use the built-in procedural 3D asset if the GLB is missing or invalid */
  useFallbackWhenMissing: boolean;
  /** Scroll progress [0..1] at which loading starts so mobile devices defer off-screen assets */
  loadThresholdProgress: number;
  /** Multiplier applied on top of auto-normalization (1 = default size) */
  scale: [number, number, number];
  /** Local position offset [x, y, z] relative to the scene anchor */
  position: [number, number, number];
  /** Rotation offset in degrees [x, y, z] */
  rotationDeg: [number, number, number];
  /**
   * Optional target bounding size in scene units before applying `scale`.
   * Set to `null` to use the GLB's raw exported dimensions directly.
   */
  autoFitSize: number | null;
  /** Center the model's bounding box around X=0, Z=0 (and Y=0 or ground bottom) */
  autoCenter: boolean;
  /** When true, aligns the lowest point of the model (min.y) to Y=0 instead of centering Y */
  groundToBase: boolean;
  /** Cast directional shadows (desktop/hardware WebGL) */
  castShadow: boolean;
  /** Receive directional shadows */
  receiveShadow: boolean;
  /** Environment reflection multiplier (0.0 - 2.0) */
  envMapIntensity: number;
  /** Whether to play embedded glTF animation clips if the GLB contains any */
  playEmbeddedAnimations: boolean;
  /** Optional scene-specific integration flags */
  options?: {
    /** Planet: keep procedural atmospheric rim halo around external planet.glb */
    keepProceduralAtmosphere?: boolean;
    /** Planet: keep procedural ice/dust ring around external planet.glb */
    keepProceduralRing?: boolean;
    /** Planet: horizontal spin speed (radians per second) */
    spinSpeed?: number;
    /** Artifact: optional case-insensitive mesh name substrings for independent sub-part animation */
    corePartNames?: string[];
    ringPartNames?: string[];
    /** Artifact: keep procedural shockwave disc & vertical harmonic beam around external artifact.glb */
    keepExternalEffects?: boolean;
    /** Floating Rocks / Asteroids: base vertical bob amplitude & spin speed */
    bobAmplitude?: number;
    spinSpeedRock?: number;
  };
}

export const EXTERNAL_ASSETS: Record<AssetSlotId, ExternalAssetConfig> = {
  planet: {
    id: 'planet',
    filename: 'planet.glb',
    chapters: 'Chapter 01 (Origin), Chapter 02 (Descent) & Chapter 03 Sky',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.0,
    scale: [1, 1, 1],
    position: [0, 0, 0],
    rotationDeg: [0, 0, 11.8],
    autoFitSize: 6.4, // Matches procedural planet diameter (radius 3.2)
    autoCenter: true,
    groundToBase: false,
    castShadow: false,
    receiveShadow: false,
    envMapIntensity: 0.0,
    playEmbeddedAnimations: true,
    options: {
      keepProceduralAtmosphere: true,
      keepProceduralRing: false,
      spinSpeed: 0.028,
    },
  },

  spacecraft: {
    id: 'spacecraft',
    filename: 'spacecraft.glb',
    chapters: 'Chapter 02 (Descent) Atmospheric Entry',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.02,
    scale: [1, 1, 1],
    position: [0, 0, 0],
    // Harbinger hull nose points along raw +X and dorsal is +Y; +90deg Y aligns nose along local -Z
    rotationDeg: [0, 90, 0],
    autoFitSize: 2.35, // Monumental exploration vessel visible on desktop & mobile
    autoCenter: true,
    groundToBase: false,
    castShadow: false,
    receiveShadow: true,
    envMapIntensity: 0.45,
    playEmbeddedAnimations: true,
  },

  asteroids: {
    id: 'asteroids',
    filename: 'asteroids.glb',
    chapters: 'Chapter 01 (Orbital Belt) & Chapter 03 (The Unknown) Sky Field',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.0,
    scale: [1, 1, 1],
    position: [0, 0, 0],
    rotationDeg: [0, 0, 0],
    autoFitSize: null, // Individual asteroid meshes are centered and scaled per orbital/sky depth
    autoCenter: false,
    groundToBase: false,
    castShadow: false,
    receiveShadow: true,
    envMapIntensity: 0.16,
    playEmbeddedAnimations: false,
    options: {
      bobAmplitude: 0.24,
      spinSpeedRock: 0.045,
    },
  },

  sun: {
    id: 'sun',
    filename: 'sun.glb',
    chapters: 'Chapter 03 (The Unknown) Distant Celestial Sun',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.04,
    scale: [1, 1, 1],
    position: [0, 0, 0],
    rotationDeg: [0, 0, 0],
    autoFitSize: 16.0, // Distant horizon-emerging star behind the mountain pass
    autoCenter: true,
    groundToBase: false,
    castShadow: false,
    receiveShadow: false,
    envMapIntensity: 0.0,
    playEmbeddedAnimations: true,
  },

  terrainTexture: {
    id: 'terrainTexture',
    filename: 'terraintexture.glb',
    chapters: 'Chapter 03–06 Alien Terrain PBR Surface Textures',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.0,
    scale: [1, 1, 1],
    position: [0, 0, 0],
    rotationDeg: [0, 0, 0],
    autoFitSize: null,
    autoCenter: false,
    groundToBase: false,
    castShadow: false,
    receiveShadow: true,
    envMapIntensity: 0.08,
    playEmbeddedAnimations: false,
  },

  landscape: {
    id: 'landscape',
    filename: 'landscape.glb',
    chapters: 'Chapter 03 (The Unknown) & Environment Floor',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.10,
    scale: [1, 1, 1],
    position: [0, -2.2, -24],
    rotationDeg: [0, 0, 0],
    autoFitSize: 165, // Spans valley width matching camera trajectory
    autoCenter: true,
    groundToBase: true,
    castShadow: false,
    receiveShadow: true,
    envMapIntensity: 0.45,
    playEmbeddedAnimations: false,
  },

  artifact: {
    id: 'artifact',
    filename: 'alienartifact.glb',
    chapters: 'Chapter 04 (The Signal) & Chapter 05 (Exploration)',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.08,
    scale: [1, 1, 1],
    position: [0, -0.24, 0],
    rotationDeg: [0, 38, 0],
    autoFitSize: 6.4, // Grounded monumental relic seated into the stepped basalt plinth
    autoCenter: true,
    groundToBase: true,
    castShadow: true,
    receiveShadow: true,
    envMapIntensity: 0.32,
    playEmbeddedAnimations: true,
    options: {
      corePartNames: ['core', 'crystal', 'gem', 'heart'],
      ringPartNames: ['ring', 'gimbal', 'orbit', 'halo'],
      keepExternalEffects: true,
    },
  },

  floatingRocks: {
    id: 'floatingRocks',
    filename: 'floating_rocks.glb',
    chapters: 'Chapter 03 (The Unknown) Floating Formations',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.12,
    scale: [1, 1, 1],
    position: [0, 0, 0],
    rotationDeg: [0, 0, 0],
    autoFitSize: 2.2, // Base size per floating formation before per-anchor scale
    autoCenter: true,
    groundToBase: false,
    castShadow: false,
    receiveShadow: true,
    envMapIntensity: 0.5,
    playEmbeddedAnimations: false,
    options: {
      bobAmplitude: 0.38,
      spinSpeedRock: 0.06,
    },
  },

  horizon: {
    id: 'horizon',
    filename: 'horizon.glb',
    chapters: 'Chapter 06 (Horizon) Optional Environment',
    enabled: true,
    useFallbackWhenMissing: true,
    loadThresholdProgress: 0.58,
    scale: [1, 1, 1],
    position: [0, -2.5, -72],
    rotationDeg: [0, 0, 0],
    autoFitSize: 95,
    autoCenter: true,
    groundToBase: true,
    castShadow: false,
    receiveShadow: true,
    envMapIntensity: 0.45,
    playEmbeddedAnimations: true,
  },
};

export const ASSET_SLOT_LIST: readonly ExternalAssetConfig[] = [
  EXTERNAL_ASSETS.planet,
  EXTERNAL_ASSETS.asteroids,
  EXTERNAL_ASSETS.spacecraft,
  EXTERNAL_ASSETS.terrainTexture,
  EXTERNAL_ASSETS.sun,
  EXTERNAL_ASSETS.landscape,
  EXTERNAL_ASSETS.floatingRocks,
  EXTERNAL_ASSETS.artifact,
  EXTERNAL_ASSETS.horizon,
];

export function getAssetUrl(config: ExternalAssetConfig): string {
  const base = MODEL_BASE_PATH.replace(/\/+$/, '');
  return `${base}/${config.filename}`;
}

export function degToRadTuple(deg: [number, number, number]): [number, number, number] {
  const k = Math.PI / 180;
  return [deg[0] * k, deg[1] * k, deg[2] * k];
}

/**
 * Checks whether an ArrayBuffer begins with the 4-byte GLB binary header ("glTF").
 * Prevents Vite SPA HTML fallbacks or corrupted downloads from throwing parse errors.
 */
export function isGlbMagicHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  // 0x46546C67 === 'glTF' in little-endian
  return view.getUint32(0, true) === 0x46546c67;
}
