export type ChapterId =
  | 'origin'
  | 'descent'
  | 'unknown'
  | 'signal'
  | 'exploration'
  | 'horizon';

export type DiscoveryId = 'planet' | 'signal' | 'artifact';

export interface ChapterDefinition {
  index: number;
  code: string;
  id: ChapterId;
  title: string;
  subtitle: string;
  start: number;
  end: number;
}

export interface DiscoveryDetail {
  id: DiscoveryId;
  index: string;
  label: string;
  heading: string;
  summary: string;
  observations: Array<{ label: string; value: string }>;
}

export const CHAPTERS: readonly ChapterDefinition[] = [
  {
    index: 0,
    code: '01',
    id: 'origin',
    title: 'Origin',
    subtitle: 'Kepler-442 Sector · Deep Orbital Approach',
    start: 0.0,
    end: 0.16,
  },
  {
    index: 1,
    code: '02',
    id: 'descent',
    title: 'Descent',
    subtitle: 'Upper Thermosphere · Atmospheric Entry',
    start: 0.16,
    end: 0.34,
  },
  {
    index: 2,
    code: '03',
    id: 'unknown',
    title: 'The Unknown',
    subtitle: 'Basalt Cordillera · 41°S Horizon',
    start: 0.34,
    end: 0.52,
  },
  {
    index: 3,
    code: '04',
    id: 'signal',
    title: 'The Signal',
    subtitle: 'Monolith Basin · Harmonic Anomaly',
    start: 0.52,
    end: 0.70,
  },
  {
    index: 4,
    code: '05',
    id: 'exploration',
    title: 'Exploration',
    subtitle: 'Field Archive · Three Recoveries',
    start: 0.70,
    end: 0.87,
  },
  {
    index: 5,
    code: '06',
    id: 'horizon',
    title: 'Horizon',
    subtitle: 'First Light · Orbital Ascent',
    start: 0.87,
    end: 1.0,
  },
] as const;

