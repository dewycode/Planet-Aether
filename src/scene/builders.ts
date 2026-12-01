import * as THREE from 'three';
import type { ExternalAssetConfig } from '../config/assets';
import {
  evaluateOrbitalAsteroidTransform,
  generateOrbitalBeltSpecs,
  groundHeightAt,
  type OrbitalBeltAsteroidSpec,
} from '../core/expedition';
import {
  applyOpacityBindings,
  type LoadedAssetRecord,
  type OpacityBinding,
} from './assetLoader';
import {
  createAtmosphereLimbMaterial,
  createAtmosphereMaterial,
  createCosmicNebulaMaterial,
  createHorizonSunMaterial,
  createPlanetaryRingMaterial,
} from './shaders';
import {
  generateParticleSprite,
  generatePlanetTextures,
  generateStarSprite,
  generateTerrainMicroTexture,
} from './textures';

function createIrregularAsteroidGeometry(variant: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const pos = geo.attributes.position;
  const phase = variant * 1.93 + 0.7;
  const skewX = ((variant % 3) - 1) * 0.18;
  const skewZ = (((variant + 1) % 3) - 1) * 0.16;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;

    // Continuous directional displacement guarantees shared corner vertices move identically (watertight)
    const n1 = Math.sin(nx * 2.9 + phase) * Math.cos(ny * 2.5 - nz * 2.1 + phase * 0.6);
    const n2 = Math.abs(Math.sin(nx * 5.2 - nz * 4.6 + phase * 1.4));
    const n3 = Math.sin(ny * 7.8 + nx * 6.4 - phase * 0.9) * 0.08;
    const ridge = Math.pow(1 - n2, 1.55);
    const radial = 0.70 + n1 * 0.22 + ridge * 0.24 + n3;

    const px = nx * radial + ny * radial * skewX;
    const py = ny * radial * (0.78 + (variant % 2) * 0.20);
    const pz = nz * radial + nx * radial * skewZ;
    pos.setXYZ(i, px, py, pz);
  }

  geo.computeVertexNormals();
  return geo;
}

