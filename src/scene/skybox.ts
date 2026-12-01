import * as THREE from 'three';
import { createDeepSpaceSkyboxMaterial } from './shaders';

export const SKYBOX_IMAGE_URL = '/assets/skybox.jpg';

export interface DeepSpaceSkyboxHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  isLoaded: () => boolean;
  load: (onSettled: (loaded: boolean) => void) => void;
  update: (
    cameraPos: THREE.Vector3,
    elapsed: number,
    opacity: number,
    atmosphereDensity: number,
    terrainOpacity: number,
    skyColor: THREE.Color
  ) => void;
  dispose: () => void;
}

/**
 * Builds an inverted spherical deep-space backdrop mapped from /assets/skybox.jpg.
 * - Single shared texture upload with mobile maxTextureSize guard (clamped on compact GPUs).
 * - Preserves 3:2 astrophotography aspect ratio without polar pinch or visible seams.
 * - Never injects IBL into scene.environment so planet terminator shadows remain crisp.
 */
export function buildDeepSpaceSkybox(
  maxAnisotropy: number,
  maxTextureSize: number,
  compactDevice: boolean
): DeepSpaceSkyboxHandle {
  const geometry = new THREE.SphereGeometry(240, 64, 48);
  const material = createDeepSpaceSkyboxMaterial();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'deep_space_skybox';
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  mesh.visible = false;

  let loaded = false;
  let disposed = false;
  let activeTexture: THREE.Texture | null = null;
  let loadStarted = false;

  const configureTexture = (tex: THREE.Texture) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.MirroredRepeatWrapping;
    tex.wrapT = THREE.MirroredRepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = Math.min(4, maxAnisotropy);
    tex.needsUpdate = true;
  };

  const load = (onSettled: (didLoad: boolean) => void) => {
    if (loadStarted) return;
    loadStarted = true;

    const img = new Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      if (disposed) return;

      // Guard mobile / low-VRAM GPUs against exceeding MAX_TEXTURE_SIZE (or bloated 6K textures)
      const cap = compactDevice
        ? Math.min(2048, maxTextureSize || 2048)
        : Math.min(4096, maxTextureSize || 4096);

      let tex: THREE.Texture;
      if ((img.naturalWidth > cap || img.naturalHeight > cap) && typeof document !== 'undefined') {
        const scale = cap / Math.max(img.naturalWidth, img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          tex = new THREE.CanvasTexture(canvas);
        } else {
          tex = new THREE.Texture(img);
        }
      } else {
        tex = new THREE.Texture(img);
      }

      configureTexture(tex);
      activeTexture = tex;
      material.uniforms.uMap.value = tex;
      loaded = true;
      onSettled(true);
    };

    img.onerror = () => {
      if (disposed) return;
      loaded = false;
      onSettled(false);
    };

    img.src = SKYBOX_IMAGE_URL;
  };

  const update = (
    cameraPos: THREE.Vector3,
    elapsed: number,
    opacity: number,
    atmosphereDensity: number,
    terrainOpacity: number,
    skyColor: THREE.Color
  ) => {
    const visible = loaded && opacity > 0.005;
    mesh.visible = visible;
    if (!visible) return;

    // Follow camera position so skybox behaves as optical infinity
    mesh.position.copy(cameraPos);

    // Ch 01 deep-space crispness -> Ch 02 atmospheric veil softness -> Ch 03 crisp alien night sky
    const ch3Boost = terrainOpacity * (1 - atmosphereDensity);
    material.uniforms.uOpacity.value = opacity;
    material.uniforms.uExposure.value =
      1.04 - atmosphereDensity * 0.42 + ch3Boost * 0.14;
    material.uniforms.uAtmoWash.value = atmosphereDensity * 0.72;
    material.uniforms.uSkyColor.value.copy(skyColor);
    material.uniforms.uDriftAngle.value = elapsed * 0.0018;
  };

  const dispose = () => {
    disposed = true;
    geometry.dispose();
    material.dispose();
    if (activeTexture) {
      activeTexture.dispose();
      activeTexture = null;
    }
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