export const DISCOVERIES: Record<DiscoveryId, DiscoveryDetail> = {
  planet: {
    id: 'planet',
    index: '01',
    label: 'PLANET',
    heading: 'Aether-IV Atmospheric Profile',
    summary:
      'A dense nitrogen-argon envelope traps high-altitude ice crystals, scattering twilight wavelengths into a sustained cerulean-amber limb around dark silicate basins.',
    observations: [
      { label: 'Mean Radius', value: '7,410 km' },
      { label: 'Surface Gravity', value: '1.14 g' },
      { label: 'Atmospheric Pressure', value: '1.42 bar' },
      { label: 'Axial Obliquity', value: '11.8 deg' },
    ],
  },
  signal: {
    id: 'signal',
    index: '02',
    label: 'SIGNAL',
    heading: 'Sub-Harmonic Carrier Wave',
    summary:
      'An intermittent phase-locked emission repeats every 14.2 seconds along a narrow geometric meridian, resonating directly with the basalt ridge cavity.',
    observations: [
      { label: 'Carrier Frequency', value: '432.08 MHz' },
      { label: 'Modulation', value: 'Tri-Phase Lattice' },
      { label: 'Pulse Interval', value: '14.20 s' },
      { label: 'Source Bearing', value: '214.6 deg SSW' },
    ],
  },
  artifact: {
    id: 'artifact',
    index: '03',
    label: 'ARTIFACT',
    heading: 'Resonance Relic Structure',
    summary:
      'Three vitrified obsidian pylons anchor a suspended metallic gimbal assembly. Beneath external stress, its crystalline core emits calibrated thermal radiance.',
    observations: [
      { label: 'Estimated Age', value: '> 1.8 Myr' },
      { label: 'Primary Alloy', value: 'Anisotropic Titanium' },
      { label: 'Core Luminance', value: '2,900 K Amber' },
      { label: 'Anchor Elevation', value: '+4.20 m Plinth' },
    ],
  },
};

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraRigState {
  cameraPos: Vec3Tuple;
  lookAt: Vec3Tuple;
  fov: number;
  planetScale: number;
  planetPos: Vec3Tuple;
  planetOpacity: number;
  orbitalBeltOpacity: number;
  skySunOpacity: number;
  skySunPos: Vec3Tuple;
  skySunScale: number;
  spacecraftOpacity: number;
  spacecraftPos: Vec3Tuple;
  spacecraftRot: Vec3Tuple;
  spacecraftScale: number;
  asteroidsOpacity: number;
  cloudVeilOpacity: number;
  environmentIntensity: number;
  atmosphereDensity: number;
  terrainOpacity: number;
  artifactOpacity: number;
  sunElevation: number;
  sunIntensity: number;
  horizonSunPos: Vec3Tuple;
  fogDensity: number;
  fogColor: [number, number, number];
  skyColor: [number, number, number];
  ambientIntensity: number;
  keyLightIntensity: number;
  keyLightColor: [number, number, number];
  keyLightPos: Vec3Tuple;
  keyLightTarget: Vec3Tuple;
  rimLightIntensity: number;
  rimLightColor: [number, number, number];
  rimLightPos: Vec3Tuple;
  starOpacity: number;
  skyboxOpacity: number;
  horizonGlow: number;
  skySunCoronaBoost: number;
  skyScatterDir: Vec3Tuple;
  skyScatterStrength: number;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function lerpColor(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

interface TrajectoryWaypoint {
  p: number;
  cameraPos: Vec3Tuple;
  lookAt: Vec3Tuple;
  fov: number;
}

function catmullRomScalar(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleTrajectorySpline(
  waypoints: readonly TrajectoryWaypoint[],
  p: number
): { cameraPos: Vec3Tuple; lookAt: Vec3Tuple; fov: number } {
  const clampedP = clamp01(p);
  if (clampedP <= waypoints[0].p) {
    return {
      cameraPos: { ...waypoints[0].cameraPos },
      lookAt: { ...waypoints[0].lookAt },
      fov: waypoints[0].fov,
    };
  }
  const lastIdx = waypoints.length - 1;
  if (clampedP >= waypoints[lastIdx].p) {
    return {
      cameraPos: { ...waypoints[lastIdx].cameraPos },
      lookAt: { ...waypoints[lastIdx].lookAt },
      fov: waypoints[lastIdx].fov,
    };
  }

  let seg = 0;
  for (let i = 0; i < lastIdx; i++) {
    if (clampedP <= waypoints[i + 1].p) {
      seg = i;
      break;
    }
  }

  const w0 = waypoints[Math.max(0, seg - 1)];
  const w1 = waypoints[seg];
  const w2 = waypoints[seg + 1];
  const w3 = waypoints[Math.min(lastIdx, seg + 2)];
  const span = Math.max(0.0001, w2.p - w1.p);
  const t = clamp01((clampedP - w1.p) / span);

  return {
    cameraPos: {
      x: catmullRomScalar(w0.cameraPos.x, w1.cameraPos.x, w2.cameraPos.x, w3.cameraPos.x, t),
      y: catmullRomScalar(w0.cameraPos.y, w1.cameraPos.y, w2.cameraPos.y, w3.cameraPos.y, t),
      z: catmullRomScalar(w0.cameraPos.z, w1.cameraPos.z, w2.cameraPos.z, w3.cameraPos.z, t),
    },
    lookAt: {
      x: catmullRomScalar(w0.lookAt.x, w1.lookAt.x, w2.lookAt.x, w3.lookAt.x, t),
      y: catmullRomScalar(w0.lookAt.y, w1.lookAt.y, w2.lookAt.y, w3.lookAt.y, t),
      z: catmullRomScalar(w0.lookAt.z, w1.lookAt.z, w2.lookAt.z, w3.lookAt.z, t),
    },
    fov: catmullRomScalar(w0.fov, w1.fov, w2.fov, w3.fov, t),
  };
}

export function getChapterAtProgress(progress: number): {
  chapter: ChapterDefinition;
  localProgress: number;
} {
  const p = clamp01(progress);
  for (let i = 0; i < CHAPTERS.length; i++) {
    const ch = CHAPTERS[i];
    if (p < ch.end || i === CHAPTERS.length - 1) {
      const span = Math.max(0.0001, ch.end - ch.start);
      return {
        chapter: ch,
        localProgress: clamp01((p - ch.start) / span),
      };
    }
  }
  const last = CHAPTERS[CHAPTERS.length - 1];
  return { chapter: last, localProgress: 1 };
}

// Smooth deterministic 2D value noise & ridged multifractal helpers (non-periodic)
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function ridgedOctave(x: number, z: number, cosA: number, sinA: number, freq: number): number {
  const rx = (x * cosA - z * sinA) * freq;
  const rz = (x * sinA + z * cosA) * freq;
  const n = noise2D(rx, rz);
  const r = 1 - Math.abs(n * 2 - 1);
  return r * r;
}

/**
 * Deterministic alien geological terrain elevation function.
 * Combines domain-warped rotated ridged multifractals, stepped basalt plateaus,
 * carved canyon valley shoulders, and an off-center distant mountain pass where
 * the Ch 03 sun and Ch 06 sunrise emerge naturally behind the horizon.
 * Preserves a flat obsidian basin around (0, -18) for the artifact plinth.
 */
export function groundHeightAt(x: number, z: number): number {
  const dx = x;
  const dz = z + 18;
  const distFromBasin = Math.sqrt(dx * dx + dz * dz);

  // Smooth flat basalt plateau around the artifact plinth (radius ~8.5m)
  const basinMask = smoothstep(8.0, 23.0, distFromBasin);

  // Subtle tectonic domain warp breaks up grid & radial symmetry
  const wx = x + (noise2D(x * 0.018 + 3.1, z * 0.018 - 1.7) - 0.5) * 16.0;
  const wz = z + (noise2D(x * 0.018 - 5.4, z * 0.018 + 2.9) - 0.5) * 16.0;

  // 4 rotated non-periodic ridged geological octaves (no repeating triangular sine peaks)
  const o1 = ridgedOctave(wx + 11.3, wz - 4.2, 0.9205, 0.3907, 0.021); // 23 deg broad massifs
  const o2 = ridgedOctave(wx - 7.8, wz + 19.1, 0.3907, 0.9205, 0.044); // 67 deg broken spurs
  const o3 = ridgedOctave(wx + 23.4, wz + 8.7, -0.4848, 0.8746, 0.092); // 119 deg crags
  const o4 = noise2D(wx * 0.19 - 2.3, wz * 0.19 + 6.1) - 0.5; // surface erosion undulation

  // Subtle eroded basalt benching / terrace steps
  const strata = o1 * 0.58 + o2 * 0.28 + o3 * 0.14;
  const terraced = strata - 0.06 * Math.sin(strata * 12.5);

  // Layer 1 (foreground): gentle uneven ledges flanking left/right edges while keeping center sightline clear
  const fgFlank = smoothstep(9.0, 44.0, Math.abs(x)) * smoothstep(14.0, -28.0, z);
  const fgFormations = fgFlank * (2.6 + o2 * 3.4 + o3 * 1.4);

  // Layer 2 (midground canyon shoulders & spires): asymmetric crags at z = -28..-84
  const midEnvelope = smoothstep(-24, -56, z) * (1 - 0.58 * smoothstep(-74, -122, z));
  // Natural carved saddle/valley pass slightly right of center (x ~ 16..28) for sun emergence
  const saddleDist = Math.abs(x - 19.5);
  const passCarve = 0.44 + 0.56 * smoothstep(6.0, 34.0, saddleDist);
  const leftBastionBoost = smoothstep(-6.0, -34.0, x) * 4.8;
  const rightBastionBoost = smoothstep(32.0, 62.0, x) * 4.2;
  const midMountains =
    midEnvelope *
    (passCarve * (7.2 + terraced * 12.6) + leftBastionBoost * o1 + rightBastionBoost * o2);

  // Layer 3 (far background mountain range): receding jagged silhouettes at z = -88..-180
  const farEnvelope = smoothstep(-76, -112, z) * (1 - 0.45 * smoothstep(-142, -190, z));
  const farPass = 0.48 + 0.52 * smoothstep(7.0, 36.0, Math.abs(x - 18.0));
  const farRange = farEnvelope * farPass * (10.5 + terraced * 14.5 + o1 * 4.2);

  const localDetail = basinMask * (terraced * 3.6 + o4 * 0.85);
  const rawHeight = localDetail + fgFormations + midMountains + farRange;

  return -2.2 + rawHeight;
}

export const ARTIFACT_ANCHOR: Vec3Tuple = {
  x: 0,
  y: groundHeightAt(0, -18),
  z: -18,
};

const DESKTOP_APPROACH_WAYPOINTS: readonly TrajectoryWaypoint[] = [
  // 0% Ch 01 Origin: Distant planet framed right of editorial copy
  { p: 0.0, cameraPos: { x: -2.25, y: 0.15, z: 14.5 }, lookAt: { x: 0.85, y: 0.0, z: 0.0 }, fov: 40 },
  // ~25% Initial Approach
  { p: 0.055, cameraPos: { x: 0.15, y: 1.45, z: 9.8 }, lookAt: { x: 2.15, y: 0.65, z: 0.0 }, fov: 42 },
  // ~50% Orbital Approach
  { p: 0.11, cameraPos: { x: 1.65, y: 3.25, z: 5.45 }, lookAt: { x: 3.15, y: 1.85, z: -1.2 }, fov: 45 },
  // ~75% Horizon Reveal
  { p: 0.165, cameraPos: { x: 2.25, y: 4.75, z: 2.85 }, lookAt: { x: 4.05, y: 2.95, z: -3.6 }, fov: 47 },
  // 100% Ch 02 Final Composition: Shadowed horizon + sapphire rim + ship above + backlit sun
  { p: 0.22, cameraPos: { x: 2.35, y: 4.85, z: 2.35 }, lookAt: { x: 4.25, y: 2.85, z: -4.2 }, fov: 48 },
  // Smooth exit glide toward Ch 03 atmospheric descent
  { p: 0.27, cameraPos: { x: 2.55, y: 4.78, z: 1.95 }, lookAt: { x: 4.35, y: 2.65, z: -5.0 }, fov: 48.5 },
];

const PORTRAIT_APPROACH_WAYPOINTS: readonly TrajectoryWaypoint[] = [
  { p: 0.0, cameraPos: { x: 0.0, y: 0.05, z: 24.4 }, lookAt: { x: 0.0, y: -2.65, z: 0.0 }, fov: 40 },
  { p: 0.055, cameraPos: { x: 0.0, y: 1.1, z: 14.8 }, lookAt: { x: 0.0, y: -0.4, z: 0.0 }, fov: 44 },
  { p: 0.11, cameraPos: { x: -0.3, y: 3.05, z: 7.6 }, lookAt: { x: 0.15, y: 1.25, z: -1.2 }, fov: 49 },
  { p: 0.165, cameraPos: { x: -0.45, y: 4.3, z: 3.45 }, lookAt: { x: 0.26, y: 2.55, z: -3.5 }, fov: 53 },
  { p: 0.22, cameraPos: { x: -0.45, y: 4.35, z: 2.65 }, lookAt: { x: 0.28, y: 2.45, z: -4.2 }, fov: 54 },
  { p: 0.27, cameraPos: { x: -0.45, y: 4.3, z: 2.2 }, lookAt: { x: 0.35, y: 2.3, z: -5.0 }, fov: 55 },
];

const KEYFRAMES = {
  origin: {
    cameraPos: { x: -2.25, y: 0.15, z: 14.5 },
    lookAt: { x: 0.85, y: 0.0, z: 0.0 },
    fov: 40,
  },
  descent: {
    cameraPos: { x: 2.55, y: 4.78, z: 1.95 },
    lookAt: { x: 4.35, y: 2.65, z: -5.0 },
    fov: 48.5,
  },
  // Ch 03: Sweeping alien canyon with layered depth ridges & low horizon-emerging sun
  unknown: {
    cameraPos: { x: -3.2, y: 2.8, z: 6.2 },
    lookAt: { x: 3.2, y: 7.4, z: -46.0 },
    fov: 49,
  },
  // Ch 04: Slightly lower heroic framing looking across the basalt plinth at the monumental relic
  signal: {
    cameraPos: { x: 3.15, y: 0.65, z: -6.4 },
    lookAt: { x: -0.35, y: 1.25, z: -18.0 },
    fov: 44,
  },
  // Ch 05: Elevated ridge overlook framing canyon + recon vessel + artifact opposite ExplorationPanel
  exploration: {
    cameraPos: { x: -5.4, y: 2.85, z: -5.6 },
    lookAt: { x: 2.0, y: 1.45, z: -22.0 },
    fov: 46,
  },
  // Ch 06: High ridge vista across dark layered silhouettes toward the emerging dawn saddle
  horizon: {
    cameraPos: { x: -1.4, y: 13.8, z: -3.5 },
    lookAt: { x: 5.5, y: 10.6, z: -96.0 },
    fov: 47,
  },
};

export function evaluateCameraRig(
  rawProgress: number,
  explorationFocus: DiscoveryId | null,
  viewportAspect: number,
  pointerX = 0,
  pointerY = 0
): CameraRigState {
  const p = clamp01(rawProgress);
  const isPortrait = viewportAspect > 0 && viewportAspect < 0.85;

  let cameraPos: Vec3Tuple;
  let lookAt: Vec3Tuple;
  let fov: number;

  if (p <= 0.27) {
    const sampled = sampleTrajectorySpline(
      isPortrait ? PORTRAIT_APPROACH_WAYPOINTS : DESKTOP_APPROACH_WAYPOINTS,
      p
    );
    cameraPos = sampled.cameraPos;
    lookAt = sampled.lookAt;
    fov = sampled.fov;
  } else if (p < 0.42) {
    const t = smoothstep(0.27, 0.42, p);
    const descentStartPos = isPortrait
      ? PORTRAIT_APPROACH_WAYPOINTS[PORTRAIT_APPROACH_WAYPOINTS.length - 1].cameraPos
      : KEYFRAMES.descent.cameraPos;
    const descentStartLook = isPortrait
      ? PORTRAIT_APPROACH_WAYPOINTS[PORTRAIT_APPROACH_WAYPOINTS.length - 1].lookAt
      : KEYFRAMES.descent.lookAt;
    const descentStartFov = isPortrait
      ? PORTRAIT_APPROACH_WAYPOINTS[PORTRAIT_APPROACH_WAYPOINTS.length - 1].fov
      : KEYFRAMES.descent.fov;

    const unknownPos = isPortrait
      ? { x: KEYFRAMES.unknown.cameraPos.x, y: KEYFRAMES.unknown.cameraPos.y, z: KEYFRAMES.unknown.cameraPos.z + 2.2 }
      : KEYFRAMES.unknown.cameraPos;
    const unknownFov = isPortrait ? Math.min(60, KEYFRAMES.unknown.fov + 7) : KEYFRAMES.unknown.fov;

    cameraPos = lerpVec3(descentStartPos, unknownPos, t);
    lookAt = lerpVec3(descentStartLook, KEYFRAMES.unknown.lookAt, t);
    fov = lerp(descentStartFov, unknownFov, t);
  } else if (p < 0.60) {
    const t = smoothstep(0.42, 0.60, p);
    cameraPos = lerpVec3(KEYFRAMES.unknown.cameraPos, KEYFRAMES.signal.cameraPos, t);
    lookAt = lerpVec3(KEYFRAMES.unknown.lookAt, KEYFRAMES.signal.lookAt, t);
    fov = lerp(KEYFRAMES.unknown.fov, KEYFRAMES.signal.fov, t);
  } else if (p < 0.78) {
    const t = smoothstep(0.60, 0.78, p);
    cameraPos = lerpVec3(KEYFRAMES.signal.cameraPos, KEYFRAMES.exploration.cameraPos, t);
    lookAt = lerpVec3(KEYFRAMES.signal.lookAt, KEYFRAMES.exploration.lookAt, t);
    fov = lerp(KEYFRAMES.signal.fov, KEYFRAMES.exploration.fov, t);
  } else {
    const t = smoothstep(0.78, 0.94, p);
    cameraPos = lerpVec3(KEYFRAMES.exploration.cameraPos, KEYFRAMES.horizon.cameraPos, t);
    lookAt = lerpVec3(KEYFRAMES.exploration.lookAt, KEYFRAMES.horizon.lookAt, t);
    fov = lerp(KEYFRAMES.exploration.fov, KEYFRAMES.horizon.fov, t);
  }

  // Portrait mobile framing refinements for Chapters 03-06
  if (isPortrait && p >= 0.42) {
    fov = Math.min(60, fov + 7);
    cameraPos.z += 2.2;
    const signalLift = smoothstep(0.46, 0.56, p) * (1 - smoothstep(0.68, 0.78, p));
    lookAt.y -= signalLift * 2.25;
    cameraPos.z += signalLift * 2.1;
    cameraPos.y += signalLift * 0.45;
  }

  // Exploration Chapter 05 focus overrides blended smoothly when in chapter 05 range
  const explorationWeight =
    smoothstep(0.65, 0.72, p) * (1 - smoothstep(0.81, 0.87, p));

  if (explorationWeight > 0.001 && explorationFocus) {
    let focusPos = KEYFRAMES.exploration.cameraPos;
    let focusLook = KEYFRAMES.exploration.lookAt;
    let focusFov = 46;

    if (explorationFocus === 'planet') {
      // Wide basalt valley, recon vessel & twilight atmospheric horizon opposite ExplorationPanel
      focusPos = isPortrait
        ? { x: -4.2, y: 4.2, z: -4.2 }
        : { x: -5.8, y: 3.4, z: -5.2 };
      focusLook = isPortrait
        ? { x: 0.4, y: -0.2, z: -26.0 }
        : { x: 2.2, y: 1.9, z: -26.0 };
      focusFov = isPortrait ? 57 : 47;
    } else if (explorationFocus === 'signal') {
      focusPos = isPortrait
        ? { x: 3.4, y: 2.4, z: -5.0 }
        : { x: 4.8, y: 2.2, z: -6.8 };
      focusLook = isPortrait
        ? { x: -0.1, y: -1.15, z: -18.0 }
        : { x: -1.2, y: 1.25, z: -18.0 };
      focusFov = isPortrait ? 55 : 45;
    } else if (explorationFocus === 'artifact') {
      focusPos = isPortrait
        ? { x: -1.6, y: 1.85, z: -4.8 }
        : { x: -3.2, y: 1.35, z: -7.6 };
      focusLook = isPortrait
        ? { x: 0.0, y: -1.4, z: -18.0 }
        : { x: 1.9, y: 1.05, z: -18.0 };
      focusFov = isPortrait ? 54 : 44;
    }

    cameraPos = lerpVec3(cameraPos, focusPos, explorationWeight);
    lookAt = lerpVec3(lookAt, focusLook, explorationWeight);
    fov = lerp(fov, focusFov, explorationWeight);
  }

  // Subtle pointer influence (clamped and restrained)
  const px = Math.max(-1, Math.min(1, pointerX));
  const py = Math.max(-1, Math.min(1, pointerY));
  cameraPos = {
    x: cameraPos.x + px * 0.45,
    y: cameraPos.y + py * 0.28,
    z: cameraPos.z,
  };

  // Planet transforms (anchored naturally during approach)
  const horizonAnchorT = smoothstep(0.08, 0.22, p);
  const portraitCompactScale =
    isPortrait && viewportAspect > 0.5 ? 0.86 : 0.96;
  const originPlanetScale = isPortrait ? portraitCompactScale : 1.12;
  const descentPlanetScale = isPortrait ? 1.12 : 1.24;

  const originPlanetPos: Vec3Tuple = isPortrait
    ? { x: 0.0, y: 0.95, z: 0.0 }
    : { x: 3.45, y: 0.02, z: 0.0 };
  const descentPlanetPos: Vec3Tuple = isPortrait
    ? { x: 0.0, y: -0.88, z: 0.0 }
    : { x: 3.6, y: -0.92, z: 0.0 };

  const planetPos = lerpVec3(originPlanetPos, descentPlanetPos, horizonAnchorT);
  const planetScale = lerp(originPlanetScale, descentPlanetScale, horizonAnchorT);
  const planetOpacity = 1 - smoothstep(0.27, 0.33, p);

  const horizonGlow =
    smoothstep(0.07, 0.18, p) * (1 - smoothstep(0.26, 0.33, p));

  const orbitalBeltOpacity = 1 - smoothstep(0.06, 0.14, p);

  // Distant Sun:
  // 1) Ch 02 Horizon Sun (p 0.10 -> 0.29): luminous backlit star hugging the upper-right horizon curve
  // 2) Ch 03 Celestial Sky Sun (p 0.31 -> 0.53): low, distant sun emerging behind the mountain saddle
  const ch2HorizonSunOpacity =
    smoothstep(0.10, 0.16, p) * (1 - smoothstep(0.24, 0.29, p));
  const ch3SkySunOpacity =
    smoothstep(0.30, 0.37, p) * (1 - smoothstep(0.47, 0.53, p));
  const skySunOpacity = Math.max(ch2HorizonSunOpacity, ch3SkySunOpacity);

  const isCh3SunPhase = p >= 0.295;
  const ch2HorizonSunPos: Vec3Tuple = isPortrait
    ? { x: 11.0, y: -32.2, z: -145.0 }
    : { x: 40.5, y: -22.2, z: -145.0 };
  const ch3SkySunPos: Vec3Tuple = isPortrait
    ? { x: 10.5, y: 18.8, z: -185.0 }
    : { x: 25.0, y: 16.5, z: -185.0 };

  const skySunPos = isCh3SunPhase ? ch3SkySunPos : ch2HorizonSunPos;
  const skySunScale = isCh3SunPhase
    ? isPortrait
      ? 0.36
      : 0.42
    : isPortrait
      ? 0.20
      : 0.22;
  const skySunCoronaBoost = 2.15;

  // Spacecraft trajectory:
  // - Ch 02 Descent (p 0.115 -> 0.315): orbital entry above horizon rim
  // - Ch 05 Exploration recon hover (p 0.70 -> 0.85, hidden on close artifact tab): low canyon patrol tying expedition together
  const ch2SpacecraftOpacity =
    smoothstep(0.115, 0.160, p) * (1 - smoothstep(0.26, 0.315, p));
  const ch5ReconSuppress = explorationFocus === 'artifact' ? 0.0 : 1.0;
  const ch5SpacecraftOpacity =
    ch5ReconSuppress *
    smoothstep(0.69, 0.75, p) *
    (1 - smoothstep(0.82, 0.87, p));
  const isCh5SpacecraftPhase = p >= 0.62;
  const spacecraftOpacity = Math.max(ch2SpacecraftOpacity, ch5SpacecraftOpacity);

  const scFlightT = smoothstep(0.115, 0.295, p);
  const scStart: Vec3Tuple = isPortrait
    ? { x: -0.05, y: 3.10, z: -1.1 }
    : { x: 4.10, y: 3.72, z: -0.45 };
  const scMid: Vec3Tuple = isPortrait
    ? { x: 0.18, y: 2.74, z: -2.25 }
    : { x: 4.65, y: 3.36, z: -1.95 };
  const scEnd: Vec3Tuple = isPortrait
    ? { x: 0.38, y: 2.48, z: -3.05 }
    : { x: 5.05, y: 3.08, z: -3.05 };

  const ch2SpacecraftPos =
    scFlightT < 0.55
      ? lerpVec3(scStart, scMid, scFlightT / 0.55)
      : lerpVec3(scMid, scEnd, (scFlightT - 0.55) / 0.45);
  const ch2SpacecraftRot: Vec3Tuple = {
    x: lerp(-0.08, -0.16, scFlightT),
    y: lerp(-1.16, -0.96, scFlightT),
    z: lerp(0.18, 0.12, scFlightT),
  };
  const ch2SpacecraftScale = (isPortrait ? 0.80 : 1.08) * lerp(0.99, 0.93, scFlightT);

  const ch5FlightT = smoothstep(0.69, 0.86, p);
  const ch5SpacecraftPos: Vec3Tuple = isPortrait
    ? { x: -1.4 + ch5FlightT * 0.55, y: 2.15, z: -20.5 }
    : { x: -4.2 + ch5FlightT * 0.75, y: 2.35, z: -19.5 };
  const ch5SpacecraftRot: Vec3Tuple = {
    x: -0.04,
    y: -0.58 + ch5FlightT * 0.1,
    z: 0.08,
  };
  const ch5SpacecraftScale = isPortrait ? 0.46 : 0.68;

  const spacecraftPos = isCh5SpacecraftPhase ? ch5SpacecraftPos : ch2SpacecraftPos;
  const spacecraftRot = isCh5SpacecraftPhase ? ch5SpacecraftRot : ch2SpacecraftRot;
  const spacecraftScale = isCh5SpacecraftPhase ? ch5SpacecraftScale : ch2SpacecraftScale;

  // Orbital cloud wisps during Ch 02 entry
  const cloudVeilOpacity =
    smoothstep(0.16, 0.23, p) * 0.52 * (1 - smoothstep(0.29, 0.36, p)) +
    smoothstep(0.23, 0.28, p) * 0.42 * (1 - smoothstep(0.30, 0.36, p));

  // Chapter 03 Celestial asteroid field (multi-depth canyon & sky formations)
  const asteroidsOpacity =
    smoothstep(0.29, 0.36, p) * (1 - smoothstep(0.47, 0.54, p));

  const atmosphereDensity =
    smoothstep(0.14, 0.22, p) * 0.32 * (1 - smoothstep(0.32, 0.44, p)) +
    smoothstep(0.23, 0.29, p) * 0.62 * (1 - smoothstep(0.32, 0.42, p));

  const terrainOpacity = smoothstep(0.25, 0.35, p);
  const artifactOpacity = smoothstep(0.47, 0.56, p);

  // Keep RoomEnvironment IBL very restrained so nocturnal/dawn shadows stay deep and sculptural
  const environmentIntensity = clamp01(
    0.03 + smoothstep(0.10, 0.20, p) * 0.26 + smoothstep(0.30, 0.44, p) * 0.08
  );

  // Chapter 06 Horizon Sun emerges cleanly behind the distant mountain saddle (z = -172)
  const horizonT = smoothstep(0.80, 0.96, p);
  const sunElevation = lerp(-12.0, 14.5, horizonT);
  const sunIntensity = lerp(0.0, 2.35, horizonT);
  const horizonSunPos: Vec3Tuple = { x: 24.0, y: sunElevation, z: -172.0 };

  // Color & Fog choreography across the 6 chapters (linear-calibrated deep space -> dark slate -> muted dawn)
  const deepSpace: [number, number, number] = [0.0018, 0.0026, 0.0044];
  const orbitalHorizonNavy: [number, number, number] = [0.0020, 0.0038, 0.0085];
  const atmoBlue: [number, number, number] = [0.015, 0.032, 0.068];
  const alienNightSlate: [number, number, number] = [0.009, 0.015, 0.026];
  const horizonDawnMist: [number, number, number] = [0.105, 0.068, 0.044];

  let skyColor: [number, number, number] = deepSpace;
  if (p < 0.23) {
    skyColor = lerpColor(deepSpace, orbitalHorizonNavy, smoothstep(0.10, 0.22, p));
  } else if (p < 0.31) {
    skyColor = lerpColor(orbitalHorizonNavy, atmoBlue, smoothstep(0.23, 0.30, p));
  } else if (p < 0.45) {
    skyColor = lerpColor(atmoBlue, alienNightSlate, smoothstep(0.31, 0.45, p));
  } else if (p < 0.80) {
    skyColor = alienNightSlate;
  } else {
    skyColor = lerpColor(alienNightSlate, horizonDawnMist, horizonT);
  }

  const fogColor = skyColor;
  let fogDensity: number;
  if (p < 0.23) {
    fogDensity = lerp(0.001, 0.0012, smoothstep(0.10, 0.23, p));
  } else if (p < 0.31) {
    fogDensity = lerp(0.0012, 0.011, smoothstep(0.23, 0.30, p));
  } else if (p < 0.48) {
    fogDensity = lerp(0.011, 0.0048, smoothstep(0.30, 0.40, p));
  } else if (p < 0.80) {
    fogDensity = lerp(0.0048, 0.0068, smoothstep(0.48, 0.62, p));
  } else {
    fogDensity = lerp(0.0068, 0.0056, horizonT);
  }

  // Crisp sparse stars in deep space & high nocturnal sky (dimming gently during dawn)
  const originAndOrbitStars = 1 - smoothstep(0.23, 0.32, p);
  const ch345HighStars =
    0.58 * smoothstep(0.30, 0.38, p) * (1 - smoothstep(0.80, 0.92, p));
  const starOpacity = originAndOrbitStars + ch345HighStars + horizonT * 0.14;

  // Logical skyboxOpacity contract preserved across Chapters 01-03
  const ch123Fade = 1 - smoothstep(0.47, 0.57, p);
  const skyboxOpacity = ch123Fade * clamp01(1 - horizonGlow * 0.20 - atmosphereDensity * 0.18);

  // Synchronized Lighting Choreography:
  // Every directional light vector originates from the visible solar/celestial direction of that chapter
  const spaceStarColor: [number, number, number] = [1.0, 0.95, 0.88];
  const warmHorizonKey: [number, number, number] = [1.0, 0.93, 0.84];
  const ch3SunKey: [number, number, number] = [0.95, 0.74, 0.52];
  const ch45GrazingKey: [number, number, number] = [0.78, 0.86, 0.98];
  const warmDawnKey: [number, number, number] = [0.98, 0.72, 0.44];

  const originKeyPos: Vec3Tuple = { x: 14.5, y: 8.2, z: -0.2 };
  const descentBacklitKeyPos: Vec3Tuple = { x: 5.5, y: 12.0, z: -24.0 };
  const spaceKeyPos = lerpVec3(originKeyPos, descentBacklitKeyPos, horizonGlow);

  // Ch 03 grazing key light aligned with the low distant sun at (25, 16.5, -185)
  const ch3KeyPos: Vec3Tuple = { x: 24.0, y: 15.0, z: -72.0 };
  // Ch 04-05 side-rear grazing light sculpting artifact bevels & canyon ridges
  const ch45KeyPos: Vec3Tuple = { x: 15.5, y: 11.5, z: -26.0 };
  // Ch 06 sunrise grazing light aligned with the dawn sun at (24, 14.5, -172)
  const ch6KeyPos: Vec3Tuple = { x: 24.0, y: 14.5, z: -78.0 };

  const signalBlend = smoothstep(0.47, 0.58, p);
  const terrainActiveKeyPos = lerpVec3(
    lerpVec3(ch3KeyPos, ch45KeyPos, signalBlend),
    ch6KeyPos,
    horizonT
  );
  const keyLightPos = lerpVec3(spaceKeyPos, terrainActiveKeyPos, terrainOpacity);

  // Direct shadow frustum toward planet origin in space, and toward artifact basin in terrain chapters
  const keyLightTarget = lerpVec3(
    { x: 0, y: 0, z: 0 },
    { x: 0, y: -0.8, z: -18.0 },
    terrainOpacity
  );

  const spaceFillPos: Vec3Tuple = { x: -13.0, y: -4.5, z: -8.0 };
  const terrainRimPos: Vec3Tuple = { x: -18.0, y: 8.0, z: 12.0 };
  const rimLightPos = lerpVec3(spaceFillPos, terrainRimPos, terrainOpacity);

  const coolFillBlue: [number, number, number] = [0.20, 0.42, 0.76];
  const descentRimBlue: [number, number, number] = [0.06, 0.42, 1.0];
  const slateFillBlue: [number, number, number] = [0.28, 0.45, 0.68];
  const dawnFillBlue: [number, number, number] = [0.34, 0.48, 0.70];
  const spaceOrDescentRim = lerpColor(coolFillBlue, descentRimBlue, horizonGlow);
  const terrainFillColor = lerpColor(slateFillBlue, dawnFillBlue, horizonT);
  const rimLightColor = lerpColor(spaceOrDescentRim, terrainFillColor, terrainOpacity);

  // Keep ambient illumination restrained across terrain chapters so valleys remain dark & substantial
  const ambientIntensity =
    lerp(0.052, 0.16, terrainOpacity) -
    horizonGlow * 0.025 +
    atmosphereDensity * 0.02 +
    horizonT * 0.05;

  const terrainKeyIntensity = lerp(2.15, 1.75, signalBlend) + horizonT * 0.75;
  const keyLightIntensity =
    lerp(4.8 - horizonGlow * 0.45, terrainKeyIntensity, terrainOpacity);

  const spaceKeyColor = lerpColor(spaceStarColor, warmHorizonKey, horizonGlow * 0.75);
  const terrainKeyColor = lerpColor(
    lerpColor(ch3SunKey, ch45GrazingKey, signalBlend),
    warmDawnKey,
    horizonT
  );
  const keyLightColor = lerpColor(spaceKeyColor, terrainKeyColor, terrainOpacity);

  const rimLightIntensity =
    lerp(0.30 + horizonGlow * 0.42, 0.48 + signalBlend * 0.25 + horizonT * 0.35, terrainOpacity);

  // Sky dome atmospheric solar scattering direction & strength (aligned with visible sun)
  const skyScatterDir =
    horizonT > 0.02
      ? { x: horizonSunPos.x, y: Math.max(2.0, horizonSunPos.y), z: horizonSunPos.z }
      : isCh3SunPhase
        ? ch3SkySunPos
        : ch2HorizonSunPos;
  const skyScatterStrength = clamp01(
    ch2HorizonSunOpacity * 0.08 + ch3SkySunOpacity * 0.44 + horizonT * 0.85
  );

  return {
    cameraPos,
    lookAt,
    fov,
    planetScale,
    planetPos,
    planetOpacity,
    orbitalBeltOpacity,
    skySunOpacity,
    skySunPos,
    skySunScale,
    spacecraftOpacity,
    spacecraftPos,
    spacecraftRot,
    spacecraftScale,
    asteroidsOpacity,
    cloudVeilOpacity,
    environmentIntensity,
    atmosphereDensity,
    terrainOpacity,
    artifactOpacity,
    sunElevation,
    sunIntensity,
    horizonSunPos,
    fogDensity,
    fogColor,
    skyColor,
    ambientIntensity,
    keyLightIntensity,
    keyLightColor,
    keyLightPos,
    keyLightTarget,
    rimLightIntensity,
    rimLightColor,
    rimLightPos,
    starOpacity: clamp01(starOpacity),
    skyboxOpacity: clamp01(skyboxOpacity),
    horizonGlow: clamp01(horizonGlow),
    skySunCoronaBoost,
    skyScatterDir,
    skyScatterStrength,
  };
}

export type OrbitalLayer = 'back' | 'mid' | 'fg';

export interface OrbitalBeltAsteroidSpec {
  id: number;
  layer: OrbitalLayer;
  variant: number;
  toneIndex: number;
  radius: number;
  baseAngle: number;
  planeOffset: number;
  scale: number;
  aspect: [number, number, number];
  angularSpeed: number;
  tumbleInit: [number, number, number];
  tumbleSpeed: [number, number, number];
  bobAmp: number;
  phase: number;
}

const ORBITAL_BELT_TILT_X = (-62 * Math.PI) / 180;
const ORBITAL_BELT_TILT_Y = (-10 * Math.PI) / 180;
const ORBITAL_BELT_TILT_Z = (-15 * Math.PI) / 180;
const COS_TX = Math.cos(ORBITAL_BELT_TILT_X);
const SIN_TX = Math.sin(ORBITAL_BELT_TILT_X);
const COS_TY = Math.cos(ORBITAL_BELT_TILT_Y);
const SIN_TY = Math.sin(ORBITAL_BELT_TILT_Y);
const COS_TZ = Math.cos(ORBITAL_BELT_TILT_Z);
const SIN_TZ = Math.sin(ORBITAL_BELT_TILT_Z);

function seededUnit(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Generates deterministic sparse, clustered orbital asteroid fragments around the full 360deg circumference
 * of the Chapter 01 planet using all 10 sculpted rock variants from asteroids.glb.
 */
export function generateOrbitalBeltSpecs(compact = false): OrbitalBeltAsteroidSpec[] {
  const backAnglesDegFull = [
    21, 23, 26, 29, 32, 36, 40, 44, 49, 54, 60,
    72, 75, 79, 83, 87, 92, 97, 102, 107, 113, 118,
    128, 132, 136, 140, 144, 148, 152, 156, 159,
    24, 28, 34, 38, 46, 52, 57, 74, 81, 89, 95,
    104, 110, 116, 130, 138, 145, 151, 157,
    22, 31, 42, 51, 77, 85, 99, 109, 134, 142,
    154, 63, 121, 35, 91, 147,
  ];

  const midAnglesDegFull = [
    -16, -11, -6, -1, 4, 9, 13, -13, 2, 11,
    165, 170, 175, 180, 185, 190, 196, 202, 172, 188,
  ];

  const fgAnglesDegFull = [
    220, 229, 240, 253, 266, 280, 294, 306, 316, 325,
  ];

  const backAngles = compact
    ? backAnglesDegFull.filter((_, idx) => idx % 2 === 0)
    : backAnglesDegFull;
  const midAngles = compact
    ? midAnglesDegFull.filter((_, idx) => idx % 2 === 0)
    : midAnglesDegFull;
  const fgAngles = compact
    ? fgAnglesDegFull.filter((_, idx) => idx % 2 === 0)
    : fgAnglesDegFull;

  const specs: OrbitalBeltAsteroidSpec[] = [];
  let idCounter = 0;

  const pushSpec = (layer: OrbitalLayer, deg: number, idx: number) => {
    const seed =
      idCounter * 19 + idx * 11 + (layer === 'back' ? 5 : layer === 'mid' ? 53 : 101);
    const u1 = seededUnit(seed + 1);
    const u2 = seededUnit(seed + 2);
    const u3 = seededUnit(seed + 3);
    const u4 = seededUnit(seed + 4);
    const u5 = seededUnit(seed + 5);

    const radAngle = (deg * Math.PI) / 180;
    const onLeftSide = Math.cos(radAngle) < -0.25;

    let radius: number;
    let planeOffset: number;
    let scale: number;

    if (layer === 'back') {
      if (compact) {
        radius = onLeftSide ? 3.92 + u1 * 0.56 : 4.08 + u1 * 1.15;
        planeOffset = -0.85 + u2 * 1.7;
      } else {
        radius = onLeftSide ? 3.95 + u1 * 0.72 : 4.18 + u1 * 1.75;
        planeOffset = -0.95 + u2 * 1.9;
      }
      const isHeroRock = idx % 9 === 3;
      const isMedium = idx % 4 === 1;
      scale = isHeroRock
        ? 0.195 + u3 * 0.065
        : isMedium
          ? 0.115 + u3 * 0.048
          : 0.056 + u3 * 0.045;
    } else if (layer === 'mid') {
      if (compact) {
        radius = onLeftSide ? 3.92 + u1 * 0.48 : 4.05 + u1 * 0.92;
        planeOffset = (u2 - 0.5) * 1.75;
      } else {
        radius = onLeftSide ? 3.96 + u1 * 0.62 : 4.16 + u1 * 1.35;
        planeOffset = (u2 - 0.5) * 1.85;
      }
      const isHeroRock = idx === 2 || idx === 12 || idx === 16;
      const isMedium = idx % 3 === 0;
      scale = isHeroRock
        ? 0.185 + u3 * 0.058
        : isMedium
          ? 0.112 + u3 * 0.046
          : 0.058 + u3 * 0.048;
    } else {
      radius = compact
        ? onLeftSide
          ? 4.12 + u1 * 0.42
          : 4.30 + u1 * 0.68
        : onLeftSide
          ? 4.22 + u1 * 0.52
          : 4.42 + u1 * 1.05;
      planeOffset = -0.35 + u2 * 1.15;
      scale = idx % 4 === 1 ? 0.105 + u3 * 0.032 : 0.060 + u3 * 0.036;
    }

    const baseOmega = 0.015 / Math.pow(radius / 4.8, 1.3);
    const angularSpeed = baseOmega * (0.78 + u4 * 0.44);

    specs.push({
      id: idCounter++,
      layer,
      variant: Math.floor(u5 * 10) % 10,
      toneIndex: Math.floor(seededUnit(seed + 9) * 4) % 4,
      radius,
      baseAngle: radAngle,
      planeOffset,
      scale,
      aspect: [
        0.78 + seededUnit(seed + 11) * 0.48,
        0.68 + seededUnit(seed + 12) * 0.46,
        0.74 + seededUnit(seed + 13) * 0.48,
      ],
      angularSpeed,
      tumbleInit: [u1 * Math.PI * 2, u2 * Math.PI * 2, u3 * Math.PI * 2],
      tumbleSpeed: [
        (seededUnit(seed + 14) - 0.5) * 0.085,
        (seededUnit(seed + 15) - 0.5) * 0.095,
        (seededUnit(seed + 16) - 0.5) * 0.075,
      ],
      bobAmp: 0.025 + u4 * 0.045,
      phase: u5 * Math.PI * 2,
    });
  };

  backAngles.forEach((deg, idx) => pushSpec('back', deg, idx));
  midAngles.forEach((deg, idx) => pushSpec('mid', deg, idx));
  fgAngles.forEach((deg, idx) => pushSpec('fg', deg, idx));

  return specs;
}

export function evaluateOrbitalAsteroidTransform(
  spec: OrbitalBeltAsteroidSpec,
  elapsed: number,
  scrollProgress: number
): {
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  scale: Vec3Tuple;
} {
  const parallaxT = clamp01(scrollProgress / 0.16);
  const parallaxAngle =
    spec.layer === 'fg'
      ? 0.16 * parallaxT
      : spec.layer === 'mid'
        ? 0.035 * parallaxT
        : -0.025 * parallaxT;
  const parallaxZ =
    spec.layer === 'fg'
      ? 0.42 * parallaxT
      : spec.layer === 'mid'
        ? 0.05 * parallaxT
        : -0.18 * parallaxT;

  const angle = spec.baseAngle + elapsed * spec.angularSpeed + parallaxAngle;
  const r = spec.radius + Math.sin(elapsed * 0.22 + spec.phase) * 0.045;
  const x0 = r * Math.cos(angle);
  const y0 = r * Math.sin(angle);
  const z0 = spec.planeOffset + Math.cos(elapsed * 0.28 + spec.phase) * spec.bobAmp;

  const x1 = x0 * COS_TY + z0 * SIN_TY;
  const y1 = y0;
  const z1 = -x0 * SIN_TY + z0 * COS_TY;

  const x2 = x1;
  const y2 = y1 * COS_TX - z1 * SIN_TX;
  const z2 = y1 * SIN_TX + z1 * COS_TX;

  const position: Vec3Tuple = {
    x: x2 * COS_TZ - y2 * SIN_TZ,
    y: x2 * SIN_TZ + y2 * COS_TZ,
    z: z2 + parallaxZ,
  };

  const rotation: Vec3Tuple = {
    x: spec.tumbleInit[0] + elapsed * spec.tumbleSpeed[0],
    y: spec.tumbleInit[1] + elapsed * spec.tumbleSpeed[1],
    z: spec.tumbleInit[2] + elapsed * spec.tumbleSpeed[2],
  };

  const scale: Vec3Tuple = {
    x: spec.scale * spec.aspect[0],
    y: spec.scale * spec.aspect[1],
    z: spec.scale * spec.aspect[2],
  };

  return { position, rotation, scale };
}

export function computeArtifactEnergy(
  activated: boolean,
  activationBlend: number,
  elapsedTime: number
): {
  gimbalSpeed: number;
  corePulse: number;
  ringExpansion: number;
  amberEmissive: number;
} {
  const b = clamp01(activationBlend);
  const pulseBase = 0.5 + 0.5 * Math.sin(elapsedTime * (activated ? 3.2 : 1.1));
  return {
    gimbalSpeed: lerp(0.28, 1.65, b),
    corePulse: lerp(0.45, 2.4, b) + pulseBase * lerp(0.15, 0.75, b),
    ringExpansion: b * (0.5 + 0.5 * Math.sin(elapsedTime * 2.4)),
    amberEmissive: lerp(0.55, 2.6, b),
  };
}