export interface PlanetSystemHandle {
  group: THREE.Group;
  proceduralBodyGroup: THREE.Group;
  externalRoot: THREE.Group;
  surfaceMesh: THREE.Mesh;
  surfaceMaterial: THREE.MeshStandardMaterial;
  cloudMesh: THREE.Mesh;
  cloudMaterial: THREE.MeshStandardMaterial;
  atmosphereMaterial: THREE.ShaderMaterial;
  atmosphereLimbMaterial: THREE.ShaderMaterial;
  ringMesh: THREE.Mesh;
  ringMaterial: THREE.ShaderMaterial;
  orbitalBeltGroup: THREE.Group;
  nebulaMesh: THREE.Mesh;
  nebulaMaterial: THREE.ShaderMaterial;
  stars: THREE.Points;
  starsMaterial: THREE.PointsMaterial;
  hasExternalModel: () => boolean;
  activateProceduralFallback: () => void;
  attachExternalModel: (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => void;
  attachExternalBelt: (record: LoadedAssetRecord) => void;
  update: (
    elapsed: number,
    planetOpacity: number,
    atmosphereDensity: number,
    starOpacity: number,
    orbitalBeltOpacity: number,
    scrollProgress: number,
    dummy: THREE.Object3D,
    skyboxLoaded?: boolean,
    horizonGlow?: number,
    keyLightPos?: { x: number; y: number; z: number }
  ) => void;
  dispose: () => void;
}

export function buildPlanetSystem(
  maxAnisotropy: number,
  compactBelt = false
): PlanetSystemHandle {
  const group = new THREE.Group();
  const proceduralBodyGroup = new THREE.Group();
  proceduralBodyGroup.name = 'planet_procedural_body';
  // Never flash the procedural fallback before planet.glb load outcome settles
  proceduralBodyGroup.visible = false;
  group.add(proceduralBodyGroup);

  const externalRoot = new THREE.Group();
  externalRoot.name = 'planet_external_root';
  externalRoot.visible = false;
  group.add(externalRoot);

  const textures = generatePlanetTextures(maxAnisotropy);
  const sprite = generateStarSprite();

  // 1. Core planetary sphere (very low envMapIntensity so night side falls into deep space shadow)
  const sphereGeo = new THREE.SphereGeometry(3.2, 64, 48);
  const surfaceMaterial = new THREE.MeshStandardMaterial({
    map: textures.albedoMap,
    bumpMap: textures.bumpMap,
    bumpScale: 0.075,
    roughnessMap: textures.roughnessMap,
    roughness: 0.92,
    metalness: 0.05,
    envMapIntensity: 0.0,
    transparent: true,
    opacity: 1,
  });
  const surfaceMesh = new THREE.Mesh(sphereGeo, surfaceMaterial);
  surfaceMesh.rotation.z = THREE.MathUtils.degToRad(11.8);
  proceduralBodyGroup.add(surfaceMesh);

  // 2. Swirling atmospheric cloud deck
  const cloudGeo = new THREE.SphereGeometry(3.255, 64, 48);
  const cloudMaterial = new THREE.MeshStandardMaterial({
    map: textures.cloudsMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMaterial);
  cloudMesh.rotation.z = THREE.MathUtils.degToRad(11.8);
  proceduralBodyGroup.add(cloudMesh);

  // 3. Outer BackSide atmospheric halo + delicate FrontSide Rayleigh horizon scatter
  const atmoGeo = new THREE.SphereGeometry(3.31, 64, 48);
  const atmosphereMaterial = createAtmosphereMaterial();
  const atmoMesh = new THREE.Mesh(atmoGeo, atmosphereMaterial);
  atmoMesh.renderOrder = 1;
  group.add(atmoMesh);

  const atmoLimbGeo = new THREE.SphereGeometry(3.212, 64, 48);
  const atmosphereLimbMaterial = createAtmosphereLimbMaterial();
  const atmoLimbMesh = new THREE.Mesh(atmoLimbGeo, atmosphereLimbMaterial);
  atmoLimbMesh.renderOrder = 1;
  group.add(atmoLimbMesh);

  // 4. Optional planetary ring arc (disabled by default so the asteroid belt defines the orbital path)
  const ringGeo = new THREE.RingGeometry(4.15, 5.3, 128);
  const ringMaterial = createPlanetaryRingMaterial();
  const ringMesh = new THREE.Mesh(ringGeo, ringMaterial);
  ringMesh.rotation.x = THREE.MathUtils.degToRad(74);
  ringMesh.rotation.y = THREE.MathUtils.degToRad(-14);
  ringMesh.visible = false;
  group.add(ringMesh);

  // 5. Disable washed-out procedural nebula plane for clean deep space aesthetics
  const nebulaGeo = new THREE.PlaneGeometry(140, 92);
  const nebulaMaterial = createCosmicNebulaMaterial();
  const nebulaMesh = new THREE.Mesh(nebulaGeo, nebulaMaterial);
  nebulaMesh.position.set(4, 2, -56);
  nebulaMesh.visible = false;

  // 6. Crisp multi-magnitude pinpoint starfield at optical infinity (centered on camera each frame)
  const starCount = compactBelt ? 950 : 1450;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const colorObj = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = 185 + Math.random() * 42;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);

    const temp = Math.random();
    const brightness = 0.30 + Math.pow(Math.random(), 2.8) * 0.70;
    if (temp < 0.14) {
      colorObj.set('#F3E1C4');
    } else if (temp < 0.62) {
      colorObj.set('#EBF2FD');
    } else {
      colorObj.set('#96B9E0');
    }
    colors[i * 3] = colorObj.r * brightness;
    colors[i * 3 + 1] = colorObj.g * brightness;
    colors[i * 3 + 2] = colorObj.b * brightness;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starsMaterial = new THREE.PointsMaterial({
    size: 1.15,
    map: sprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    depthTest: true,
    fog: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const stars = new THREE.Points(starGeo, starsMaterial);
  stars.renderOrder = -99;
  stars.frustumCulled = false;

  // 4b. Sparse irregular orbital asteroid belt (instanced across 5 sculpted rocky silhouettes)
  const orbitalBeltGroup = new THREE.Group();
  orbitalBeltGroup.name = 'planet_orbital_asteroid_belt';
  group.add(orbitalBeltGroup);

  const beltMicro = generateTerrainMicroTexture(maxAnisotropy);
  const beltMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFFFFF'),
    bumpMap: beltMicro.bumpMap,
    bumpScale: 0.08,
    roughnessMap: beltMicro.roughnessMap,
    roughness: 0.84,
    metalness: 0.18,
    envMapIntensity: 0.34,
    flatShading: false,
    transparent: false,
    opacity: 1,
  });

  const beltPalette = [
    new THREE.Color('#515A68'), // Sunlit graphite
    new THREE.Color('#6F5D4A'), // Warm silicate bronze
    new THREE.Color('#3C4350'), // Basalt slate
    new THREE.Color('#626C7D'), // Cold metallic stone
  ];

  const beltSpecs = generateOrbitalBeltSpecs(compactBelt);
  const beltBuckets: OrbitalBeltAsteroidSpec[][] = [[], [], [], [], []];
  for (const spec of beltSpecs) {
    beltBuckets[spec.variant % 5].push(spec);
  }

  const beltGeos: THREE.BufferGeometry[] = [];
  const externalBeltGeos: THREE.BufferGeometry[] = [];
  let activeBeltMaterial: THREE.MeshStandardMaterial = beltMaterial;
  let externalBeltMaterial: THREE.MeshStandardMaterial | null = null;
  let beltInstancedMeshes: Array<{
    mesh: THREE.InstancedMesh;
    specs: OrbitalBeltAsteroidSpec[];
  }> = [];

  for (let v = 0; v < 5; v++) {
    const bucket = beltBuckets[v];
    const geo = createIrregularAsteroidGeometry(v);
    beltGeos.push(geo);
    if (bucket.length === 0) continue;

    const instMesh = new THREE.InstancedMesh(geo, beltMaterial, bucket.length);
    instMesh.castShadow = false;
    instMesh.receiveShadow = false;
    instMesh.frustumCulled = false;

    for (let i = 0; i < bucket.length; i++) {
      instMesh.setColorAt(i, beltPalette[bucket[i].toneIndex % beltPalette.length]);
    }
    if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;

    orbitalBeltGroup.add(instMesh);
    beltInstancedMeshes.push({ mesh: instMesh, specs: bucket });
  }

  let externalActive = false;
  let externalBindings: OpacityBinding[] = [];
  let externalSpinSpeed = 0.035;
  const externalPlanetMats: Array<{
    mat: THREE.MeshStandardMaterial;
    origColor: THREE.Color;
  }> = [];
  const _nightTint = new THREE.Color();

  const activateProceduralFallback = () => {
    if (externalActive) return;
    proceduralBodyGroup.visible = true;
    externalRoot.visible = false;
    atmoMesh.visible = true;
    atmoLimbMesh.visible = true;
    ringMesh.visible = false;
  };

  const attachExternalModel = (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => {
    if (record.status !== 'loaded' || !record.scene) return;
    externalRoot.clear();
    externalPlanetMats.length = 0;
    externalRoot.add(record.scene);
    externalRoot.visible = true;
    proceduralBodyGroup.visible = false;
    externalActive = true;
    externalBindings = record.opacityBindings;
    externalSpinSpeed = config.options?.spinSpeed ?? 0.035;

    record.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std && std.color) {
          externalPlanetMats.push({
            mat: std,
            origColor: std.color.clone(),
          });
        }
      }
    });

    const showAtmo = config.options?.keepProceduralAtmosphere ?? true;
    atmoMesh.visible = showAtmo;
    atmoLimbMesh.visible = showAtmo;
    ringMesh.visible = config.options?.keepProceduralRing ?? false;
  };

  const attachExternalBelt = (record: LoadedAssetRecord) => {
    if (record.status !== 'loaded' || !record.scene) return;

    const templates: Array<{
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
    }> = [];
    record.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry) {
        templates.push({ geometry: mesh.geometry, material: mesh.material });
      }
    });
    if (templates.length === 0) return;

    // Extract PBR maps from asteroids.glb (shares one Material_3 across all 10 asteroid meshes)
    const firstMatRaw = Array.isArray(templates[0].material)
      ? templates[0].material[0]
      : templates[0].material;
    const srcStd = firstMatRaw as THREE.MeshStandardMaterial | undefined;

    const glbBeltMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: srcStd?.map ?? null,
      normalMap: srcStd?.normalMap ?? null,
      roughnessMap: srcStd?.roughnessMap ?? null,
      roughness: 0.84,
      metalness: 0.12,
      envMapIntensity: 0.16,
      transparent: false,
      opacity: 1,
    });

    // Clear old procedural fallback belt instances and geometries
    orbitalBeltGroup.clear();
    for (const g of externalBeltGeos) g.dispose();
    externalBeltGeos.length = 0;
    if (externalBeltMaterial) {
      externalBeltMaterial.dispose();
    }
    externalBeltMaterial = glbBeltMat;
    activeBeltMaterial = glbBeltMat;

    const extPalette = [
      new THREE.Color('#A8B2BF'),
      new THREE.Color('#B5A694'),
      new THREE.Color('#8A95A5'),
      new THREE.Color('#9AA4B2'),
    ];

    const meshCount = templates.length;
    const buckets: OrbitalBeltAsteroidSpec[][] = Array.from(
      { length: meshCount },
      () => []
    );
    for (const spec of beltSpecs) {
      buckets[spec.variant % meshCount].push(spec);
    }

    const nextInstanced: Array<{
      mesh: THREE.InstancedMesh;
      specs: OrbitalBeltAsteroidSpec[];
    }> = [];

    for (let m = 0; m < meshCount; m++) {
      const bucket = buckets[m];
      if (bucket.length === 0) continue;

      const geo = templates[m].geometry.clone();
      geo.computeBoundingBox();
      const box = geo.boundingBox;
      if (box && !box.isEmpty()) {
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const inv = 1 / maxDim;
        geo.translate(-center.x, -center.y, -center.z);
        geo.scale(inv, inv, inv);
      }
      geo.computeBoundingSphere();
      externalBeltGeos.push(geo);

      const instMesh = new THREE.InstancedMesh(geo, glbBeltMat, bucket.length);
      instMesh.castShadow = false;
      instMesh.receiveShadow = false;
      instMesh.frustumCulled = false;

      for (let i = 0; i < bucket.length; i++) {
        instMesh.setColorAt(i, extPalette[bucket[i].toneIndex % extPalette.length]);
      }
      if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;

      orbitalBeltGroup.add(instMesh);
      nextInstanced.push({ mesh: instMesh, specs: bucket });
    }

    beltInstancedMeshes = nextInstanced;
  };

  const sunDirScratch = new THREE.Vector3(14.5, 8.2, -1.4).normalize();

  const update = (
    elapsed: number,
    planetOpacity: number,
    atmosphereDensity: number,
    starOpacity: number,
    orbitalBeltOpacity: number,
    scrollProgress: number,
    dummy: THREE.Object3D,
    skyboxLoaded = false,
    horizonGlow = 0,
    keyLightPos?: { x: number; y: number; z: number }
  ) => {
    const nightFactor = Math.pow(Math.max(0, Math.min(1, horizonGlow)), 0.72);
    if (externalActive) {
      externalRoot.rotation.y = elapsed * externalSpinSpeed;
      for (let i = 0; i < externalPlanetMats.length; i++) {
        const entry = externalPlanetMats[i];
        if (nightFactor > 0.001) {
          _nightTint.copy(entry.origColor).multiplyScalar(0.035);
          _nightTint.r *= 0.45;
          _nightTint.g *= 0.68;
          _nightTint.b *= 1.15;
          entry.mat.color.copy(entry.origColor).lerp(_nightTint, nightFactor);
        } else {
          entry.mat.color.copy(entry.origColor);
        }
      }
      applyOpacityBindings(externalBindings, planetOpacity);
    } else if (proceduralBodyGroup.visible) {
      surfaceMesh.rotation.y = elapsed * 0.035;
      cloudMesh.rotation.y = elapsed * 0.052;
      surfaceMaterial.color.setRGB(
        1 - nightFactor * 0.96,
        1 - nightFactor * 0.94,
        1 - nightFactor * 0.88
      );
      cloudMaterial.color.setRGB(
        1 - nightFactor * 0.94,
        1 - nightFactor * 0.90,
        1 - nightFactor * 0.82
      );
      surfaceMaterial.opacity = planetOpacity;
      cloudMaterial.opacity = planetOpacity * (0.68 + atmosphereDensity * 0.25);
    }

    if (ringMesh.visible) {
      ringMesh.rotation.z = elapsed * 0.012;
      ringMaterial.uniforms.uOpacity.value = planetOpacity;
    }
    const atmoGain = planetOpacity * (0.95 + atmosphereDensity * 0.28 + horizonGlow * 0.45);
    atmoMesh.scale.setScalar(1 + horizonGlow * 0.042);
    atmosphereMaterial.uniforms.uOpacity.value = atmoGain;
    atmosphereLimbMaterial.uniforms.uOpacity.value = atmoGain;
    atmosphereMaterial.uniforms.uHorizonGlow.value = horizonGlow;
    atmosphereLimbMaterial.uniforms.uHorizonGlow.value = horizonGlow;
    if (keyLightPos) {
      sunDirScratch.set(keyLightPos.x, keyLightPos.y, keyLightPos.z).normalize();
      atmosphereMaterial.uniforms.uSunDir.value.copy(sunDirScratch);
      atmosphereLimbMaterial.uniforms.uSunDir.value.copy(sunDirScratch);
    }

    const beltEffectiveOpacity = planetOpacity * orbitalBeltOpacity;
    orbitalBeltGroup.visible = beltEffectiveOpacity > 0.01;
    if (orbitalBeltGroup.visible) {
      const shouldBeTransparent = beltEffectiveOpacity < 0.995;
      activeBeltMaterial.opacity = beltEffectiveOpacity;
      if (activeBeltMaterial.transparent !== shouldBeTransparent) {
        activeBeltMaterial.transparent = shouldBeTransparent;
        activeBeltMaterial.needsUpdate = true;
      }

      for (let b = 0; b < beltInstancedMeshes.length; b++) {
        const { mesh, specs } = beltInstancedMeshes[b];
        for (let i = 0; i < specs.length; i++) {
          const tf = evaluateOrbitalAsteroidTransform(specs[i], elapsed, scrollProgress);
          dummy.position.set(tf.position.x, tf.position.y, tf.position.z);
          dummy.rotation.set(tf.rotation.x, tf.rotation.y, tf.rotation.z);
          dummy.scale.set(tf.scale.x, tf.scale.y, tf.scale.z);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    }

    stars.visible = starOpacity > 0.01;
    starsMaterial.opacity = starOpacity * 0.90;
    stars.rotation.y = elapsed * 0.0022;

    nebulaMesh.visible = false;
    nebulaMaterial.uniforms.uOpacity.value = 0;
  };

  const dispose = () => {
    sphereGeo.dispose();
    cloudGeo.dispose();
    atmoGeo.dispose();
    atmoLimbGeo.dispose();
    ringGeo.dispose();
    nebulaGeo.dispose();
    starGeo.dispose();
    for (const g of beltGeos) g.dispose();
    for (const g of externalBeltGeos) g.dispose();
    beltMaterial.dispose();
    if (externalBeltMaterial) externalBeltMaterial.dispose();
    beltMicro.bumpMap.dispose();
    beltMicro.roughnessMap.dispose();
    surfaceMaterial.dispose();
    cloudMaterial.dispose();
    atmosphereMaterial.dispose();
    atmosphereLimbMaterial.dispose();
    ringMaterial.dispose();
    nebulaMaterial.dispose();
    starsMaterial.dispose();
    textures.albedoMap.dispose();
    textures.bumpMap.dispose();
    textures.roughnessMap.dispose();
    textures.cloudsMap.dispose();
    sprite.dispose();
  };

  return {
    group,
    proceduralBodyGroup,
    externalRoot,
    surfaceMesh,
    surfaceMaterial,
    cloudMesh,
    cloudMaterial,
    atmosphereMaterial,
    atmosphereLimbMaterial,
    ringMesh,
    ringMaterial,
    orbitalBeltGroup,
    nebulaMesh,
    nebulaMaterial,
    stars,
    starsMaterial,
    hasExternalModel: () => externalActive,
    activateProceduralFallback,
    attachExternalModel,
    attachExternalBelt,
    update,
    dispose,
  };
}

export interface LandscapeHandle {
  group: THREE.Group;
  proceduralTerrainGroup: THREE.Group;
  externalTerrainRoot: THREE.Group;
  externalRocksRoot: THREE.Group;
  terrainMaterial: THREE.MeshStandardMaterial;
  outcropMaterial: THREE.MeshStandardMaterial;
  shardMesh: THREE.InstancedMesh;
  shardMaterial: THREE.MeshStandardMaterial;
  shardBaseData: Array<{
    x: number;
    y: number;
    z: number;
    rotX: number;
    rotY: number;
    scale: number;
    phase: number;
  }>;
  mistPoints: THREE.Points;
  mistMaterial: THREE.PointsMaterial;
  hasExternalTerrain: () => boolean;
  hasExternalRocks: () => boolean;
  attachExternalTerrain: (record: LoadedAssetRecord) => void;
  attachTerrainTextures: (
    record: LoadedAssetRecord,
    extraDaisMat?: THREE.MeshStandardMaterial
  ) => void;
  attachExternalRocks: (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => void;
  update: (
    elapsed: number,
    terrainOpacity: number,
    atmosphereDensity: number,
    dummy: THREE.Object3D,
    shardOpacity?: number
  ) => void;
  dispose: () => void;
}

export function buildAlienLandscape(
  maxAnisotropy: number,
  compactDevice = false
): LandscapeHandle {
  const group = new THREE.Group();
  const proceduralTerrainGroup = new THREE.Group();
  proceduralTerrainGroup.name = 'landscape_procedural_terrain';
  group.add(proceduralTerrainGroup);

  const externalTerrainRoot = new THREE.Group();
  externalTerrainRoot.name = 'landscape_external_terrain';
  externalTerrainRoot.visible = false;
  group.add(externalTerrainRoot);

  const externalRocksRoot = new THREE.Group();
  externalRocksRoot.name = 'landscape_external_rocks';
  externalRocksRoot.visible = false;
  group.add(externalRocksRoot);

  const micro = generateTerrainMicroTexture(maxAnisotropy);
  const sprite = generateParticleSprite();

  // 1. Wide multi-depth displaced alien terrain (z = +26 to -194) with slope & valley AO shading
  const seg = compactDevice ? 96 : 132;
  const terrainGeo = new THREE.PlaneGeometry(240, 220, seg, seg);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colorArray = new Float32Array(posAttr.count * 3);
  const cValley = new THREE.Color('#141A24');
  const cSlope = new THREE.Color('#283444');
  const cRidge = new THREE.Color('#435166');
  const cTemp = new THREE.Color();
  const eps = 1.4;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) - 84;
    posAttr.setZ(i, z);
    const h = groundHeightAt(x, z);
    posAttr.setY(i, h);

    // Estimate local slope & concavity so valleys/crevices hold natural ambient occlusion
    const hx1 = groundHeightAt(x + eps, z);
    const hx0 = groundHeightAt(x - eps, z);
    const hz1 = groundHeightAt(x, z + eps);
    const hz0 = groundHeightAt(x, z - eps);
    const avgNeighbor = 0.25 * (hx1 + hx0 + hz1 + hz0);
    const concavity = THREE.MathUtils.clamp((avgNeighbor - h) * 0.65, -0.35, 0.45);
    const dX = (hx1 - hx0) / (2 * eps);
    const dZ = (hz1 - hz0) / (2 * eps);
    const slopeSteep = 1.0 - 1.0 / Math.sqrt(dX * dX + 1.0 + dZ * dZ);

    const hNorm = THREE.MathUtils.clamp((h + 2.2) / 16.5, 0, 1);
    const shade = THREE.MathUtils.clamp(hNorm * 0.78 + slopeSteep * 0.42 - concavity * 0.35, 0, 1);
    if (shade < 0.44) {
      cTemp.copy(cValley).lerp(cSlope, shade / 0.44);
    } else {
      cTemp.copy(cSlope).lerp(cRidge, (shade - 0.44) / 0.56);
    }
    colorArray[i * 3] = cTemp.r;
    colorArray[i * 3 + 1] = cTemp.g;
    colorArray[i * 3 + 2] = cTemp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));
  terrainGeo.computeVertexNormals();

  const terrainMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: micro.bumpMap,
    bumpScale: 0.18,
    roughnessMap: micro.roughnessMap,
    roughness: 0.90,
    metalness: 0.06,
    envMapIntensity: 0.06,
    transparent: true,
    opacity: 0,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMaterial);
  terrainMesh.receiveShadow = true;
  proceduralTerrainGroup.add(terrainMesh);

  // 2. Grounded faceted basalt crags along foreground & midground canyon slopes (cast + receive shadow)
  const outcropGeo = createIrregularAsteroidGeometry(4);
  const outcropMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#273242'),
    roughness: 0.90,
    metalness: 0.08,
    envMapIntensity: 0.08,
    flatShading: true,
    transparent: true,
    opacity: 0,
  });

  const outcropCount = compactDevice ? 30 : 42;
  const outcropMesh = new THREE.InstancedMesh(
    outcropGeo,
    outcropMaterial,
    outcropCount
  );
  outcropMesh.castShadow = true;
  outcropMesh.receiveShadow = true;
  const dummyInit = new THREE.Object3D();
  const tint = new THREE.Color();

  for (let i = 0; i < outcropCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const band = i < 24 ? 0 : 1;
    const x =
      band === 0
        ? side * (9.5 + ((i * 3.1) % 24))
        : side * (14.0 + ((i * 4.7) % 34));
    const z =
      band === 0
        ? -5.0 - ((i * 4.3) % 34)
        : -34.0 - ((i * 5.9) % 44);
    const y = groundHeightAt(x, z) - 0.68;

    dummyInit.position.set(x, y, z);
    dummyInit.rotation.set(
      ((i % 5) - 2) * 0.18,
      (i * 1.17) % (Math.PI * 2),
      ((i % 3) - 1) * 0.22
    );
    const s = (band === 0 ? 0.72 : 1.15) + ((i * 0.29) % 1.1);
    dummyInit.scale.set(s * 1.32, s * (0.72 + (i % 3) * 0.26), s * 1.12);
    dummyInit.updateMatrix();
    outcropMesh.setMatrixAt(i, dummyInit.matrix);

    const shade = 0.75 + ((i * 0.13) % 0.28);
    tint.setRGB(shade, shade * 1.02, shade * 1.06);
    outcropMesh.setColorAt(i, tint);
  }
  outcropMesh.instanceMatrix.needsUpdate = true;
  if (outcropMesh.instanceColor) outcropMesh.instanceColor.needsUpdate = true;
  outcropMesh.computeBoundingSphere();
  proceduralTerrainGroup.add(outcropMesh);

  // 3. Craggy low-canyon floating monolith shards (procedural fallback for floating_rocks.glb)
  const shardGeo = createIrregularAsteroidGeometry(2);
  shardGeo.scale(0.45, 1.65, 0.42);

  const shardMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#161F2C'),
    roughness: 0.84,
    metalness: 0.12,
    envMapIntensity: 0.1,
    flatShading: true,
    transparent: true,
    opacity: 0,
  });

  const shardPositions = [
    { x: 18.5, y: 3.6, z: -28, s: 0.95 },
    { x: 23.0, y: 4.8, z: -36, s: 1.1 },
    { x: -19.5, y: 3.8, z: -32, s: 0.95 },
  ];

  const shardMesh = new THREE.InstancedMesh(
    shardGeo,
    shardMaterial,
    shardPositions.length
  );
  const shardBaseData = shardPositions.map((sp, i) => ({
    x: sp.x,
    y: sp.y,
    z: sp.z,
    rotX: 0.14 * (i % 2 === 0 ? 1 : -1),
    rotY: i * 0.9,
    scale: sp.s,
    phase: i * 1.15,
  }));
  shardMesh.frustumCulled = false;
  group.add(shardMesh);

  // 4. Subtle low-canyon atmospheric mist drift (no additive white snow dots)
  const mistCount = compactDevice ? 60 : 110;
  const mistPos = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    mistPos[i * 3] = (Math.random() - 0.5) * 56;
    mistPos[i * 3 + 1] = -1.6 + Math.random() * 3.4;
    mistPos[i * 3 + 2] = -2 - Math.random() * 64;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMaterial = new THREE.PointsMaterial({
    size: 2.6,
    map: sprite,
    color: new THREE.Color('#2B3A50'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending,
    sizeAttenuation: true,
  });
  const mistPoints = new THREE.Points(mistGeo, mistMaterial);
  group.add(mistPoints);

  let externalTerrainActive = false;
  let externalTerrainBindings: OpacityBinding[] = [];

  let externalRocksActive = false;
  let externalRockBindings: OpacityBinding[] = [];
  let externalRockBobAmp = 0.38;
  let externalRockSpinSpeed = 0.06;
  const externalRockNodes: THREE.Group[] = [];

  const attachExternalTerrain = (record: LoadedAssetRecord) => {
    if (record.status !== 'loaded' || !record.scene) return;
    externalTerrainRoot.clear();
    externalTerrainRoot.add(record.scene);
    externalTerrainRoot.visible = true;
    proceduralTerrainGroup.visible = false;
    externalTerrainActive = true;
    externalTerrainBindings = record.opacityBindings;
  };

  const attachTerrainTextures = (
    record: LoadedAssetRecord,
    extraDaisMat?: THREE.MeshStandardMaterial
  ) => {
    if (record.status !== 'loaded' || !record.scene) return;

    let srcMat: THREE.MeshStandardMaterial | null = null;
    record.scene.traverse((obj) => {
      if (srcMat) return;
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        srcMat = mat as THREE.MeshStandardMaterial;
      }
    });
    if (!srcMat) return;
    const mat = srcMat as THREE.MeshStandardMaterial;

    const configureTiledTexture = (
      tex: THREE.Texture | null | undefined,
      repeat: number
    ): THREE.Texture | null => {
      if (!tex) return null;
      const cloned = tex.clone();
      cloned.wrapS = THREE.RepeatWrapping;
      cloned.wrapT = THREE.RepeatWrapping;
      cloned.repeat.set(repeat, repeat);
      cloned.anisotropy = maxAnisotropy;
      cloned.needsUpdate = true;
      return cloned;
    };

    const tMap = configureTiledTexture(mat.map, 26);
    const tNormal = configureTiledTexture(mat.normalMap, 26);
    const tRough = configureTiledTexture(mat.roughnessMap, 26);

    if (tMap) terrainMaterial.map = tMap;
    if (tNormal) {
      terrainMaterial.normalMap = tNormal;
      terrainMaterial.normalScale.set(1.45, 1.45);
      terrainMaterial.bumpMap = null;
    }
    if (tRough) terrainMaterial.roughnessMap = tRough;
    // Calibrated nocturnal slate-basalt multiplier working harmoniously with slope/valley AO vertexColors
    terrainMaterial.color.set('#5C6F88');
    terrainMaterial.roughness = 0.90;
    terrainMaterial.metalness = 0.06;
    terrainMaterial.envMapIntensity = 0.06;
    terrainMaterial.needsUpdate = true;

    const oMap = configureTiledTexture(mat.map, 3);
    const oNormal = configureTiledTexture(mat.normalMap, 3);
    const oRough = configureTiledTexture(mat.roughnessMap, 3);
    if (oMap) outcropMaterial.map = oMap;
    if (oNormal) {
      outcropMaterial.normalMap = oNormal;
      outcropMaterial.normalScale.set(1.1, 1.1);
    }
    if (oRough) outcropMaterial.roughnessMap = oRough;
    outcropMaterial.color.set('#283444');
    outcropMaterial.envMapIntensity = 0.08;
    outcropMaterial.flatShading = false;
    outcropMaterial.needsUpdate = true;

    if (extraDaisMat) {
      const dMap = configureTiledTexture(mat.map, 2.2);
      const dNormal = configureTiledTexture(mat.normalMap, 2.2);
      const dRough = configureTiledTexture(mat.roughnessMap, 2.2);
      if (dMap) extraDaisMat.map = dMap;
      if (dNormal) {
        extraDaisMat.normalMap = dNormal;
        extraDaisMat.normalScale.set(1.15, 1.15);
        extraDaisMat.bumpMap = null;
      }
      if (dRough) extraDaisMat.roughnessMap = dRough;
      extraDaisMat.color.set('#0F141D');
      extraDaisMat.roughness = 0.95;
      extraDaisMat.metalness = 0.03;
      extraDaisMat.envMapIntensity = 0.02;
      extraDaisMat.needsUpdate = true;
    }
  };

  const attachExternalRocks = (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => {
    if (record.status !== 'loaded' || !record.scene) return;

    externalRocksRoot.clear();
    externalRockNodes.length = 0;

    // Collect distinct meshes inside floating_rocks.glb so multi-mesh packs
    // distribute across anchors while sharing geometries & materials (no duplication).
    const meshTemplates: THREE.Mesh[] = [];
    record.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshTemplates.push(obj as THREE.Mesh);
      }
    });

    externalRockBobAmp = config.options?.bobAmplitude ?? 0.38;
    externalRockSpinSpeed = config.options?.spinSpeedRock ?? 0.06;
    externalRockBindings = record.opacityBindings;

    if (meshTemplates.length === 0) {
      return;
    }

    // Preserve root autoFit & configured transform scale
    const rootScale = record.scene.scale.clone();
    const innerPivot = record.scene.children[0];
    const pivotScale = innerPivot ? innerPivot.scale.clone() : new THREE.Vector3(1, 1, 1);

    for (let i = 0; i < shardBaseData.length; i++) {
      const sd = shardBaseData[i];
      const anchor = new THREE.Group();
      anchor.position.set(sd.x, sd.y, sd.z);
      anchor.rotation.set(sd.rotX, sd.rotY, 0);
      anchor.scale.setScalar(sd.scale);

      if (meshTemplates.length === 1) {
        // Single rock formation GLB: clone hierarchy sharing BufferGeometry & Material refs
        const instance = i === 0 ? record.scene : record.scene.clone(true);
        anchor.add(instance);
      } else {
        // Multi-rock GLB: assign distinct rock meshes round-robin without cloning geometry
        const tpl = meshTemplates[i % meshTemplates.length];
        const clonedMesh = new THREE.Mesh(tpl.geometry, tpl.material);
        clonedMesh.castShadow = tpl.castShadow;
        clonedMesh.receiveShadow = tpl.receiveShadow;
        // Estimate normalized scale from GLB root
        const worldScale = new THREE.Vector3();
        tpl.getWorldScale(worldScale);
        clonedMesh.scale.copy(worldScale).multiply(rootScale).multiply(pivotScale);
        anchor.add(clonedMesh);
      }

      externalRocksRoot.add(anchor);
      externalRockNodes.push(anchor);
    }

    shardMesh.visible = false;
    externalRocksRoot.visible = true;
    externalRocksActive = true;
  };

  const update = (
    elapsed: number,
    terrainOpacity: number,
    atmosphereDensity: number,
    dummy: THREE.Object3D,
    shardOpacity = 0
  ) => {
    if (externalTerrainActive) {
      applyOpacityBindings(externalTerrainBindings, terrainOpacity);
    } else {
      const shouldBeTransparent = terrainOpacity < 0.995;
      terrainMaterial.opacity = terrainOpacity;
      outcropMaterial.opacity = terrainOpacity;
      if (terrainMaterial.transparent !== shouldBeTransparent) {
        terrainMaterial.transparent = shouldBeTransparent;
        terrainMaterial.depthWrite = !shouldBeTransparent;
        terrainMaterial.needsUpdate = true;
      }
      if (outcropMaterial.transparent !== shouldBeTransparent) {
        outcropMaterial.transparent = shouldBeTransparent;
        outcropMaterial.depthWrite = !shouldBeTransparent;
        outcropMaterial.needsUpdate = true;
      }
    }

    mistMaterial.opacity = terrainOpacity * (0.045 + atmosphereDensity * 0.045);
    mistPoints.position.x = Math.sin(elapsed * 0.07) * 1.1;

    const effectiveShardOpacity = terrainOpacity * shardOpacity;
    if (externalRocksActive) {
      externalRocksRoot.visible = effectiveShardOpacity > 0.01;
      applyOpacityBindings(externalRockBindings, effectiveShardOpacity);
      for (let i = 0; i < externalRockNodes.length; i++) {
        const node = externalRockNodes[i];
        const sd = shardBaseData[i];
        const bob = Math.sin(elapsed * 0.55 + sd.phase) * externalRockBobAmp;
        node.position.set(sd.x, sd.y + bob, sd.z);
        node.rotation.set(
          sd.rotX,
          sd.rotY + elapsed * externalRockSpinSpeed,
          Math.sin(elapsed * 0.3 + sd.phase) * 0.08
        );
      }
    } else {
      shardMesh.visible = effectiveShardOpacity > 0.01;
      shardMaterial.opacity = effectiveShardOpacity;
      if (shardMesh.visible) {
        for (let i = 0; i < shardBaseData.length; i++) {
          const sd = shardBaseData[i];
          const bob = Math.sin(elapsed * 0.55 + sd.phase) * 0.38;
          dummy.position.set(sd.x, sd.y + bob, sd.z);
          dummy.rotation.set(
            sd.rotX,
            sd.rotY + elapsed * 0.06,
            Math.sin(elapsed * 0.3 + sd.phase) * 0.08
          );
          dummy.scale.setScalar(sd.scale);
          dummy.updateMatrix();
          shardMesh.setMatrixAt(i, dummy.matrix);
        }
        shardMesh.instanceMatrix.needsUpdate = true;
      }
    }
  };

  const dispose = () => {
    terrainGeo.dispose();
    outcropGeo.dispose();
    shardGeo.dispose();
    mistGeo.dispose();
    terrainMaterial.dispose();
    outcropMaterial.dispose();
    shardMaterial.dispose();
    mistMaterial.dispose();
    micro.bumpMap.dispose();
    micro.roughnessMap.dispose();
    sprite.dispose();
  };

  return {
    group,
    proceduralTerrainGroup,
    externalTerrainRoot,
    externalRocksRoot,
    terrainMaterial,
    outcropMaterial,
    shardMesh,
    shardMaterial,
    shardBaseData,
    mistPoints,
    mistMaterial,
    hasExternalTerrain: () => externalTerrainActive,
    hasExternalRocks: () => externalRocksActive,
    attachExternalTerrain,
    attachTerrainTextures,
    attachExternalRocks,
    update,
    dispose,
  };
}

