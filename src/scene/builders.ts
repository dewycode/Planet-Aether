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
  const sprite = generateParticleSprite();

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
  group.add(atmoMesh);

  const atmoLimbGeo = new THREE.SphereGeometry(3.212, 64, 48);
  const atmosphereLimbMaterial = createAtmosphereLimbMaterial();
  const atmoLimbMesh = new THREE.Mesh(atmoLimbGeo, atmosphereLimbMaterial);
  group.add(atmoLimbMesh);

  // 4. Optional planetary ring arc (disabled by default so the asteroid belt defines the orbital path)
  const ringGeo = new THREE.RingGeometry(4.15, 5.3, 128);
  const ringMaterial = createPlanetaryRingMaterial();
  const ringMesh = new THREE.Mesh(ringGeo, ringMaterial);
  ringMesh.rotation.x = THREE.MathUtils.degToRad(74);
  ringMesh.rotation.y = THREE.MathUtils.degToRad(-14);
  ringMesh.visible = false;
  group.add(ringMesh);

  // 5. Subtle deep-space cosmic nebula backdrop (single additive plane)
  const nebulaGeo = new THREE.PlaneGeometry(140, 92);
  const nebulaMaterial = createCosmicNebulaMaterial();
  const nebulaMesh = new THREE.Mesh(nebulaGeo, nebulaMaterial);
  nebulaMesh.position.set(4, 2, -56);
  // Placed inside stars coordinate system (world-anchored, not scaled with planet)

  // 6. Sparse deep space starfield across varied visual depths
  const starCount = 1750;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const colorObj = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = 28 + Math.random() * 68;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi) - 12;

    const temp = Math.random();
    const brightness = 0.45 + Math.pow(Math.random(), 2.4) * 0.55;
    if (temp < 0.16) {
      colorObj.set('#F5E6CD');
    } else if (temp < 0.58) {
      colorObj.set('#EBF2FC');
    } else {
      colorObj.set('#9DC0E6');
    }
    colors[i * 3] = colorObj.r * brightness;
    colors[i * 3 + 1] = colorObj.g * brightness;
    colors[i * 3 + 2] = colorObj.b * brightness;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starsMaterial = new THREE.PointsMaterial({
    size: 0.44,
    map: sprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const stars = new THREE.Points(starGeo, starsMaterial);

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
    new THREE.Color('#6A7485'), // Sunlit graphite
    new THREE.Color('#8B755E'), // Warm silicate bronze
    new THREE.Color('#505968'), // Basalt slate
    new THREE.Color('#7D899B'), // Cold metallic stone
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
    externalRoot.add(record.scene);
    externalRoot.visible = true;
    proceduralBodyGroup.visible = false;
    externalActive = true;
    externalBindings = record.opacityBindings;
    externalSpinSpeed = config.options?.spinSpeed ?? 0.035;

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
      roughness: 0.78,
      metalness: 0.16,
      envMapIntensity: 0.32,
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
      new THREE.Color('#D4DCE6'),
      new THREE.Color('#E2D2BD'),
      new THREE.Color('#B4C0D0'),
      new THREE.Color('#C6D0DD'),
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
    if (externalActive) {
      externalRoot.rotation.y = elapsed * externalSpinSpeed;
      applyOpacityBindings(externalBindings, planetOpacity);
    } else if (proceduralBodyGroup.visible) {
      surfaceMesh.rotation.y = elapsed * 0.035;
      cloudMesh.rotation.y = elapsed * 0.052;
      surfaceMaterial.opacity = planetOpacity;
      cloudMaterial.opacity = planetOpacity * (0.68 + atmosphereDensity * 0.25);
    }

    if (ringMesh.visible) {
      ringMesh.rotation.z = elapsed * 0.012;
      ringMaterial.uniforms.uOpacity.value = planetOpacity;
    }
    const atmoGain = planetOpacity * (0.95 + atmosphereDensity * 0.28 + horizonGlow * 0.35);
    atmoMesh.scale.setScalar(1 + horizonGlow * 0.028);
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
    // Keep subtle 3D parallax depth stars when skybox.jpg serves as the primary backdrop
    starsMaterial.opacity = starOpacity * (skyboxLoaded ? 0.28 : 0.85);
    stars.rotation.y = elapsed * 0.003;

    const showProceduralNebula = !skyboxLoaded && starOpacity > 0.02;
    nebulaMesh.visible = showProceduralNebula;
    nebulaMaterial.uniforms.uOpacity.value = showProceduralNebula
      ? starOpacity * 0.85
      : 0;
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
  attachTerrainTextures: (record: LoadedAssetRecord) => void;
  attachExternalRocks: (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => void;
  update: (
    elapsed: number,
    terrainOpacity: number,
    atmosphereDensity: number,
    dummy: THREE.Object3D
  ) => void;
  dispose: () => void;
}

export function buildAlienLandscape(maxAnisotropy: number): LandscapeHandle {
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

  // 1. Displaced alien terrain with cool nocturnal mineral strata vertex colors
  const terrainGeo = new THREE.PlaneGeometry(170, 170, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colorArray = new Float32Array(posAttr.count * 3);
  const cLow = new THREE.Color('#070B12');
  const cMid = new THREE.Color('#111A28');
  const cHigh = new THREE.Color('#223044');
  const cTemp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) - 24;
    posAttr.setZ(i, z);
    const h = groundHeightAt(x, z);
    posAttr.setY(i, h);

    const hNorm = THREE.MathUtils.clamp((h + 2.2) / 14.0, 0, 1);
    if (hNorm < 0.45) {
      cTemp.copy(cLow).lerp(cMid, hNorm / 0.45);
    } else {
      cTemp.copy(cMid).lerp(cHigh, (hNorm - 0.45) / 0.55);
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
    bumpScale: 0.16,
    roughnessMap: micro.roughnessMap,
    roughness: 0.88,
    metalness: 0.08,
    transparent: true,
    opacity: 0,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMaterial);
  terrainMesh.receiveShadow = true;
  proceduralTerrainGroup.add(terrainMesh);

  // 2. Grounded faceted basalt crags nestled along the lower canyon floor
  const outcropGeo = createIrregularAsteroidGeometry(4);
  const outcropMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#111720'),
    roughness: 0.88,
    metalness: 0.1,
    flatShading: true,
    transparent: true,
    opacity: 0,
  });

  const outcropCount = 26;
  const outcropMesh = new THREE.InstancedMesh(
    outcropGeo,
    outcropMaterial,
    outcropCount
  );
  const dummyInit = new THREE.Object3D();
  const tint = new THREE.Color();

  for (let i = 0; i < outcropCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (11 + ((i * 2.9) % 16));
    const z = -9 - ((i * 3.8) % 28);
    const y = groundHeightAt(x, z) - 0.82;

    dummyInit.position.set(x, y, z);
    dummyInit.rotation.set(
      ((i % 5) - 2) * 0.18,
      (i * 1.17) % (Math.PI * 2),
      ((i % 3) - 1) * 0.22
    );
    const s = 0.65 + ((i * 0.27) % 0.95);
    dummyInit.scale.set(s * 1.25, s * (0.65 + (i % 3) * 0.22), s * 1.1);
    dummyInit.updateMatrix();
    outcropMesh.setMatrixAt(i, dummyInit.matrix);

    const shade = 0.78 + ((i * 0.13) % 0.25);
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
    roughness: 0.78,
    metalness: 0.18,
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

  // 4. Atmospheric valley mist & floating mineral dust
  const mistCount = 320;
  const mistPos = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    mistPos[i * 3] = (Math.random() - 0.5) * 46;
    mistPos[i * 3 + 1] = -0.8 + Math.random() * 11;
    mistPos[i * 3 + 2] = 4 - Math.random() * 58;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMaterial = new THREE.PointsMaterial({
    size: 0.45,
    map: sprite,
    color: new THREE.Color('#9AB9DC'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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

  const attachTerrainTextures = (record: LoadedAssetRecord) => {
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

    const tMap = configureTiledTexture(mat.map, 22);
    const tNormal = configureTiledTexture(mat.normalMap, 22);
    const tRough = configureTiledTexture(mat.roughnessMap, 22);

    if (tMap) terrainMaterial.map = tMap;
    if (tNormal) {
      terrainMaterial.normalMap = tNormal;
      terrainMaterial.normalScale.set(1.15, 1.15);
      terrainMaterial.bumpMap = null;
    }
    if (tRough) terrainMaterial.roughnessMap = tRough;
    // Cool slate-blue color multiplier turns dirt_floor0 into nocturnal dark blue-grey alien basalt
    terrainMaterial.color.set('#1B2A3E');
    terrainMaterial.roughness = 0.88;
    terrainMaterial.metalness = 0.10;
    terrainMaterial.envMapIntensity = 0.22;
    terrainMaterial.needsUpdate = true;

    const oMap = configureTiledTexture(mat.map, 3);
    const oNormal = configureTiledTexture(mat.normalMap, 3);
    const oRough = configureTiledTexture(mat.roughnessMap, 3);
    if (oMap) outcropMaterial.map = oMap;
    if (oNormal) {
      outcropMaterial.normalMap = oNormal;
      outcropMaterial.normalScale.set(0.95, 0.95);
    }
    if (oRough) outcropMaterial.roughnessMap = oRough;
    outcropMaterial.color.set('#162233');
    outcropMaterial.flatShading = false;
    outcropMaterial.needsUpdate = true;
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
    dummy: THREE.Object3D
  ) => {
    if (externalTerrainActive) {
      applyOpacityBindings(externalTerrainBindings, terrainOpacity);
    } else {
      const shouldBeTransparent = terrainOpacity < 0.995;
      terrainMaterial.opacity = terrainOpacity;
      outcropMaterial.opacity = terrainOpacity;
      if (terrainMaterial.transparent !== shouldBeTransparent) {
        terrainMaterial.transparent = shouldBeTransparent;
        terrainMaterial.needsUpdate = true;
      }
      if (outcropMaterial.transparent !== shouldBeTransparent) {
        outcropMaterial.transparent = shouldBeTransparent;
        outcropMaterial.needsUpdate = true;
      }
    }

    mistMaterial.opacity = terrainOpacity * (0.14 + atmosphereDensity * 0.34);
    mistPoints.position.x = Math.sin(elapsed * 0.09) * 1.4;

    if (externalRocksActive) {
      applyOpacityBindings(externalRockBindings, terrainOpacity);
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
      shardMaterial.opacity = terrainOpacity;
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

  // Subtle restrained corona glow halo behind sun.glb (never overexposed)
  const coronaGeo = new THREE.PlaneGeometry(54, 54);
  const coronaMat = createHorizonSunMaterial();
  coronaMat.uniforms.uCoreColor.value.set('#FFF2D6');
  coronaMat.uniforms.uCoronaColor.value.set('#D47A30');
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.position.set(0, 0, -2.5);
  group.add(coronaMesh);

  // Restrained fallback solar disc until sun.glb resolves
  const fallbackGeo = new THREE.SphereGeometry(10.5, 32, 24);
  const fallbackMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#F5B86E'),
    transparent: true,
    opacity: 0,
  });
  const fallbackMesh = new THREE.Mesh(fallbackGeo, fallbackMat);
  group.add(fallbackMesh);

  let externalActive = false;
  let externalBindings: OpacityBinding[] = [];
  const externalCoreMats: THREE.MeshStandardMaterial[] = [];

  const attachExternalModel = (record: LoadedAssetRecord) => {
    if (record.status !== 'loaded' || !record.scene) return;
    externalRoot.clear();
    externalCoreMats.length = 0;
    externalRoot.add(record.scene);
    externalRoot.visible = true;
    fallbackMesh.visible = false;
    externalActive = true;

    // Configure sun.glb core & additive outer plasma shell so it radiates warmly without sky fog washout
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
          std.opacity = 0.45;
          std.emissiveIntensity = 0.95;
        } else {
          std.emissiveIntensity = 1.15;
          externalCoreMats.push(std);
        }
        std.needsUpdate = true;
      }
    });

    externalBindings = record.opacityBindings.map((b) => {
      if (b.material.transparent) {
        return { ...b, baseOpacity: 0.45, baseTransparent: true };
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

    const isHorizonFlare = coronaBoost > 1.25;
    const breathe = 1 + Math.sin(elapsed * 0.7) * 0.025;
    const flareScale = isHorizonFlare ? breathe * (1 + (coronaBoost - 1) * 2.15) : breathe;
    coronaMesh.scale.setScalar(flareScale);
    coronaMesh.position.z = isHorizonFlare ? 12.0 : -2.5;
    coronaMat.uniforms.uHorizonStreak.value = isHorizonFlare ? 1.0 : 0.0;
    coronaMat.uniforms.uCoreColor.value.set(isHorizonFlare ? '#FFFDF6' : '#FFF2D6');
    coronaMat.uniforms.uCoronaColor.value.set(isHorizonFlare ? '#FFB45E' : '#D47A30');
    coronaMat.uniforms.uIntensity.value = isHorizonFlare
      ? opacity * 0.98
      : opacity * 0.42 * coronaBoost;

    if (externalActive) {
      externalRoot.rotation.y = elapsed * 0.022;
      for (let i = 0; i < externalCoreMats.length; i++) {
        externalCoreMats[i].emissiveIntensity = isHorizonFlare ? 2.8 : 1.15;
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
  update: (sunElevation: number, sunIntensity: number) => void;
  dispose: () => void;
}

export function buildHorizonSun(): HorizonSunHandle {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(82, 82);
  const material = createHorizonSunMaterial();
  const mesh = new THREE.Mesh(geo, material);
  group.add(mesh);
  group.position.set(0, -6, -96);

  // Separate world-anchored container for optional Chapter 06 horizon.glb
  // so it stays grounded at the horizon while the procedural sun rises above it.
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

  const update = (sunElevation: number, sunIntensity: number) => {
    const visible = sunIntensity > 0.01;
    group.visible = visible;
    group.position.y = sunElevation;
    material.uniforms.uIntensity.value = sunIntensity / 2.8;

    if (externalActive) {
      externalEnvRoot.visible = visible;
      const fade = THREE.MathUtils.clamp(sunIntensity / 3.4, 0, 1);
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
    color: new THREE.Color('#8AC8FF'),
    emissive: new THREE.Color('#4FA2FF'),
    emissiveIntensity: 1.6,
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

  // Atmospheric cloud layers for Chapter 02 Descent (subtle foreground + mid-level wisps)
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

  // Local cool-blue atmospheric bounce from the planet below + warm distant horizon sun rim + aft thruster glow
  const spacecraftFillLight = new THREE.PointLight('#68B4FF', 0, 14, 1.3);
  spacecraftFillLight.position.set(-0.4, -2.6, 2.2);
  group.add(spacecraftFillLight);

  const spacecraftSunRimLight = new THREE.PointLight('#FFCE96', 0, 18, 1.15);
  spacecraftSunRimLight.position.set(4.8, 1.6, -5.2);
  group.add(spacecraftSunRimLight);

  const thrusterLight = new THREE.PointLight('#44C4FF', 0, 8, 1.4);
  thrusterLight.position.set(0, 0.05, 1.95);
  group.add(thrusterLight);

  // Additive cyan-blue thruster plume flares anchored to the Harbinger stern nozzles once GLB attaches
  const thrusterFlareGroup = new THREE.Group();
  thrusterFlareGroup.name = 'spacecraft_thruster_flares';
  thrusterFlareGroup.visible = false;
  group.add(thrusterFlareGroup);

  const thrusterSpriteMat = new THREE.SpriteMaterial({
    map: sprite,
    color: new THREE.Color('#44C6FF'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const thrusterCoreMat = new THREE.SpriteMaterial({
    map: sprite,
    color: new THREE.Color('#D6F4FF'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const thrusterGlowL = new THREE.Sprite(thrusterSpriteMat);
  const thrusterGlowR = new THREE.Sprite(thrusterSpriteMat);
  const thrusterCoreL = new THREE.Sprite(thrusterCoreMat);
  const thrusterCoreR = new THREE.Sprite(thrusterCoreMat);
  thrusterGlowL.scale.set(0.95, 0.72, 1);
  thrusterGlowR.scale.set(0.95, 0.72, 1);
  thrusterCoreL.scale.set(0.46, 0.34, 1);
  thrusterCoreR.scale.set(0.46, 0.34, 1);
  thrusterGlowL.position.set(-0.34, -0.02, 1.82);
  thrusterGlowR.position.set(0.34, -0.02, 1.82);
  thrusterCoreL.position.set(-0.34, -0.02, 1.84);
  thrusterCoreR.position.set(0.34, -0.02, 1.84);
  thrusterFlareGroup.add(thrusterGlowL, thrusterGlowR, thrusterCoreL, thrusterCoreR);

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

    // Enhance Harbinger thruster & bridge window emissive accents and locate exact stern nozzle bounds
    group.updateMatrixWorld(true);
    const invGroup = group.matrixWorld.clone().invert();
    const engineBox = new THREE.Box3();
    const tmpBox = new THREE.Box3();
    let foundEngine = false;

    record.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std) continue;
        if (std.name === 'MainEngineGlow') {
          std.color.set('#BEEFFF');
          std.emissive.set('#44C4FF');
          std.emissiveIntensity = 4.8;
          std.needsUpdate = true;

          mesh.geometry.computeBoundingBox();
          if (mesh.geometry.boundingBox) {
            tmpBox.copy(mesh.geometry.boundingBox);
            tmpBox.applyMatrix4(mesh.matrixWorld);
            tmpBox.applyMatrix4(invGroup);
            engineBox.union(tmpBox);
            foundEngine = true;
          }
        } else if (std.name === 'windows') {
          std.emissiveIntensity = 1.6;
          std.needsUpdate = true;
        }
      }
    });

    if (foundEngine && !engineBox.isEmpty()) {
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      engineBox.getCenter(center);
      engineBox.getSize(size);
      const portOffset = Math.max(0.24, size.x * 0.28);
      const aftZ = engineBox.max.z + 0.08;
      thrusterGlowL.position.set(center.x - portOffset, center.y, aftZ);
      thrusterGlowR.position.set(center.x + portOffset, center.y, aftZ);
      thrusterCoreL.position.set(center.x - portOffset, center.y, aftZ + 0.03);
      thrusterCoreR.position.set(center.x + portOffset, center.y, aftZ + 0.03);
      thrusterLight.position.set(center.x, center.y, aftZ + 0.25);
    }
    thrusterFlareGroup.visible = true;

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
    const hoverY = Math.sin(elapsed * 1.15) * 0.026;
    const hoverX = Math.cos(elapsed * 0.75) * 0.02;
    const microBank = Math.sin(elapsed * 0.9) * 0.022;

    group.position.set(pos.x + hoverX, pos.y + hoverY, pos.z);
    group.rotation.set(rot.x, rot.y, rot.z + microBank);
    group.scale.setScalar(scale);
    spacecraftFillLight.intensity = opacity * 8.2;
    spacecraftSunRimLight.intensity = opacity * 9.5;
    thrusterLight.intensity = opacity * 4.5;

    const pulse = 0.92 + Math.sin(elapsed * 7.5) * 0.08;
    thrusterSpriteMat.opacity = opacity * 0.62 * pulse;
    thrusterCoreMat.opacity = opacity * 0.72 * pulse;
    thrusterGlowL.scale.set(0.68 * pulse, 0.50 * pulse, 1);
    thrusterGlowR.scale.set(0.68 * pulse, 0.50 * pulse, 1);
    thrusterCoreL.scale.set(0.32 * pulse, 0.24 * pulse, 1);
    thrusterCoreR.scale.set(0.32 * pulse, 0.24 * pulse, 1);

    if (externalActive) {
      applyOpacityBindings(externalBindings, opacity);
    } else {
      hullMat.opacity = opacity;
      canopyMat.opacity = opacity * 0.65;
      engineGlowMat.opacity = opacity;
    }

    cloudVeil.visible = cloudVeilOpacity > 0.01;
    if (cloudVeil.visible) {
      cloudVeilMaterial.opacity = cloudVeilOpacity * 0.14;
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
    thrusterSpriteMat.dispose();
    thrusterCoreMat.dispose();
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

// Placed physically BEHIND the mountain silhouette range (z <= -86, well behind the z = -66 ridge)
// across three atmospheric sky depths, framing the distant planet at z = -155 and keeping the
// Chapter 03 headline and foreground canyon completely unobstructed.
const SKY_ASTEROID_ANCHORS: readonly SkyAsteroidAnchor[] = [
  // Closer open-sky depth (z = -86..-96, crisp silhouettes clearly behind the distant mountains)
  { x: -8.5, y: 26.5, z: -86, scale: 3.3, rotX: 0.4, rotY: 1.1, rotZ: 0.2, spinX: 0.018, spinY: 0.042, spinZ: 0.012, driftAmpX: 0.55, driftAmpY: 0.34, driftFreq: 0.24, phase: 0.0 },
  { x: 60.0, y: 25.5, z: -90, scale: 3.8, rotX: 1.1, rotY: 0.5, rotZ: -0.3, spinX: -0.022, spinY: 0.036, spinZ: 0.015, driftAmpX: 0.62, driftAmpY: 0.40, driftFreq: 0.21, phase: 1.1 },
  { x: 48.0, y: 26.0, z: -94, scale: 4.1, rotX: -0.6, rotY: 2.1, rotZ: 0.5, spinX: 0.014, spinY: -0.032, spinZ: 0.019, driftAmpX: 0.58, driftAmpY: 0.35, driftFreq: 0.19, phase: 2.2 },
  { x: -12.0, y: 36.5, z: -92, scale: 2.5, rotX: 1.3, rotY: 0.4, rotZ: -0.5, spinX: 0.021, spinY: 0.038, spinZ: -0.016, driftAmpX: 0.42, driftAmpY: 0.26, driftFreq: 0.26, phase: 1.7 },

  // Mid sky belt (z = -106..-118, sweeping diagonally across the celestial sky around the sun)
  { x: 15.0, y: 38.5, z: -108, scale: 2.8, rotX: 0.8, rotY: -0.9, rotZ: 0.4, spinX: 0.012, spinY: 0.029, spinZ: -0.014, driftAmpX: 0.64, driftAmpY: 0.36, driftFreq: 0.18, phase: 3.3 },
  { x: 16.5, y: 31.5, z: -112, scale: 3.1, rotX: 0.2, rotY: 1.7, rotZ: -0.7, spinX: -0.019, spinY: 0.044, spinZ: 0.011, driftAmpX: 0.48, driftAmpY: 0.30, driftFreq: 0.25, phase: 4.1 },
  { x: 64.0, y: 33.5, z: -110, scale: 3.5, rotX: -0.3, rotY: 0.8, rotZ: 1.1, spinX: 0.015, spinY: -0.025, spinZ: 0.017, driftAmpX: 0.60, driftAmpY: 0.42, driftFreq: 0.17, phase: 5.2 },
  { x: 76.0, y: 40.0, z: -116, scale: 2.9, rotX: 0.3, rotY: 2.7, rotZ: -0.4, spinX: 0.013, spinY: 0.026, spinZ: -0.011, driftAmpX: 0.50, driftAmpY: 0.32, driftFreq: 0.19, phase: 5.9 },
  { x: -1.5, y: 43.0, z: -115, scale: 2.2, rotX: -0.8, rotY: 2.4, rotZ: 0.2, spinX: -0.017, spinY: 0.031, spinZ: 0.013, driftAmpX: 0.38, driftAmpY: 0.24, driftFreq: 0.22, phase: 2.9 },

  // Far distant small asteroids framing the distant sun at (40, 40, -155) without blocking its core
  { x: 18.5, y: 44.0, z: -128, scale: 1.9, rotX: 0.5, rotY: 1.9, rotZ: -0.2, spinX: 0.024, spinY: -0.041, spinZ: 0.018, driftAmpX: 0.42, driftAmpY: 0.28, driftFreq: 0.23, phase: 3.8 },
  { x: 24.5, y: 42.5, z: -132, scale: 2.1, rotX: 1.6, rotY: 0.3, rotZ: 0.8, spinX: -0.016, spinY: 0.035, spinZ: -0.012, driftAmpX: 0.36, driftAmpY: 0.22, driftFreq: 0.27, phase: 4.7 },
  { x: 52.0, y: 48.0, z: -135, scale: 1.7, rotX: -1.1, rotY: 1.2, rotZ: -0.6, spinX: 0.014, spinY: 0.028, spinZ: 0.020, driftAmpX: 0.45, driftAmpY: 0.28, driftFreq: 0.20, phase: 0.6 },
  { x: 66.0, y: 48.5, z: -138, scale: 1.8, rotX: 0.9, rotY: -1.4, rotZ: 0.3, spinX: -0.020, spinY: -0.033, spinZ: 0.015, driftAmpX: 0.34, driftAmpY: 0.21, driftFreq: 0.28, phase: 2.5 },
  { x: 26.0, y: 53.0, z: -136, scale: 1.5, rotX: -0.5, rotY: 0.6, rotZ: 0.9, spinX: -0.015, spinY: 0.039, spinZ: 0.014, driftAmpX: 0.40, driftAmpY: 0.24, driftFreq: 0.24, phase: 3.1 },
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
