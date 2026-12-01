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
  fogDensity: number;
  fogColor: [number, number, number];
  skyColor: [number, number, number];
  ambientIntensity: number;
  keyLightIntensity: number;
  keyLightColor: [number, number, number];
  keyLightPos: Vec3Tuple;
  rimLightIntensity: number;
  rimLightColor: [number, number, number];
  rimLightPos: Vec3Tuple;
  starOpacity: number;
  skyboxOpacity: number;
  horizonGlow: number;
  skySunCoronaBoost: number;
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

/**
 * Deterministic alien terrain elevation function.
 * Creates an amphitheater of monumental ridges surrounding a flat obsidian basin
 * around (0, -18) where the ancient artifact rests flush on its dais.
 */
export function groundHeightAt(x: number, z: number): number {
  const dx = x;
  const dz = z + 18;
  const distFromBasin = Math.sqrt(dx * dx + dz * dz);

  // Smooth flat plateau around the artifact plinth (radius ~10m)
  const basinMask = smoothstep(7.5, 22.0, distFromBasin);

  // Sharp ridged-multifractal noise for craggy basalt peaks instead of smooth domes
  const r1 =
    1 - Math.abs(Math.sin(x * 0.048 + 0.55) * Math.cos(z * 0.042 - 0.25));
  const ridge1 = Math.pow(r1, 1.8);
  const r2 = 1 - Math.abs(Math.sin(x * 0.095 - z * 0.072 + 1.3));
  const ridge2 = Math.pow(r2, 1.6);
  const crag =
    Math.sin(x * 0.18 + z * 0.13) * 0.65 +
    Math.cos(z * 0.23 - x * 0.16) * 0.45;

  // Dramatic rear horizon mountain range peaking around z = -66, then dropping behind (-72 -> -104)
  // so distant celestial objects (asteroids & sky planet) sit cleanly behind the mountain silhouette.
  const rearRise = smoothstep(-26, -64, z);
  const rearFall = 1 - 0.72 * smoothstep(-72, -104, z);
  const rearEnvelope = rearRise * rearFall;

  // Keep a natural central mountain pass slightly lower for the distant planet & rising sun
  const passDip = 0.72 + 0.28 * smoothstep(6, 28, Math.abs(x));
  const rearWall =
    rearEnvelope * passDip * (11.2 + 7.4 * ridge1 + 3.8 * ridge2);

  // Lateral valley ridges flanking left and right
  const canyonWalls = smoothstep(13, 56, Math.abs(x)) * (5.2 + 5.8 * ridge1);

  const rawHeight =
    basinMask * (ridge1 * 3.8 + ridge2 * 1.9 + crag * 0.55) +
    rearWall +
    canyonWalls;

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
  // ~25% Initial Approach: Camera moves smoothly inward, planet scales naturally
  { p: 0.055, cameraPos: { x: 0.15, y: 1.45, z: 9.8 }, lookAt: { x: 2.15, y: 0.65, z: 0.0 }, fov: 42 },
  // ~50% Orbital Approach: Sweeping inward over the upper hemisphere toward curved limb
  { p: 0.11, cameraPos: { x: 1.65, y: 3.25, z: 5.45 }, lookAt: { x: 3.15, y: 1.85, z: -1.2 }, fov: 45 },
  // ~75% Horizon Reveal: Skimming upper rim, horizon curves across lower frame, sun emerges
  { p: 0.165, cameraPos: { x: 2.25, y: 4.75, z: 2.75 }, lookAt: { x: 3.85, y: 2.85, z: -3.5 }, fov: 47 },
  // 100% Ch 02 Final Composition: Wide curved blue horizon + distant sun + entering spacecraft
  { p: 0.22, cameraPos: { x: 2.35, y: 4.9, z: 2.25 }, lookAt: { x: 4.05, y: 2.55, z: -4.3 }, fov: 48 },
  // Subtle forward glide across Ch 02 viewing window before diving into Ch 03
  { p: 0.27, cameraPos: { x: 2.55, y: 4.82, z: 1.85 }, lookAt: { x: 4.15, y: 2.35, z: -5.2 }, fov: 48.5 },
];