export { buildArtifactGroup, type ArtifactHandle } from './artifact/buildArtifact';

export interface SkySunHandle {
  group: THREE.Group;
  externalRoot: THREE.Group;
  coronaMesh: THREE.Mesh;
  fallbackMesh: THREE.Mesh;
  hasExternalModel: () => boolean;
  attachExternalModel: (record: LoadedAssetRecord) => void;
  update: (
    elapsed: number,
    opacity: number,
    pos: { x: number; y: number; z: number },
    scale: number,
    coronaBoost?: number
  ) => void;
  dispose: () => void;
}

export function buildSkySun(): SkySunHandle {
  const group = new THREE.Group();
  group.name = 'sky_sun_system';
  group.visible = false;

  const externalRoot = new THREE.Group();
  externalRoot.name = 'sky_sun_external_root';
  externalRoot.visible = false;
  group.add(externalRoot);

  // Soft wide atmospheric Mie scattering halo so sun melts naturally behind horizon ridges
  const coronaGeo = new THREE.PlaneGeometry(115, 115);
  const coronaMat = createHorizonSunMaterial();
  coronaMat.uniforms.uCoreColor.value.set('#FFF5DF');
  coronaMat.uniforms.uCoronaColor.value.set('#C97732');
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.position.set(0, 0, -2.5);
  group.add(coronaMesh);

  // Restrained fallback solar disc until sun.glb resolves
  const fallbackGeo = new THREE.SphereGeometry(7.2, 32, 24);
  const fallbackMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#F5CE93'),
    transparent: true,
    opacity: 0,
  });
  const fallbackMesh = new THREE.Mesh(fallbackGeo, fallbackMat);
  group.add(fallbackMesh);

  let externalActive = false;
  let externalBindings: OpacityBinding[] = [];
  const externalCoreMats: Array<{
    mat: THREE.MeshStandardMaterial;
    origColor: THREE.Color;
    origEmissive: THREE.Color;
  }> = [];

  const attachExternalModel = (record: LoadedAssetRecord) => {
    if (record.status !== 'loaded' || !record.scene) return;
    externalRoot.clear();
    externalCoreMats.length = 0;
    externalRoot.add(record.scene);
    externalRoot.visible = true;
    fallbackMesh.visible = false;
    externalActive = true;

    record.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std) continue;
        std.fog = false;
        if (std.transparent) {
          std.blending = THREE.AdditiveBlending;
          std.depthWrite = false;
          std.opacity = 0.52;
          std.emissiveIntensity = 0.85;
        } else {
          std.color.set('#FFE7C4');
          std.emissive.set('#F5BA72');
          std.emissiveIntensity = 1.65;
          externalCoreMats.push({
            mat: std,
            origColor: std.color.clone(),
            origEmissive: std.emissive.clone(),
          });
        }
        std.needsUpdate = true;
      }
    });

    externalBindings = record.opacityBindings.map((b) => {
      if (b.material.transparent) {
        return { ...b, baseOpacity: 0.18, baseTransparent: true };
      }
      return b;
    });
  };

  const update = (
    elapsed: number,
    opacity: number,
    pos: { x: number; y: number; z: number },
    scale: number,
    coronaBoost = 1.0
  ) => {
    const visible = opacity > 0.01;
    group.visible = visible;
    if (!visible) return;

    group.position.set(pos.x, pos.y, pos.z);
    group.scale.setScalar(scale);

    const isCh2HorizonFlare = coronaBoost > 1.8 && pos.y < 0;
    const isCh3AtmoSun = !isCh2HorizonFlare && coronaBoost > 1.25;
    const breathe = 1 + Math.sin(elapsed * 0.7) * 0.02;
    const flareScale = isCh2HorizonFlare
      ? breathe * 1.9
      : isCh3AtmoSun
        ? breathe * 1.45
        : breathe;
    coronaMesh.scale.setScalar(flareScale);
    coronaMesh.position.z = isCh2HorizonFlare ? 12.0 : 6.0;
    coronaMat.uniforms.uHorizonStreak.value = isCh2HorizonFlare
      ? 0.45
      : isCh3AtmoSun
        ? 0.55
        : 0.0;
    coronaMat.uniforms.uCoreColor.value.set(isCh2HorizonFlare ? '#FFF9EB' : '#FFF3DC');
    coronaMat.uniforms.uCoronaColor.value.set(isCh2HorizonFlare ? '#DF893B' : '#CF7C34');
    coronaMat.uniforms.uIntensity.value = isCh2HorizonFlare
      ? opacity * 0.92
      : isCh3AtmoSun
        ? opacity * 0.78
        : opacity * 0.45 * coronaBoost;

    if (externalActive) {
      externalRoot.rotation.y = elapsed * 0.022;
      // Scale sun.glb subtly smaller so coronaMesh smoothly envelopes its silhouette edge
      externalRoot.scale.setScalar(isCh2HorizonFlare ? 0.46 : 0.72);
      for (let i = 0; i < externalCoreMats.length; i++) {
        const entry = externalCoreMats[i];
        if (isCh2HorizonFlare) {
          entry.mat.color.set('#FFF8EA');
          entry.mat.emissive.set('#FFE6BF');
          entry.mat.emissiveIntensity = 3.2;
        } else {
          entry.mat.color.copy(entry.origColor);
          entry.mat.emissive.copy(entry.origEmissive);
          entry.mat.emissiveIntensity = 1.45;
        }
      }
      applyOpacityBindings(externalBindings, opacity);
    } else {
      fallbackMat.opacity = opacity;
    }
  };

  const dispose = () => {
    coronaGeo.dispose();
    coronaMat.dispose();
    fallbackGeo.dispose();
    fallbackMat.dispose();
  };

  return {
    group,
    externalRoot,
    coronaMesh,
    fallbackMesh,
    hasExternalModel: () => externalActive,
    attachExternalModel,
    update,
    dispose,
  };
}

