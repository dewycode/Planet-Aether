import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EXTERNAL_ASSETS } from '../config/assets';
import {
  computeArtifactEnergy,
  DiscoveryId,
  evaluateCameraRig,
} from '../core/expedition';
import {
  AetherAssetManager,
  type LoadedAssetRecord,
} from '../scene/assetLoader';
import {
  buildAlienLandscape,
  buildArtifactGroup,
  buildAsteroidField,
  buildHorizonSun,
  buildPlanetSystem,
  buildSkySun,
  buildSpacecraftSystem,
} from '../scene/builders';
import { buildDeepSpaceSkybox } from '../scene/skybox';

export interface AetherCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
  artifactActivatedRef: React.MutableRefObject<boolean>;
  activeDiscoveryRef: React.MutableRefObject<DiscoveryId | null>;
  signalPulseBurstRef: React.MutableRefObject<number>;
  artifactYawOffsetRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
  onReady: () => void;
  onLoadingProgress?: (update: {
    snapshot?: import('../scene/assetLoader').AssetProgressSnapshot;
    webGlReady?: boolean;
  }) => void;
  onWebGLUnavailable: () => void;
  onArtifactClick: () => void;
  onHoverArtifact: (hovering: boolean) => void;
}

// Pre-allocated scratch math helpers (zero GC inside render loop)
const _camPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _skyCol = new THREE.Color();
const _keyCol = new THREE.Color();
const _rimCol = new THREE.Color();
const _scatterDir = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export function AetherCanvas({
  scrollProgressRef,
  artifactActivatedRef,
  activeDiscoveryRef,
  signalPulseBurstRef,
  artifactYawOffsetRef,
  reducedMotion,
  onReady,
  onLoadingProgress,
  onWebGLUnavailable,
  onArtifactClick,
  onHoverArtifact,
}: AetherCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef({
    onReady,
    onLoadingProgress,
    onWebGLUnavailable,
    onArtifactClick,
    onHoverArtifact,
  });
  callbacksRef.current = {
    onReady,
    onLoadingProgress,
    onWebGLUnavailable,
    onArtifactClick,
    onHoverArtifact,
  };
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    let disposed = false;

    // 1. Probe WebGL availability & software-WebGL renderer string
    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) {
      callbacksRef.current.onWebGLUnavailable();
      return;
    }

    const debugExt = probeGl.getExtension('WEBGL_debug_renderer_info');
    const rendererParam = debugExt
      ? debugExt.UNMASKED_RENDERER_WEBGL
      : probeGl.RENDERER;
    const gpuName = String(probeGl.getParameter(rendererParam) || '');
    probeGl.getExtension('WEBGL_lose_context')?.loseContext();

    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      gpuName
    );

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      callbacksRef.current.onWebGLUnavailable();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090B10');
    const fog = new THREE.FogExp2('#090B10', 0.0012);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      320
    );

    // 2. Mandatory studio environment reflections via RoomEnvironment + PMREMGenerator
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3. Warm / Cool 3-Point Lighting Rig (<= 1 shadow caster)
    const hemiLight = new THREE.HemisphereLight('#7292B6', '#070A0F', 0.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#DCE6F2', 2.1);
    keyLight.position.set(16, 14, 18);
    scene.add(keyLight.target);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 95;
      keyLight.shadow.camera.left = -26;
      keyLight.shadow.camera.right = 26;
      keyLight.shadow.camera.top = 26;
      keyLight.shadow.camera.bottom = -26;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#D98A3C', 1.4);
    rimLight.position.set(-14, 6, -24);
    scene.add(rimLight);

    // 4. Procedural 3D Worlds
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const compactDevice =
      (typeof window !== 'undefined' && window.innerWidth < 768) ||
      (typeof navigator !== 'undefined' &&
        typeof navigator.hardwareConcurrency === 'number' &&
        navigator.hardwareConcurrency <= 2);
    const skybox = buildDeepSpaceSkybox(
      maxAnisotropy,
      renderer.capabilities.maxTextureSize,
      compactDevice
    );
    scene.add(skybox.mesh);

    const planet = buildPlanetSystem(maxAnisotropy, compactDevice);
    scene.add(planet.nebulaMesh);
    scene.add(planet.stars);
    scene.add(planet.group);

    const landscape = buildAlienLandscape(maxAnisotropy, compactDevice);
    scene.add(landscape.group);

    const spacecraft = buildSpacecraftSystem();
    scene.add(spacecraft.group);
    scene.add(spacecraft.cloudVeil);

    const asteroids = buildAsteroidField();
    scene.add(asteroids.group);

    const artifact = buildArtifactGroup(maxAnisotropy);
    scene.add(artifact.group);

    const skySun = buildSkySun();
    scene.add(skySun.group);

    const horizonSun = buildHorizonSun();
    scene.add(horizonSun.group);
    scene.add(horizonSun.externalEnvRoot);

    // 4b. Central lazy GLB asset manager (automatically falls back to procedural if absent)
    const assetManager = new AetherAssetManager(maxAnisotropy, isSoftwareGl, renderer);
    let planetAssetResolved = false;
    let planetRevealBlend = 0;

    const unsubscribeProgress = assetManager.onProgress((snap) => {
      if (!disposed) {
        callbacksRef.current.onLoadingProgress?.({ snapshot: snap });
      }
    });

    const attachLoadedSlot = (record: LoadedAssetRecord) => {
      if (disposed) return;
      if (record.slotId === 'planet') {
        if (record.status === 'loaded') {
          planet.attachExternalModel(record, EXTERNAL_ASSETS.planet);
        } else {
          planet.activateProceduralFallback();
        }
        planetAssetResolved = true;
        return;
      }
      if (record.status !== 'loaded') return;
      if (record.slotId === 'spacecraft') {
        spacecraft.attachExternalModel(record, EXTERNAL_ASSETS.spacecraft);
      } else if (record.slotId === 'asteroids') {
        planet.attachExternalBelt(record);
        asteroids.attachExternalModel(record, EXTERNAL_ASSETS.asteroids);
      } else if (record.slotId === 'sun') {
        skySun.attachExternalModel(record);
      } else if (record.slotId === 'terrainTexture') {
        landscape.attachTerrainTextures(record, artifact.daisMaterial);
      } else if (record.slotId === 'landscape') {
        landscape.attachExternalTerrain(record);
      } else if (record.slotId === 'floatingRocks') {
        landscape.attachExternalRocks(record, EXTERNAL_ASSETS.floatingRocks);
      } else if (record.slotId === 'artifact') {
        artifact.attachExternalModel(record, EXTERNAL_ASSETS.artifact);
      } else if (record.slotId === 'horizon') {
        horizonSun.attachExternalModel(record);
      }
    };
    assetManager.preloadForProgress(scrollProgressRef.current, attachLoadedSlot);

    let skyboxSettled = false;
    skybox.load(() => {
      if (!disposed) {
        skyboxSettled = true;
      }
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 5. Pointer tracking, dragging in Chapter 05 Artifact view, and raycasting
    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const ndcPointer = new THREE.Vector2();
    let isDraggingArtifact = false;
    let lastDragX = 0;
    let lastRaycastMs = 0;
    let contextLost = false;

    const handlePointerMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointerTarget.x = (e.clientX / w) * 2 - 1;
      pointerTarget.y = -(e.clientY / h) * 2 + 1;

      if (isDraggingArtifact) {
        const dx = e.clientX - lastDragX;
        lastDragX = e.clientX;
        artifactYawOffsetRef.current += dx * 0.01;
      }

      const now = performance.now();
      if (now - lastRaycastMs > 60 && scrollProgressRef.current > 0.45 && scrollProgressRef.current < 0.88) {
        lastRaycastMs = now;
        ndcPointer.set(pointerTarget.x, pointerTarget.y);
        raycaster.setFromCamera(ndcPointer, camera);
        const hits = raycaster.intersectObject(artifact.colliderMesh, false);
        callbacksRef.current.onHoverArtifact(hits.length > 0);
      } else if (scrollProgressRef.current <= 0.45 || scrollProgressRef.current >= 0.88) {
        callbacksRef.current.onHoverArtifact(false);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      ndcPointer.set((e.clientX / w) * 2 - 1, -(e.clientY / h) * 2 + 1);

      if (
        scrollProgressRef.current >= 0.68 &&
        scrollProgressRef.current <= 0.88 &&
        activeDiscoveryRef.current === 'artifact'
      ) {
        isDraggingArtifact = true;
        lastDragX = e.clientX;
      }

      if (scrollProgressRef.current > 0.48 && scrollProgressRef.current < 0.88) {
        raycaster.setFromCamera(ndcPointer, camera);
        const hits = raycaster.intersectObject(artifact.colliderMesh, false);
        if (hits.length > 0) {
          callbacksRef.current.onArtifactClick();
        }
      }
    };

    const handlePointerUp = () => {
      isDraggingArtifact = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);

    // 6. Resize listener
    const handleResize = () => {
      if (!container) return;
      const width = container.clientWidth || window.innerWidth;
      const height = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    window.addEventListener('resize', handleResize);

    // 7. WebGL context loss safety
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // 8. Animation Loop with Software-WebGL afterDraw pacing
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let smoothProgress = scrollProgressRef.current;
    let smoothActivation = artifactActivatedRef.current ? 1 : 0;
    let firstFrameSignaled = false;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      if (contextLost) {
        frameId = isSoftwareGl
          ? window.setTimeout(tick, 200)
          : requestAnimationFrame(tick);
        return;
      }

      const now = performance.now();
      const wallDt = Math.max(0.001, (now - lastTime) / 1000);
      const dt = Math.min(0.05, wallDt);
      const dampDt = Math.min(isSoftwareGl ? 0.35 : 0.08, wallDt);
      lastTime = now;
      if (!reducedMotionRef.current) {
        elapsed += dt;
      }

      // Exponentially damp scroll progress, pointer, and activation
      const dampSpeed = reducedMotionRef.current ? 24 : 7.5;
      if (isSoftwareGl && Math.abs(scrollProgressRef.current - smoothProgress) > 0.05) {
        smoothProgress = scrollProgressRef.current;
      } else {
        smoothProgress = THREE.MathUtils.damp(
          smoothProgress,
          scrollProgressRef.current,
          dampSpeed,
          dampDt
        );
      }
      pointerSmooth.x = THREE.MathUtils.damp(
        pointerSmooth.x,
        reducedMotionRef.current ? 0 : pointerTarget.x,
        4.5,
        dt
      );
      pointerSmooth.y = THREE.MathUtils.damp(
        pointerSmooth.y,
        reducedMotionRef.current ? 0 : pointerTarget.y,
        4.5,
        dt
      );
      smoothActivation = THREE.MathUtils.damp(
        smoothActivation,
        artifactActivatedRef.current ? 1 : 0,
        3.2,
        dt
      );

      // Decay any signal visualizer pulse burst
      if (signalPulseBurstRef.current > 0.001) {
        signalPulseBurstRef.current = THREE.MathUtils.damp(
          signalPulseBurstRef.current,
          0,
          2.2,
          dt
        );
      }

      const rig = evaluateCameraRig(
        smoothProgress,
        activeDiscoveryRef.current,
        camera.aspect,
        pointerSmooth.x,
        pointerSmooth.y
      );

      // Update camera smoothly
      _camPos.set(rig.cameraPos.x, rig.cameraPos.y, rig.cameraPos.z);
      _lookAt.set(rig.lookAt.x, rig.lookAt.y, rig.lookAt.z);
      camera.position.copy(_camPos);
      camera.lookAt(_lookAt);
      if (Math.abs(camera.fov - rig.fov) > 0.02) {
        camera.fov = rig.fov;
        camera.updateProjectionMatrix();
      }

      // Sky & Fog choreography
      _skyCol.setRGB(rig.skyColor[0], rig.skyColor[1], rig.skyColor[2]);
      (scene.background as THREE.Color).copy(_skyCol);
      fog.color.copy(_skyCol);
      fog.density = rig.fogDensity;

      // Lighting choreography (backlit distant star in deep space -> descent blue -> terrain rig)
      scene.environmentIntensity = rig.environmentIntensity;
      hemiLight.intensity = rig.ambientIntensity;
      keyLight.intensity = rig.keyLightIntensity;
      keyLight.position.set(rig.keyLightPos.x, rig.keyLightPos.y, rig.keyLightPos.z);
      keyLight.target.position.set(
        rig.keyLightTarget.x,
        rig.keyLightTarget.y,
        rig.keyLightTarget.z
      );
      keyLight.target.updateMatrixWorld();
      _keyCol.setRGB(rig.keyLightColor[0], rig.keyLightColor[1], rig.keyLightColor[2]);
      keyLight.color.copy(_keyCol);
      rimLight.intensity = rig.rimLightIntensity;
      rimLight.position.set(rig.rimLightPos.x, rig.rimLightPos.y, rig.rimLightPos.z);
      _rimCol.setRGB(rig.rimLightColor[0], rig.rimLightColor[1], rig.rimLightColor[2]);
      rimLight.color.copy(_rimCol);

      // Trigger lazy loading of any upcoming chapter GLBs & advance embedded animations
      assetManager.preloadForProgress(
        Math.max(smoothProgress, scrollProgressRef.current),
        attachLoadedSlot
      );
      if (!reducedMotionRef.current) {
        assetManager.updateMixers(dt);
      }

      // Ensure planet.glb renders 100% opaque immediately once resolved so skybox never bleeds through
      if (planetAssetResolved && planetRevealBlend < 1) {
        planetRevealBlend = 1;
      }

      // Unified procedural celestial & atmospheric sky dome
      _scatterDir.set(
        rig.skyScatterDir.x - _camPos.x,
        rig.skyScatterDir.y - _camPos.y,
        rig.skyScatterDir.z - _camPos.z
      );
      skybox.update({
        cameraPos: _camPos,
        scrollProgress: smoothProgress,
        skyColor: _skyCol,
        horizonGlow: rig.horizonGlow,
        atmosphereDensity: rig.atmosphereDensity,
        terrainOpacity: rig.terrainOpacity,
        sunDir: _scatterDir,
        sunScatterStrength: rig.skyScatterStrength,
      });

      // Keep distant star sphere anchored around camera optical infinity
      planet.stars.position.copy(_camPos);

      // Planet System & Chapter 01 Orbital Asteroid Belt
      const effectivePlanetOpacity = rig.planetOpacity * planetRevealBlend;
      planet.group.visible = planetAssetResolved && effectivePlanetOpacity > 0.005;
      planet.group.position.set(rig.planetPos.x, rig.planetPos.y, rig.planetPos.z);
      planet.group.scale.setScalar(rig.planetScale);
      planet.update(
        elapsed,
        effectivePlanetOpacity,
        rig.atmosphereDensity,
        rig.starOpacity,
        rig.orbitalBeltOpacity,
        smoothProgress,
        _dummy,
        skybox.isLoaded(),
        rig.horizonGlow,
        rig.keyLightPos
      );

      // Chapter 02 Spacecraft & Atmospheric Entry Cloud Veil
      const scVisible = rig.spacecraftOpacity > 0.01;
      const cloudVisible = rig.cloudVeilOpacity > 0.01;
      spacecraft.group.visible = scVisible;
      spacecraft.cloudVeil.visible = cloudVisible;
      if (scVisible || cloudVisible) {
        spacecraft.update(
          elapsed,
          rig.spacecraftOpacity,
          rig.cloudVeilOpacity,
          rig.spacecraftPos,
          rig.spacecraftRot,
          rig.spacecraftScale
        );
      }

      // Distant Celestial Sun (Ch 02 horizon backlight & Ch 03 distant celestial star)
      skySun.update(
        elapsed,
        rig.skySunOpacity,
        rig.skySunPos,
        rig.skySunScale,
        rig.skySunCoronaBoost
      );
      if (skySun.group.visible) {
        skySun.group.lookAt(camera.position);
      }

      asteroids.group.visible = rig.asteroidsOpacity > 0.01;
      if (asteroids.group.visible) {
        asteroids.update(elapsed, rig.asteroidsOpacity, _dummy);
      }

      // Alien Landscape & Floating Geological Formations
      landscape.group.visible = rig.terrainOpacity > 0.01;
      if (landscape.group.visible) {
        landscape.update(
          elapsed,
          rig.terrainOpacity,
          rig.atmosphereDensity,
          _dummy,
          rig.asteroidsOpacity
        );
      }

      // Ancient Artifact
      artifact.group.visible = rig.artifactOpacity > 0.01;
      if (artifact.group.visible) {
        const energyBoost = Math.min(1, smoothActivation + signalPulseBurstRef.current * 0.85);
        const energy = computeArtifactEnergy(
          artifactActivatedRef.current,
          energyBoost,
          elapsed
        );

        artifact.group.rotation.y = THREE.MathUtils.damp(
          artifact.group.rotation.y,
          artifactYawOffsetRef.current,
          6,
          dt
        );

        if (!artifact.hasExternalModel()) {
          artifact.cradleMaterial.opacity = rig.artifactOpacity;
          artifact.pylonMaterial.opacity = rig.artifactOpacity;
          artifact.gimbalMaterial.opacity = rig.artifactOpacity;
          artifact.coreMaterial.opacity = rig.artifactOpacity;
          artifact.coreMesh.rotation.y = elapsed * (0.5 + energyBoost * 1.1);
          artifact.coreMaterial.emissiveIntensity = energy.amberEmissive;
        }

        artifact.updateExtra(
          elapsed,
          energyBoost,
          rig.artifactOpacity,
          energy.gimbalSpeed
        );

        artifact.pointLight.intensity = energy.corePulse * 3.2 * rig.artifactOpacity;
        artifact.pulseMaterial.uniforms.uTime.value = elapsed;
        artifact.pulseMaterial.uniforms.uActivation.value = energyBoost;
        artifact.pulseMaterial.uniforms.uOpacity.value = rig.artifactOpacity;

        const horizonFade = 1 - THREE.MathUtils.smoothstep(smoothProgress, 0.80, 0.92);
        artifact.beamMaterial.uniforms.uTime.value = elapsed;
        artifact.beamMaterial.uniforms.uActivation.value = energyBoost;
        artifact.beamMaterial.uniforms.uOpacity.value = rig.artifactOpacity * horizonFade;
      }

      // Chapter 06 Horizon Sun & Optional Environment
      horizonSun.update(rig.horizonSunPos, rig.sunIntensity);
      if (horizonSun.group.visible) {
        horizonSun.group.lookAt(
          camera.position.x,
          horizonSun.group.position.y,
          camera.position.z
        );
      }

      renderer.render(scene, camera);

      if (!firstFrameSignaled && planetAssetResolved && skyboxSettled) {
        firstFrameSignaled = true;
        callbacksRef.current.onLoadingProgress?.({ webGlReady: true });
        callbacksRef.current.onReady();
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      unsubscribeProgress();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      assetManager.dispose();
      skybox.dispose();
      planet.dispose();
      spacecraft.dispose();
      asteroids.dispose();
      landscape.dispose();
      artifact.dispose();
      skySun.dispose();
      horizonSun.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="aether-webgl-canvas"
      className="fixed inset-0 z-0 h-full w-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