const PORTRAIT_APPROACH_WAYPOINTS: readonly TrajectoryWaypoint[] = [
  { p: 0.0, cameraPos: { x: 0.0, y: 0.05, z: 24.4 }, lookAt: { x: 0.0, y: -2.65, z: 0.0 }, fov: 40 },
  { p: 0.055, cameraPos: { x: 0.0, y: 1.1, z: 14.8 }, lookAt: { x: 0.0, y: -0.4, z: 0.0 }, fov: 44 },
  { p: 0.11, cameraPos: { x: -0.3, y: 3.05, z: 7.6 }, lookAt: { x: 0.15, y: 1.25, z: -1.2 }, fov: 49 },
  { p: 0.165, cameraPos: { x: -0.5, y: 4.35, z: 3.45 }, lookAt: { x: 0.3, y: 2.25, z: -3.5 }, fov: 53 },
  { p: 0.22, cameraPos: { x: -0.55, y: 4.45, z: 2.55 }, lookAt: { x: 0.35, y: 2.15, z: -4.3 }, fov: 55 },
  { p: 0.27, cameraPos: { x: -0.5, y: 4.4, z: 2.1 }, lookAt: { x: 0.4, y: 2.0, z: -5.1 }, fov: 55.5 },
];

const KEYFRAMES = {
  // Ch 01: Origin (Deep Space, Planet positioned cleanly on the right 55-60% clear of left editorial copy)
  origin: {
    cameraPos: { x: -2.25, y: 0.15, z: 14.5 },
    lookAt: { x: 0.85, y: 0.0, z: 0.0 },
    fov: 40,
  },
  // Ch 02: Descent final orbital glide anchor (blends smoothly into Ch 03 Unknown)
  descent: {
    cameraPos: { x: 2.55, y: 4.82, z: 1.85 },
    lookAt: { x: 4.15, y: 2.35, z: -5.2 },
    fov: 48.5,
  },
  // Ch 03: The Unknown (Sweeping alien canyon silhouettes beneath open celestial sky)
  unknown: {
    cameraPos: { x: -3.2, y: 3.6, z: 4.8 },
    lookAt: { x: 1.2, y: 8.6, z: -34.0 },
    fov: 50,
  },
  // Ch 04: The Signal (Approaching the ancient artifact grounded in the basin)
  signal: {
    cameraPos: { x: 2.9, y: 2.2, z: -7.8 },
    lookAt: { x: -0.2, y: 0.6, z: -18.0 },
    fov: 45,
  },
  // Ch 05: Exploration (Curated observation angle)
  exploration: {
    cameraPos: { x: -4.4, y: 2.6, z: -9.8 },
    lookAt: { x: 0.2, y: 0.65, z: -18.0 },
    fov: 44,
  },
  // Ch 06: Horizon (Camera rises high above the ridge looking across mountains into the rising sun)
  horizon: {
    cameraPos: { x: 0.0, y: 17.5, z: -6.0 },
    lookAt: { x: 0.0, y: 13.5, z: -85.0 },
    fov: 48,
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

  // Continuous C1 spline across Ch 01 -> Ch 02 orbital approach (p in [0..0.27]),
  // then smoothly descending into Ch 03–06 keyframes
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

  // Portrait mobile framing refinements for Chapters 03–06 (p >= 0.42 already matches Ch03 exit cleanly)
  if (isPortrait && p >= 0.42) {
    fov = Math.min(60, fov + 7);
    cameraPos.z += 2.2;
    // Lift Ch 04 artifact framing cleanly into upper half above bottom mobile narrative overlay
    const signalLift = smoothstep(0.46, 0.56, p) * (1 - smoothstep(0.68, 0.78, p));
    lookAt.y -= signalLift * 2.35;
    cameraPos.z += signalLift * 2.05;
    cameraPos.y += signalLift * 0.35;
  }

  // Exploration Chapter 05 focus overrides blended smoothly when in chapter 05 range
  const explorationWeight =
    smoothstep(0.65, 0.72, p) * (1 - smoothstep(0.81, 0.87, p));

  if (explorationWeight > 0.001 && explorationFocus) {
    let focusPos = KEYFRAMES.exploration.cameraPos;
    let focusLook = KEYFRAMES.exploration.lookAt;
    let focusFov = 44;

    if (explorationFocus === 'planet') {
      // Wide basalt valley & atmospheric horizon panorama opposite ExplorationPanel
      focusPos = isPortrait
        ? { x: -4.2, y: 4.5, z: -4.8 }
        : { x: -5.4, y: 4.6, z: -6.4 };
      focusLook = isPortrait
        ? { x: 0.2, y: -0.6, z: -24.0 }
        : { x: 2.6, y: 1.5, z: -24.0 };
      focusFov = isPortrait ? 58 : 48;
    } else if (explorationFocus === 'signal') {
      focusPos = isPortrait
        ? { x: 3.4, y: 2.8, z: -5.2 }
        : { x: 4.6, y: 2.8, z: -7.2 };
      focusLook = isPortrait
        ? { x: -0.1, y: -1.35, z: -18.0 }
        : { x: -0.9, y: 1.1, z: -18.0 };
      focusFov = isPortrait ? 55 : 46;
    } else if (explorationFocus === 'artifact') {
      // Frame the entire artifact cleanly opposite ExplorationPanel (left on desktop, upper half on mobile)
      focusPos = isPortrait
        ? { x: -1.6, y: 2.2, z: -5.0 }
        : { x: -3.2, y: 1.65, z: -8.2 };
      focusLook = isPortrait
        ? { x: 0.0, y: -1.65, z: -18.0 }
        : { x: 1.85, y: 0.9, z: -18.0 };
      focusFov = isPortrait ? 54 : 45;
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

  // Planet transforms (anchored naturally during approach; horizon curves smoothly without teleporting)
  const horizonAnchorT = smoothstep(0.08, 0.22, p);
  const portraitCompactScale =
    isPortrait && viewportAspect > 0.5 ? 0.86 : 0.96;
  const originPlanetScale = isPortrait ? portraitCompactScale : 1.12;
  const descentPlanetScale = isPortrait ? 1.18 : 1.32;

  const originPlanetPos: Vec3Tuple = isPortrait
    ? { x: 0.0, y: 0.95, z: 0.0 }
    : { x: 3.45, y: 0.02, z: 0.0 };
  const descentPlanetPos: Vec3Tuple = isPortrait
    ? { x: 0.0, y: -0.55, z: 0.0 }
    : { x: 3.45, y: -0.55, z: 0.0 };

  const planetPos = lerpVec3(originPlanetPos, descentPlanetPos, horizonAnchorT);
  const planetScale = lerp(originPlanetScale, descentPlanetScale, horizonAnchorT);
  const planetOpacity = 1 - smoothstep(0.27, 0.33, p);

  // Cool blue atmospheric rim intensifies gently when skimming close to the curved orbital horizon
  const horizonGlow =
    smoothstep(0.07, 0.18, p) * (1 - smoothstep(0.26, 0.33, p));

  // Chapter 01 Orbital Asteroid Belt passes gracefully behind camera as we advance inward toward the limb
  const orbitalBeltOpacity = 1 - smoothstep(0.06, 0.14, p);

  // Distant Sun serves BOTH:
  // 1) Ch 02 Horizon Sun (p 0.10 -> 0.29): emerges small & backlit just above the right curved planetary limb
  // 2) Ch 03 Celestial Sky Sun (p 0.31 -> 0.53): untouched behind the basalt mountain ridges
  const ch2HorizonSunOpacity =
    smoothstep(0.10, 0.17, p) * (1 - smoothstep(0.24, 0.29, p));
  const ch3SkySunOpacity =
    smoothstep(0.30, 0.37, p) * (1 - smoothstep(0.47, 0.53, p));
  const skySunOpacity = Math.max(ch2HorizonSunOpacity, ch3SkySunOpacity);

  const isCh3SunPhase = p >= 0.295;
  const ch2HorizonSunPos: Vec3Tuple = isPortrait
    ? { x: 24.5, y: -39.5, z: -144.6 }
    : { x: 96.0, y: -42.2, z: -126.0 };
  const ch3SkySunPos: Vec3Tuple = isPortrait
    ? { x: 10.5, y: 38.0, z: -155.0 }
    : { x: 40.0, y: 40.0, z: -155.0 };

  const skySunPos = isCh3SunPhase ? ch3SkySunPos : ch2HorizonSunPos;
  const skySunScale = isCh3SunPhase
    ? isPortrait
      ? 0.92
      : 1.08
    : isPortrait
      ? 0.095
      : 0.11;
  const skySunCoronaBoost = isCh3SunPhase ? 1.0 : 2.55;

  // Chapter 02 Spacecraft orbital approach & atmospheric rim reveal
  // Enters cleanly around 70-80% of transition, cruises on the right-center above the horizon clear of left text
  const spacecraftOpacity =
    smoothstep(0.13, 0.175, p) * (1 - smoothstep(0.255, 0.315, p));
  const scFlightT = smoothstep(0.13, 0.295, p);

  const scStart: Vec3Tuple = isPortrait
    ? { x: -0.18, y: 3.05, z: -1.35 }
    : { x: 4.15, y: 3.65, z: -0.45 };
  const scMid: Vec3Tuple = isPortrait
    ? { x: 0.14, y: 2.56, z: -2.75 }
    : { x: 4.88, y: 3.12, z: -2.72 };
  const scEnd: Vec3Tuple = isPortrait
    ? { x: 0.45, y: 2.24, z: -3.75 }
    : { x: 5.45, y: 2.75, z: -3.95 };

  const spacecraftPos =
    scFlightT < 0.55
      ? lerpVec3(scStart, scMid, scFlightT / 0.55)
      : lerpVec3(scMid, scEnd, (scFlightT - 0.55) / 0.45);

  // With rotationDeg [0, 90, 0] and YXZ order, local -Z is Harbinger nose and +Z is engines:
  // yaw y = -0.66 turns nose right-forward toward the distant horizon sun while exposing glowing blue stern engines on left-rear;
  // pitch x = -0.13 dips nose into orbital descent; bank z = +0.20 tilts dorsal hull toward viewer.
  const spacecraftRot: Vec3Tuple = {
    x: lerp(-0.08, -0.18, scFlightT),
    y: lerp(-0.74, -0.58, scFlightT),
    z: lerp(0.24, 0.16, scFlightT),
  };
  const spacecraftScale = (isPortrait ? 0.54 : 0.68) * lerp(0.98, 0.90, scFlightT);

  // Subtle orbital cloud wisps (kept restrained during horizon shot so ship & stars remain razor crisp,
  // peaking gently during final descent into Ch 03 atmosphere)
  const cloudVeilOpacity =
    smoothstep(0.16, 0.23, p) * 0.56 * (1 - smoothstep(0.29, 0.36, p)) +
    smoothstep(0.23, 0.28, p) * 0.44 * (1 - smoothstep(0.30, 0.36, p));

  // Chapter 03 Celestial asteroid field (strictly visible only in Ch 03)
  const asteroidsOpacity =
    smoothstep(0.29, 0.36, p) * (1 - smoothstep(0.46, 0.52, p));

  // Atmospheric veil stays crisp in Ch 02 horizon shot, then thickens briefly during lower-atmo dive (0.25 -> 0.32)
  const atmosphereDensity =
    smoothstep(0.14, 0.22, p) * 0.32 * (1 - smoothstep(0.32, 0.44, p)) +
    smoothstep(0.23, 0.29, p) * 0.62 * (1 - smoothstep(0.32, 0.42, p));

  // Terrain becomes 100% solid opaque before Chapter 03 opens so mountains cleanly occlude distant sky objects;
  // Artifact emerges cleanly as Chapter 03 transitions toward Chapter 04 Signal.
  const terrainOpacity = smoothstep(0.25, 0.35, p);
  const artifactOpacity = smoothstep(0.47, 0.56, p);

  // Studio environment intensity ramps smoothly for metallic Harbinger hull in Ch 02 while planet keeps envMap=0
  const environmentIntensity = clamp01(
    0.03 + smoothstep(0.10, 0.20, p) * 0.78 + smoothstep(0.30, 0.44, p) * 0.19
  );

  // Horizon Sun emerges cleanly above the mountain ridge in Chapter 06 (0.80 -> 0.96)
  const horizonT = smoothstep(0.80, 0.96, p);
  const sunElevation = lerp(-4.0, 25.5, horizonT);
  const sunIntensity = lerp(0.0, 3.4, horizonT);

  // Color & Fog choreography across the 6 chapters (linear-calibrated #090B10 deep space)
  const deepSpace: [number, number, number] = [0.003, 0.0038, 0.0058];
  const orbitalHorizonNavy: [number, number, number] = [0.0055, 0.011, 0.022];
  const atmoBlue: [number, number, number] = [0.022, 0.048, 0.095];
  const alienSlate: [number, number, number] = [0.018, 0.028, 0.048];
  const horizonWarm: [number, number, number] = [0.19, 0.135, 0.095];

  let skyColor: [number, number, number] = deepSpace;
  if (p < 0.23) {
    skyColor = lerpColor(deepSpace, orbitalHorizonNavy, smoothstep(0.10, 0.22, p));
  } else if (p < 0.31) {
    skyColor = lerpColor(orbitalHorizonNavy, atmoBlue, smoothstep(0.23, 0.30, p));
  } else if (p < 0.45) {
    skyColor = lerpColor(atmoBlue, alienSlate, smoothstep(0.31, 0.45, p));
  } else if (p < 0.80) {
    skyColor = alienSlate;
  } else {
    skyColor = lerpColor(alienSlate, horizonWarm, smoothstep(0.80, 0.96, p));
  }

  const fogColor = skyColor;
  let fogDensity: number;
  if (p < 0.23) {
    // Keep planetary crust, shadows & stars razor-sharp through Ch 02 horizon shot
    fogDensity = lerp(0.0012, 0.0022, smoothstep(0.10, 0.23, p));
  } else if (p < 0.31) {
    fogDensity = lerp(0.0022, 0.016, smoothstep(0.23, 0.30, p));
  } else if (p < 0.48) {
    fogDensity = lerp(0.016, 0.0028, smoothstep(0.30, 0.40, p));
  } else if (p < 0.80) {
    fogDensity = lerp(0.0028, 0.012, smoothstep(0.48, 0.62, p));
  } else {
    fogDensity = lerp(0.012, 0.007, smoothstep(0.80, 0.96, p));
  }

  // Stars stay luminous through Ch 01 & Ch 02 orbital sky, soften briefly during Ch 02->03 dive, remain crisp in Ch 03
  const originAndOrbitStars = 1 - smoothstep(0.23, 0.32, p);
  const ch3SkyStars =
    0.34 * smoothstep(0.30, 0.38, p) * (1 - smoothstep(0.50, 0.58, p));
  const starOpacity = originAndOrbitStars + ch3SkyStars + horizonT * 0.12;

  // Deep-space skybox (skybox.jpg) stays crisp across Ch 01 -> Ch 02 upper orbital sky, softens during dive, returns crisp in Ch 03
  const ch123Fade = 1 - smoothstep(0.47, 0.57, p);
  const skyboxOpacity = ch123Fade * (1 - atmosphereDensity * 0.28);

  // Lighting choreography:
  // Preserves Ch 01 planet directional starlight & terminator contrast, then swings smoothly toward
  // the distant Ch 02 horizon sun for dramatic backlit ridges and shadowed twilight curvature!
  const spaceStarColor: [number, number, number] = [1.0, 0.95, 0.88];
  const warmHorizonKey: [number, number, number] = [1.0, 0.88, 0.70];
  const coolSilver: [number, number, number] = [0.80, 0.88, 0.96];
  const warmSun: [number, number, number] = [0.98, 0.82, 0.62];

  const originKeyPos: Vec3Tuple = { x: 14.5, y: 8.2, z: -0.2 };
  const descentBacklitKeyPos: Vec3Tuple = { x: 18.5, y: 3.4, z: -14.0 };
  const spaceKeyPos = lerpVec3(originKeyPos, descentBacklitKeyPos, horizonGlow);
  const terrainKeyPos: Vec3Tuple = { x: 16.0, y: 14.0, z: 18.0 };
  const keyLightPos = lerpVec3(spaceKeyPos, terrainKeyPos, terrainOpacity);

  const spaceFillPos: Vec3Tuple = { x: -13.0, y: -4.5, z: -8.0 };
  const terrainRimPos: Vec3Tuple = { x: -14.0, y: 6.0, z: -24.0 };
  const rimLightPos = lerpVec3(spaceFillPos, terrainRimPos, terrainOpacity);

  const coolFillBlue: [number, number, number] = [0.20, 0.42, 0.76];
  const descentRimBlue: [number, number, number] = [0.28, 0.62, 1.0];
  const amberRim: [number, number, number] = [0.85, 0.54, 0.24];
  const spaceOrDescentRim = lerpColor(coolFillBlue, descentRimBlue, horizonGlow);
  const rimLightColor = lerpColor(spaceOrDescentRim, amberRim, terrainOpacity);

  const ambientIntensity =
    lerp(0.052, 0.42, terrainOpacity) + horizonGlow * 0.015 + atmosphereDensity * 0.06 + horizonT * 0.35;
  const keyLightIntensity =
    Math.max(1.35, lerp(4.8, 1.48, terrainOpacity) - horizonGlow * 0.25) +
    horizonT * 1.6;
  const baseKeyColor = lerpColor(
    lerpColor(spaceStarColor, warmHorizonKey, horizonGlow * 0.8),
    coolSilver,
    terrainOpacity
  );
  const keyLightColor = lerpColor(baseKeyColor, warmSun, smoothstep(0.55, 0.92, p));
  const rimLightIntensity =
    lerp(0.30, 1.15, terrainOpacity) + horizonGlow * 0.68 + horizonT * 0.9;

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
    fogDensity,
    fogColor,
    skyColor,
    ambientIntensity,
    keyLightIntensity,
    keyLightColor,
    keyLightPos,
    rimLightIntensity,
    rimLightColor,
    rimLightPos,
    starOpacity: clamp01(starOpacity),
    skyboxOpacity: clamp01(skyboxOpacity),
    horizonGlow: clamp01(horizonGlow),
    skySunCoronaBoost,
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
 * Distribution target: 96 desktop / 48 compact, ~69% back, ~21% mid, ~10% fg.
 */
export function generateOrbitalBeltSpecs(compact = false): OrbitalBeltAsteroidSpec[] {
  // With TILT_X = -62deg:
  // - Upper rear arc (20deg..160deg) projects BEHIND the planet (z < -0.5) & arches around upper limbs
  // - Flanks (-16deg..14deg and 164deg..204deg) wrap left and right orbital edges (mid)
  // - Lower front arc (218deg..326deg) passes gracefully across foreground (z > 2.0)
  // Irregular clusters with natural open gaps (not a uniform Saturn-like ring):
  const backAnglesDegFull = [
    21, 23, 26, 29, 32, 36, 40, 44, 49, 54, 60,
    72, 75, 79, 83, 87, 92, 97, 102, 107, 113, 118,
    128, 132, 136, 140, 144, 148, 152, 156, 159,
    24, 28, 34, 38, 46, 52, 57, 74, 81, 89, 95,
    104, 110, 116, 130, 138, 145, 151, 157,
    22, 31, 42, 51, 77, 85, 99, 109, 134, 142,
    154, 63, 121, 35, 91, 147,
  ]; // 66 back (68.75%)

  const midAnglesDegFull = [
    -16, -11, -6, -1, 4, 9, 13, -13, 2, 11,
    165, 170, 175, 180, 185, 190, 196, 202, 172, 188,
  ]; // 20 mid (20.83%)

  const fgAnglesDegFull = [
    220, 229, 240, 253, 266, 280, 294, 306, 316, 325,
  ]; // 10 fg (10.42%)

  const backAngles = compact
    ? backAnglesDegFull.filter((_, idx) => idx % 2 === 0) // 33 back (68.75%)
    : backAnglesDegFull;
  const midAngles = compact
    ? midAnglesDegFull.filter((_, idx) => idx % 2 === 0) // 10 mid (20.83%)
    : midAnglesDegFull;
  const fgAngles = compact
    ? fgAnglesDegFull.filter((_, idx) => idx % 2 === 0) // 5 fg (10.42%)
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
      // Foreground fragments remain restrained so they add depth without blocking the planet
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
  // Subtle scroll-based parallax across Chapter 01 scroll span [0 -> 0.16]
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

  // Apply orbital inclination: Y (-12deg) -> X (-56deg) -> Z (+14deg)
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