export interface HorizonSunHandle {
  group: THREE.Group;
  externalEnvRoot: THREE.Group;
  material: THREE.ShaderMaterial;
  hasExternalModel: () => boolean;
  attachExternalModel: (record: LoadedAssetRecord) => void;
  update: (sunPos: { x: number; y: number; z: number }, sunIntensity: number) => void;
  dispose: () => void;
}

export function buildHorizonSun(): HorizonSunHandle {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(160, 160);
  const material = createHorizonSunMaterial();
  material.uniforms.uHorizonStreak.value = 1.0;
  material.uniforms.uCoreColor.value.set('#FFF4DE');
  material.uniforms.uCoronaColor.value.set('#D27932');
  const mesh = new THREE.Mesh(geo, material);
  group.add(mesh);
  group.position.set(24, -12, -172);

  const externalEnvRoot = new THREE.Group();
  externalEnvRoot.name = 'horizon_external_env';
  externalEnvRoot.visible = false;

  let externalActive = false;
  let externalBindings: OpacityBinding[] = [];

  const attachExternalModel = (record: LoadedAssetRecord) => {
    if (record.status !== 'loaded' || !record.scene) return;
    externalEnvRoot.clear();
    externalEnvRoot.add(record.scene);
    externalActive = true;
    externalBindings = record.opacityBindings;
  };

  const update = (sunPos: { x: number; y: number; z: number }, sunIntensity: number) => {
    const visible = sunIntensity > 0.01;
    group.visible = visible;
    group.position.set(sunPos.x, sunPos.y, sunPos.z);
    material.uniforms.uIntensity.value = THREE.MathUtils.clamp(sunIntensity / 2.45, 0, 1.05);

    if (externalActive) {
      externalEnvRoot.visible = visible;
      const fade = THREE.MathUtils.clamp(sunIntensity / 3.2, 0, 1);
      applyOpacityBindings(externalBindings, fade);
    }
  };

  const dispose = () => {
    geo.dispose();
    material.dispose();
  };

  return {
    group,
    externalEnvRoot,
    material,
    hasExternalModel: () => externalActive,
    attachExternalModel,
    update,
    dispose,
  };
}

