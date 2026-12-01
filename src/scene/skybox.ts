import * as THREE from 'three';
import { createDeepSpaceSkyboxMaterial } from './shaders';

export const SKYBOX_IMAGE_URL = '/assets/skybox.jpg';

export interface DeepSpaceSkyboxUpdateParams {
  cameraPos: THREE.Vector3;
  scrollProgress: number;
  skyColor: THREE.Color;
  horizonGlow: number;
  atmosphereDensity: number;
  terrainOpacity: number;
  sunDir?: THREE.Vector3;
  sunScatterStrength?: number;
}

export interface DeepSpaceSkyboxHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  isLoaded: () => boolean;
  load: (onSettled: (loaded: boolean) => void) => void;
  update: (params: DeepSpaceSkyboxUpdateParams) => void;
  dispose: () => void;
}

const _zenithCol = new THREE.Color();
const _midSkyCol = new THREE.Color();
const _horizonCol = new THREE.Color();
const _sunGlowCol = new THREE.Color();
const _deepSpaceZenith = new THREE.Color(0.0008, 0.0012, 0.0022);
const _deepSpaceMid = new THREE.Color(0.0015, 0.0022, 0.0040);
const _atmoSpaceHorizon = new THREE.Color(0.006, 0.018, 0.044);
const _terrainZenith = new THREE.Color(0.0030, 0.0055, 0.011);
const _terrainMid = new THREE.Color(0.008, 0.015, 0.026);
const _dawnZenith = new THREE.Color(0.010, 0.020, 0.042);
const _dawnMid = new THREE.Color(0.036, 0.046, 0.074);
const _dawnHorizonWarm = new THREE.Color(0.28, 0.145, 0.064);
const _ch3SunGlow = new THREE.Color('#C47533');
const _ch6SunGlow = new THREE.Color('#D9873E');

/**
 * Unified procedural deep-space & atmospheric sky dome (optical infinity).
 * Renders pitch-black/charcoal cosmos in Ch 01-02, deep nocturnal alien sky in Ch 03-05,
 * and cool-to-amber dawn horizon in Ch 06.
 */
export function buildDeepSpaceSkybox(
  _maxAnisotropy: number,
  _maxTextureSize: number,
  compactDevice: boolean
): DeepSpaceSkyboxHandle {
  const segW = compactDevice ? 32 : 48;
  const segH = compactDevice ? 20 : 32;
  const geometry = new THREE.SphereGeometry(260, segW, segH);
  const material = createDeepSpaceSkyboxMaterial();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'deep_space_skybox';
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  mesh.visible = true;

  let loaded = false;
  let disposed = false;
  let loadStarted = false;

  const load = (onSettled: (didLoad: boolean) => void) => {
    if (loadStarted) return;
    loadStarted = true;
    queueMicrotask(() => {
      if (disposed) return;
      loaded = true;
      onSettled(true);
    });
  };

  const update = ({
    cameraPos,
    scrollProgress,
    skyColor,
    horizonGlow,
    atmosphereDensity,
    terrainOpacity,
    sunDir,
    sunScatterStrength = 0,
  }: DeepSpaceSkyboxUpdateParams) => {
    mesh.visible = true;
    mesh.position.copy(cameraPos);

    const p = THREE.MathUtils.clamp(scrollProgress, 0, 1);
    const dawnT = THREE.MathUtils.smoothstep(p, 0.80, 0.96);

    // 1. Zenith: pitch-black/charcoal in Ch 01-02 -> midnight navy in Ch 03-05 -> cool slate-indigo in Ch 06
    _zenithCol.copy(_deepSpaceZenith).lerp(_terrainZenith, terrainOpacity);
    _zenithCol.lerp(_dawnZenith, dawnT);

    // 2. Mid-sky band: deep charcoal -> dark alien slate -> muted twilight indigo
    _midSkyCol.copy(_deepSpaceMid).lerp(_terrainMid, terrainOpacity);
    _midSkyCol.lerp(_dawnMid, dawnT);

    // 3. Horizon band: stays dark charcoal-navy in Ch 01-02, matches scene.fog in Ch 03-06
    _horizonCol.copy(_deepSpaceMid).lerp(_atmoSpaceHorizon, horizonGlow * 0.35 + atmosphereDensity * 0.45);
    _horizonCol.lerp(skyColor, terrainOpacity);
    if (dawnT > 0.001) {
      _horizonCol.lerp(_dawnHorizonWarm, dawnT * 0.56);
    }

    _sunGlowCol.copy(_ch3SunGlow).lerp(_ch6SunGlow, dawnT);

    material.uniforms.uZenithColor.value.copy(_zenithCol);
    material.uniforms.uMidSkyColor.value.copy(_midSkyCol);
    material.uniforms.uHorizonColor.value.copy(_horizonCol);
    material.uniforms.uSunGlowColor.value.copy(_sunGlowCol);
    material.uniforms.uSunGlowStrength.value = sunScatterStrength;
    material.uniforms.uHorizonBandHeight.value =
      0.18 + atmosphereDensity * 0.10 + terrainOpacity * 0.12 + dawnT * 0.18;
    material.uniforms.uOpacity.value = 1.0;

    if (sunDir) {
      material.uniforms.uSunDir.value.copy(sunDir).normalize();
    }
  };

  const dispose = () => {
    disposed = true;
    geometry.dispose();
    material.dispose();
  };

  return {
    mesh,
    material,
    isLoaded: () => loaded,
    load,
    update,
    dispose,
  };
}