export interface SpacecraftHandle {
  group: THREE.Group;
  proceduralGroup: THREE.Group;
  externalRoot: THREE.Group;
  cloudVeil: THREE.Points;
  cloudVeilMaterial: THREE.PointsMaterial;
  hasExternalModel: () => boolean;
  attachExternalModel: (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => void;
  update: (
    elapsed: number,
    opacity: number,
    cloudVeilOpacity: number,
    pos: { x: number; y: number; z: number },
    rot: { x: number; y: number; z: number },
    scale: number
  ) => void;
  dispose: () => void;
}

export function buildSpacecraftSystem(): SpacecraftHandle {
  const group = new THREE.Group();
  group.name = 'spacecraft_system';
  group.rotation.order = 'YXZ';
  group.renderOrder = 4;
  group.visible = false;

  const proceduralGroup = new THREE.Group();
  proceduralGroup.name = 'spacecraft_procedural_fallback';
  group.add(proceduralGroup);

  const externalRoot = new THREE.Group();
  externalRoot.name = 'spacecraft_external_root';
  externalRoot.visible = false;
  group.add(externalRoot);

  // Multi-part procedural orbital shuttle fallback (only visible if spacecraft.glb fails)
  const hullMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2D3848'),
    roughness: 0.42,
    metalness: 0.68,
    transparent: true,
    opacity: 0,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#78B4EC'),
    roughness: 0.16,
    metalness: 0.2,
    transparent: true,
    opacity: 0,
  });
  const engineGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FF9E66'),
    emissive: new THREE.Color('#FF5E1E'),
    emissiveIntensity: 1.8,
    roughness: 0.3,
    transparent: true,
    opacity: 0,
  });

  const fuselageGeo = new THREE.ConeGeometry(0.18, 1.15, 6);
  fuselageGeo.rotateX(-Math.PI / 2);
  const fuselageMesh = new THREE.Mesh(fuselageGeo, hullMat);
  proceduralGroup.add(fuselageMesh);

  const wingGeo = new THREE.BoxGeometry(1.18, 0.04, 0.44);
  const wingMesh = new THREE.Mesh(wingGeo, hullMat);
  wingMesh.position.set(0, -0.02, 0.18);
  proceduralGroup.add(wingMesh);

  const canopyGeo = new THREE.BoxGeometry(0.16, 0.09, 0.34);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, 0.09, -0.06);
  proceduralGroup.add(canopyMesh);

  const thrusterGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.12, 8);
  thrusterGeo.rotateX(Math.PI / 2);
  const thrusterL = new THREE.Mesh(thrusterGeo, engineGlowMat);
  thrusterL.position.set(-0.14, 0, 0.56);
  const thrusterR = new THREE.Mesh(thrusterGeo, engineGlowMat);
  thrusterR.position.set(0.14, 0, 0.56);
  proceduralGroup.add(thrusterL, thrusterR);

  // Atmospheric cloud layers for Chapter 02 Descent (subtle only during deep dive)
  const sprite = generateParticleSprite();
  const cloudCount = 110;
  const cloudPositions = new Float32Array(cloudCount * 3);
  for (let i = 0; i < cloudCount; i++) {
    const isForeground = i < 42;
    cloudPositions[i * 3] = (Math.random() - 0.5) * (isForeground ? 11 : 18);
    cloudPositions[i * 3 + 1] = isForeground
      ? -1.6 + Math.random() * 4.2
      : -4.2 + Math.random() * 5.8;
    cloudPositions[i * 3 + 2] = isForeground
      ? 0.4 + Math.random() * 2.8
      : -1.4 - Math.random() * 5.2;
  }
  const cloudGeo = new THREE.BufferGeometry();
  cloudGeo.setAttribute('position', new THREE.BufferAttribute(cloudPositions, 3));
  const cloudVeilMaterial = new THREE.PointsMaterial({
    size: 2.8,
    map: sprite,
    color: new THREE.Color('#8FB8E6'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const cloudVeil = new THREE.Points(cloudGeo, cloudVeilMaterial);
  cloudVeil.name = 'descent_cloud_veil';
  cloudVeil.visible = false;

  // High-contrast orbital lighting on Harbinger hull:
  // 1) Crisp high-behind-right solar rim light creating razor-sharp white-silver dorsal highlights
  // 2) Subtle deep-sapphire planetary bounce from below leaving hull flanks in dramatic dark obsidian shadow
  const spacecraftFillLight = new THREE.PointLight('#0E4EE8', 0, 14, 1.5);
  spacecraftFillLight.position.set(-0.4, -3.4, 1.4);
  group.add(spacecraftFillLight);

  const spacecraftSunRimLight = new THREE.PointLight('#FFF9EE', 0, 34, 0.9);
  spacecraftSunRimLight.position.set(1.2, 5.8, -3.5);
  group.add(spacecraftSunRimLight);

  let externalActive = false;
  let externalBindings: OpacityBinding[] = [];

  const attachExternalModel = (
    record: LoadedAssetRecord,
    _config: ExternalAssetConfig
  ) => {
    if (record.status !== 'loaded' || !record.scene) return;
    externalRoot.clear();
    externalRoot.add(record.scene);
    externalRoot.visible = true;
    proceduralGroup.visible = false;
    externalActive = true;

    // Preserve Harbinger dark gunmetal armor & subtle warm amber/red hull engine recesses (no overblown sprite washout)
    record.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      mesh.renderOrder = 4;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std) continue;
        if (std.name === 'MainEngineGlow') {
          std.color.set('#FF9A54');
          std.emissive.set('#FF4C14');
          std.emissiveIntensity = 3.0;
          std.needsUpdate = true;
        } else if (std.name === 'redLight') {
          std.emissiveIntensity = 3.8;
          std.needsUpdate = true;
        } else if (std.name === 'windows') {
          std.emissiveIntensity = 0.9;
          std.needsUpdate = true;
        }
      }
    });

    externalBindings = record.opacityBindings;
  };

  const update = (
    elapsed: number,
    opacity: number,
    cloudVeilOpacity: number,
    pos: { x: number; y: number; z: number },
    rot: { x: number; y: number; z: number },
    scale: number
  ) => {
    const hoverY = Math.sin(elapsed * 1.15) * 0.022;
    const hoverX = Math.cos(elapsed * 0.75) * 0.016;
    const microBank = Math.sin(elapsed * 0.9) * 0.018;

    group.position.set(pos.x + hoverX, pos.y + hoverY, pos.z);
    group.rotation.set(rot.x, rot.y, rot.z + microBank);
    group.scale.setScalar(scale);
    spacecraftFillLight.intensity = opacity * 1.1;
    spacecraftSunRimLight.intensity = opacity * 40.0;

    if (externalActive) {
      applyOpacityBindings(externalBindings, opacity);
    } else {
      hullMat.opacity = opacity;
      canopyMat.opacity = opacity * 0.65;
      engineGlowMat.opacity = opacity;
    }

    cloudVeil.visible = cloudVeilOpacity > 0.01;
    if (cloudVeil.visible) {
      cloudVeilMaterial.opacity = cloudVeilOpacity * 0.025;
      cloudVeil.position.x = Math.sin(elapsed * 0.14) * 0.6;
      cloudVeil.position.y = Math.cos(elapsed * 0.18) * 0.25;
    }
  };

  const dispose = () => {
    fuselageGeo.dispose();
    wingGeo.dispose();
    canopyGeo.dispose();
    thrusterGeo.dispose();
    cloudGeo.dispose();
    hullMat.dispose();
    canopyMat.dispose();
    engineGlowMat.dispose();
    cloudVeilMaterial.dispose();
    sprite.dispose();
  };

  return {
    group,
    proceduralGroup,
    externalRoot,
    cloudVeil,
    cloudVeilMaterial,
    hasExternalModel: () => externalActive,
    attachExternalModel,
    update,
    dispose,
  };
}

export interface AsteroidFieldHandle {
  group: THREE.Group;
  proceduralMesh: THREE.InstancedMesh;
  externalRoot: THREE.Group;
  hasExternalModel: () => boolean;
  attachExternalModel: (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => void;
  update: (elapsed: number, opacity: number, dummy: THREE.Object3D) => void;
  dispose: () => void;
}

interface SkyAsteroidAnchor {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  driftAmpX: number;
  driftAmpY: number;
  driftFreq: number;
  phase: number;
}

// Three atmospheric depth layers framing the Ch 03 basalt canyon & low emerging sun at (25, 16.5, -185)
// without forming a uniform line or blocking the left-aligned chapter headline.
const SKY_ASTEROID_ANCHORS: readonly SkyAsteroidAnchor[] = [
  // Layer 1: Midground hovering canyon formations flanking the corridor (z = -38..-62)
  { x: 16.5, y: 12.2, z: -42, scale: 3.1, rotX: 0.4, rotY: 1.1, rotZ: 0.2, spinX: 0.014, spinY: 0.032, spinZ: 0.010, driftAmpX: 0.35, driftAmpY: 0.26, driftFreq: 0.22, phase: 0.0 },
  { x: -18.5, y: 11.4, z: -46, scale: 2.8, rotX: 1.1, rotY: 0.5, rotZ: -0.3, spinX: -0.016, spinY: 0.028, spinZ: 0.012, driftAmpX: 0.38, driftAmpY: 0.28, driftFreq: 0.20, phase: 1.1 },
  { x: 25.0, y: 16.8, z: -56, scale: 3.9, rotX: -0.6, rotY: 2.1, rotZ: 0.5, spinX: 0.012, spinY: -0.024, spinZ: 0.014, driftAmpX: 0.42, driftAmpY: 0.32, driftFreq: 0.18, phase: 2.2 },
  { x: -24.0, y: 15.6, z: -60, scale: 3.4, rotX: 1.3, rotY: 0.4, rotZ: -0.5, spinX: 0.015, spinY: 0.030, spinZ: -0.014, driftAmpX: 0.36, driftAmpY: 0.24, driftFreq: 0.24, phase: 1.7 },

  // Layer 2: Upper sky formations sweeping across the distant ridge canopy (z = -76..-102)
  { x: 7.5, y: 25.5, z: -80, scale: 3.3, rotX: 0.8, rotY: -0.9, rotZ: 0.4, spinX: 0.012, spinY: 0.026, spinZ: -0.012, driftAmpX: 0.48, driftAmpY: 0.30, driftFreq: 0.18, phase: 3.3 },
  { x: 39.0, y: 24.5, z: -84, scale: 3.8, rotX: 0.2, rotY: 1.7, rotZ: -0.7, spinX: -0.016, spinY: 0.034, spinZ: 0.011, driftAmpX: 0.44, driftAmpY: 0.28, driftFreq: 0.21, phase: 4.1 },
  { x: -10.5, y: 29.0, z: -90, scale: 2.7, rotX: -0.3, rotY: 0.8, rotZ: 1.1, spinX: 0.015, spinY: -0.025, spinZ: 0.015, driftAmpX: 0.46, driftAmpY: 0.32, driftFreq: 0.17, phase: 5.2 },
  { x: 52.0, y: 31.5, z: -96, scale: 3.2, rotX: 0.3, rotY: 2.7, rotZ: -0.4, spinX: 0.013, spinY: 0.024, spinZ: -0.011, driftAmpX: 0.40, driftAmpY: 0.26, driftFreq: 0.19, phase: 5.9 },
  { x: 18.0, y: 35.0, z: -100, scale: 2.3, rotX: -0.8, rotY: 2.4, rotZ: 0.2, spinX: -0.015, spinY: 0.029, spinZ: 0.013, driftAmpX: 0.34, driftAmpY: 0.22, driftFreq: 0.22, phase: 2.9 },

  // Layer 3: Far atmospheric silhouettes framing the distant sun pass without covering its core (z = -114..-138)
  { x: -2.0, y: 36.0, z: -116, scale: 2.2, rotX: 0.5, rotY: 1.9, rotZ: -0.2, spinX: 0.018, spinY: -0.032, spinZ: 0.014, driftAmpX: 0.36, driftAmpY: 0.24, driftFreq: 0.23, phase: 3.8 },
  { x: 38.0, y: 34.0, z: -120, scale: 2.4, rotX: 1.6, rotY: 0.3, rotZ: 0.8, spinX: -0.014, spinY: 0.028, spinZ: -0.012, driftAmpX: 0.32, driftAmpY: 0.20, driftFreq: 0.25, phase: 4.7 },
  { x: 58.0, y: 39.5, z: -128, scale: 2.0, rotX: -1.1, rotY: 1.2, rotZ: -0.6, spinX: 0.014, spinY: 0.026, spinZ: 0.016, driftAmpX: 0.38, driftAmpY: 0.24, driftFreq: 0.20, phase: 0.6 },
  { x: 11.5, y: 42.5, z: -134, scale: 1.8, rotX: 0.9, rotY: -1.4, rotZ: 0.3, spinX: -0.018, spinY: -0.030, spinZ: 0.015, driftAmpX: 0.30, driftAmpY: 0.19, driftFreq: 0.26, phase: 2.5 },
  { x: 29.0, y: 44.5, z: -138, scale: 1.7, rotX: -0.5, rotY: 0.6, rotZ: 0.9, spinX: -0.015, spinY: 0.034, spinZ: 0.014, driftAmpX: 0.34, driftAmpY: 0.22, driftFreq: 0.24, phase: 3.1 },
];

export function buildAsteroidField(): AsteroidFieldHandle {
  const group = new THREE.Group();
  group.name = 'asteroid_field_system';
  group.visible = false;

  const externalRoot = new THREE.Group();
  externalRoot.name = 'asteroid_field_external_root';
  externalRoot.visible = false;
  group.add(externalRoot);

  // Procedural low-poly faceted fallback (only shown if asteroids.glb is missing/fails)
  const fallbackGeo = new THREE.DodecahedronGeometry(0.65, 1);
  const fallbackMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#475468'),
    roughness: 0.88,
    metalness: 0.14,
    flatShading: true,
    transparent: true,
    opacity: 0,
  });
  const proceduralMesh = new THREE.InstancedMesh(
    fallbackGeo,
    fallbackMat,
    SKY_ASTEROID_ANCHORS.length
  );
  proceduralMesh.frustumCulled = false;
  group.add(proceduralMesh);

  let externalActive = false;
  let externalBindings: OpacityBinding[] = [];
  const externalNodes: THREE.Group[] = [];
  let spinFactor = 1.0;

  const attachExternalModel = (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => {
    if (record.status !== 'loaded' || !record.scene) return;

    externalRoot.clear();
    externalNodes.length = 0;

    // Collect each distinct asteroid mesh inside asteroids.glb and cache its own bounding-box center
    // so every asteroid rotates cleanly around its own center while sharing geometry & material!
    const templates: Array<{
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
      center: THREE.Vector3;
      normScale: number;
      castShadow: boolean;
      receiveShadow: boolean;
    }> = [];

    record.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      if (!mesh.geometry.boundingBox) {
        mesh.geometry.computeBoundingBox();
      }
      const box = mesh.geometry.boundingBox;
      const center = new THREE.Vector3();
      const size = new THREE.Vector3(1, 1, 1);
      if (box && !box.isEmpty()) {
        box.getCenter(center);
        box.getSize(size);
      }
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std) {
          std.fog = true;
          if ('envMapIntensity' in std) std.envMapIntensity = 0.14;
          if (typeof std.roughness === 'number') std.roughness = Math.max(std.roughness, 0.78);
        }
      }
      templates.push({
        geometry: mesh.geometry,
        material: mesh.material,
        center,
        normScale: 1.0 / maxDim,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
      });
    });

    if (templates.length === 0) return;

    externalBindings = record.opacityBindings;
    spinFactor = (config.options?.spinSpeedRock ?? 0.045) / 0.045;

    for (let i = 0; i < SKY_ASTEROID_ANCHORS.length; i++) {
      const anchorCfg = SKY_ASTEROID_ANCHORS[i];
      const tpl = templates[i % templates.length];

      const anchor = new THREE.Group();
      anchor.position.set(anchorCfg.x, anchorCfg.y, anchorCfg.z);
      anchor.rotation.set(anchorCfg.rotX, anchorCfg.rotY, anchorCfg.rotZ);
      anchor.scale.setScalar(anchorCfg.scale);

      const scalePivot = new THREE.Group();
      scalePivot.scale.setScalar(tpl.normScale);

      const mesh = new THREE.Mesh(tpl.geometry, tpl.material);
      mesh.position.copy(tpl.center).negate();
      mesh.castShadow = tpl.castShadow;
      mesh.receiveShadow = tpl.receiveShadow;
      mesh.frustumCulled = true;

      scalePivot.add(mesh);
      anchor.add(scalePivot);
      externalRoot.add(anchor);
      externalNodes.push(anchor);
    }

    proceduralMesh.visible = false;
    externalRoot.visible = true;
    externalActive = true;
  };

  const update = (elapsed: number, opacity: number, dummy: THREE.Object3D) => {
    if (externalActive) {
      applyOpacityBindings(externalBindings, opacity);
      for (let i = 0; i < externalNodes.length; i++) {
        const node = externalNodes[i];
        const a = SKY_ASTEROID_ANCHORS[i];
        node.position.set(
          a.x + Math.sin(elapsed * a.driftFreq + a.phase) * a.driftAmpX,
          a.y + Math.cos(elapsed * (a.driftFreq * 0.85) + a.phase) * a.driftAmpY,
          a.z
        );
        node.rotation.set(
          a.rotX + elapsed * a.spinX * spinFactor,
          a.rotY + elapsed * a.spinY * spinFactor,
          a.rotZ + elapsed * a.spinZ * spinFactor
        );
      }
    } else {
      fallbackMat.opacity = opacity;
      for (let i = 0; i < SKY_ASTEROID_ANCHORS.length; i++) {
        const a = SKY_ASTEROID_ANCHORS[i];
        dummy.position.set(
          a.x + Math.sin(elapsed * a.driftFreq + a.phase) * a.driftAmpX,
          a.y + Math.cos(elapsed * (a.driftFreq * 0.85) + a.phase) * a.driftAmpY,
          a.z
        );
        dummy.rotation.set(
          a.rotX + elapsed * a.spinX,
          a.rotY + elapsed * a.spinY,
          a.rotZ + elapsed * a.spinZ
        );
        dummy.scale.setScalar(a.scale);
        dummy.updateMatrix();
        proceduralMesh.setMatrixAt(i, dummy.matrix);
      }
      proceduralMesh.instanceMatrix.needsUpdate = true;
    }
  };

  const dispose = () => {
    fallbackGeo.dispose();
    fallbackMat.dispose();
  };

  return {
    group,
    proceduralMesh,
    externalRoot,
    hasExternalModel: () => externalActive,
    attachExternalModel,
    update,
    dispose,
  };
}
