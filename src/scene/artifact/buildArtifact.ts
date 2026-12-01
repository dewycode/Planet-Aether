import * as THREE from 'three';
import type { ExternalAssetConfig } from '../../config/assets';
import { ARTIFACT_ANCHOR } from '../../core/expedition';
import {
  applyOpacityBindings,
  type LoadedAssetRecord,
  type OpacityBinding,
} from '../assetLoader';
import {
  createArtifactPulseMaterial,
  createLightBeamMaterial,
} from '../shaders';
import {
  createConnectorArmGeometry,
  createFacetedCrystalGeometry,
  createFracturedObsidianPillarGeometry,
  createSpindleFinialGeometry,
  createThickOrbitalRingGeometry,
} from './geometry';
import {
  generateBronzeRingTextures,
  generateCrystalTextures,
  generateObsidianPillarTextures,
} from './textures';
import { generateParticleSprite } from '../textures';

export interface ArtifactHandle {
  group: THREE.Group;
  proceduralRoot: THREE.Group;
  externalRoot: THREE.Group;
  outerGimbal: THREE.Object3D;
  innerGimbal: THREE.Object3D;
  coreMesh: THREE.Mesh;
  coreMaterial: THREE.MeshPhysicalMaterial;
  pylonMaterial: THREE.MeshStandardMaterial;
  cradleMaterial: THREE.MeshStandardMaterial;
  daisMaterial: THREE.MeshStandardMaterial;
  gimbalMaterial: THREE.MeshStandardMaterial;
  pulseMaterial: THREE.ShaderMaterial;
  beamMaterial: THREE.ShaderMaterial;
  pointLight: THREE.PointLight;
  colliderMesh: THREE.Mesh;
  hasExternalModel: () => boolean;
  attachExternalModel: (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => void;
  updateExtra: (
    elapsed: number,
    energyBoost: number,
    opacity: number,
    gimbalSpeed: number
  ) => void;
  dispose: () => void;
}

export function buildArtifactGroup(maxAnisotropy = 4): ArtifactHandle {
  const group = new THREE.Group();
  group.position.set(ARTIFACT_ANCHOR.x, ARTIFACT_ANCHOR.y, ARTIFACT_ANCHOR.z);

  // Separate roots so procedural fallback and external artifact.glb swap cleanly
  // while sharing ground pulse, vertical light beam, point light & raycast collider.
  const proceduralRoot = new THREE.Group();
  proceduralRoot.name = 'artifact_procedural_root';
  group.add(proceduralRoot);

  const externalRoot = new THREE.Group();
  externalRoot.name = 'artifact_external_root';
  externalRoot.visible = false;
  group.add(externalRoot);

  const centerY = 2.95; // World Y ~ 0.75, grounded cleanly above basin in Ch 04 & Ch 05

  const pillarTex = generateObsidianPillarTextures(maxAnisotropy);
  const ringTex = generateBronzeRingTextures(maxAnisotropy);
  const crystalTex = generateCrystalTextures(maxAnisotropy);

  // 1) Dark volcanic obsidian/basalt with engraved amber hairline channels
  const pylonMaterial = new THREE.MeshStandardMaterial({
    map: pillarTex.albedoMap,
    bumpMap: pillarTex.bumpMap,
    bumpScale: 0.095,
    roughnessMap: pillarTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.16,
    envMapIntensity: 0.42,
    emissive: new THREE.Color('#E39440'),
    emissiveMap: pillarTex.emissiveMap,
    emissiveIntensity: 0.82,
    flatShading: true,
    transparent: true,
    opacity: 0,
  });

  // 2) Aged dark metallic orbital rings
  const gimbalMaterial = new THREE.MeshStandardMaterial({
    map: ringTex.albedoMap,
    bumpMap: ringTex.bumpMap,
    bumpScale: 0.045,
    roughnessMap: ringTex.roughnessMap,
    color: new THREE.Color('#736B62'),
    roughness: 0.44,
    metalness: 0.86,
    envMapIntensity: 0.72,
    transparent: true,
    opacity: 0,
  });

  // 3) Muted warm bronze mechanical accents (spindle finials, flanges, brackets, mid ring)
  const bronzeMaterial = new THREE.MeshStandardMaterial({
    map: ringTex.albedoMap,
    bumpMap: ringTex.bumpMap,
    bumpScale: 0.035,
    roughnessMap: ringTex.roughnessMap,
    color: new THREE.Color('#A87F50'),
    roughness: 0.36,
    metalness: 0.88,
    envMapIntensity: 0.78,
    transparent: true,
    opacity: 0,
  });

  // 4) Grounded recessed dark basalt basin ring
  const cradleMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#12161D'),
    roughness: 0.9,
    metalness: 0.1,
    envMapIntensity: 0.35,
    transparent: true,
    opacity: 0,
  });

  // 5) Central smoky translucent crystal with restrained internal amber radiance
  const coreMaterial = new THREE.MeshPhysicalMaterial({
    map: crystalTex.albedoMap,
    bumpMap: crystalTex.bumpMap,
    bumpScale: 0.045,
    emissive: new THREE.Color('#DF8E3A'),
    emissiveMap: crystalTex.emissiveMap,
    emissiveIntensity: 0.68,
    roughness: 0.34,
    metalness: 0.12,
    clearcoat: 0.18,
    clearcoatRoughness: 0.32,
    ior: 1.55,
    envMapIntensity: 0.28,
    flatShading: true,
    transparent: true,
    opacity: 0,
  });

  const innerSparkMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#EBA652'),
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const disposables: Array<{ dispose: () => void }> = [
    pillarTex.albedoMap,
    pillarTex.bumpMap,
    pillarTex.roughnessMap,
    pillarTex.emissiveMap,
    ringTex.albedoMap,
    ringTex.bumpMap,
    ringTex.roughnessMap,
    crystalTex.albedoMap,
    crystalTex.emissiveMap,
    crystalTex.bumpMap,
    pylonMaterial,
    gimbalMaterial,
    bronzeMaterial,
    cradleMaterial,
    coreMaterial,
    innerSparkMat,
  ];

  // --- A. Grounded Organic Volcanic Basalt Plinth & Rooted Canyon Spires ---
  const daisGroup = new THREE.Group();
  daisGroup.name = 'artifact_plinth_dais';
  group.add(daisGroup);

  const daisMat = new THREE.MeshStandardMaterial({
    bumpMap: pillarTex.bumpMap,
    bumpScale: 0.08,
    roughnessMap: pillarTex.roughnessMap,
    color: new THREE.Color('#0A0E14'),
    roughness: 0.96,
    metalness: 0.03,
    envMapIntensity: 0.02,
    flatShading: false,
    transparent: true,
    opacity: 0,
  });

  // Soft radial contact shadow anchored directly onto the upper dais under the relic
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
  sGrad.addColorStop(0, 'rgba(2, 4, 7, 0.92)');
  sGrad.addColorStop(0.45, 'rgba(3, 5, 9, 0.62)');
  sGrad.addColorStop(0.82, 'rgba(4, 7, 12, 0.16)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  disposables.push(daisMat, contactShadowTex, contactShadowMat);

  const sculptBasaltMound = (
    rTop: number,
    rBot: number,
    height: number,
    seed: number,
    sinkBottom = 0
  ): THREE.BufferGeometry => {
    const geo = new THREE.CylinderGeometry(rTop, rBot, height, 36, 5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.01) {
        const ripple =
          0.06 * Math.sin(ang * 5.0 + seed) +
          0.04 * Math.cos(ang * 9.0 - seed * 1.4) +
          0.02 * Math.sin(vy * 6.0 + ang * 3.0);
        const factor = 1 + ripple;
        pos.setX(i, vx * factor);
        pos.setZ(i, vz * factor);
        if (vy > 0) {
          pos.setY(i, vy + Math.sin(ang * 4.0 + seed) * 0.02);
        } else if (sinkBottom > 0) {
          pos.setY(i, vy - sinkBottom);
        }
      }
    }
    geo.computeVertexNormals();
    return geo;
  };

  const daisTier1Geo = sculptBasaltMound(2.15, 3.25, 0.24, 1.2, 0.20);
  daisTier1Geo.translate(0, 0.02, 0);
  const daisTier1 = new THREE.Mesh(daisTier1Geo, daisMat);
  daisTier1.receiveShadow = true;
  daisTier1.castShadow = true;
  daisGroup.add(daisTier1);

  const daisTier2Geo = sculptBasaltMound(1.42, 2.02, 0.18, 3.7, 0.08);
  daisTier2Geo.translate(0, 0.18, 0);
  const daisTier2 = new THREE.Mesh(daisTier2Geo, daisMat);
  daisTier2.receiveShadow = true;
  daisTier2.castShadow = true;
  daisGroup.add(daisTier2);

  const contactGeo = new THREE.PlaneGeometry(4.8, 4.8);
  contactGeo.rotateX(-Math.PI / 2);
  const contactDisc = new THREE.Mesh(contactGeo, contactShadowMat);
  contactDisc.position.set(0, 0.40, 0);
  daisGroup.add(contactDisc);

  // Procedural basin collar (kept inside proceduralRoot)
  const basinGeo = new THREE.CylinderGeometry(3.1, 3.55, 0.2, 12);
  basinGeo.translate(0, 0.1, 0);
  const basinMesh = new THREE.Mesh(basinGeo, cradleMaterial);
  basinMesh.receiveShadow = true;
  proceduralRoot.add(basinMesh);
  disposables.push(daisTier1Geo, daisTier2Geo, contactGeo, basinGeo);

  // --- B. Three Massive Fractured Vertically Elongated Obsidian Pillars ---
  const pillarsGroup = new THREE.Group();
  pillarsGroup.position.set(0, centerY, 0);
  proceduralRoot.add(pillarsGroup);

  const pillarRadius = 1.92;
  const collarRingGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.14, 16);
  const boltGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.18, 8);
  disposables.push(collarRingGeo, boltGeo);

  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.28;
    const pivot = new THREE.Group();
    pivot.rotation.y = angle;

    const pillarGeo = createFracturedObsidianPillarGeometry(i + 1.37, 5.55);
    disposables.push(pillarGeo);

    const pillarMesh = new THREE.Mesh(pillarGeo, pylonMaterial);
    const yOffset = i === 0 ? 0.14 : i === 1 ? -0.1 : 0.04;
    pillarMesh.position.set(0, yOffset, pillarRadius);
    pillarMesh.rotation.x = -0.025;
    pillarMesh.castShadow = true;
    pillarMesh.receiveShadow = true;
    pivot.add(pillarMesh);

    [-1.42, 1.42].forEach((socketY) => {
      const socket = new THREE.Mesh(collarRingGeo, bronzeMaterial);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(0, socketY + yOffset * 0.4, pillarRadius - 0.24);
      pivot.add(socket);
    });

    pillarsGroup.add(pivot);
  }

  // --- C. Central Turned Bronze Mechanical Spindle, Caps & Structural Struts ---
  const spindleGroup = new THREE.Group();
  spindleGroup.position.set(0, centerY, 0);
  proceduralRoot.add(spindleGroup);

  const finialGeo = createSpindleFinialGeometry();
  disposables.push(finialGeo);

  const upperFinial = new THREE.Mesh(finialGeo, bronzeMaterial);
  upperFinial.position.set(0, 1.02, 0);
  upperFinial.castShadow = true;
  spindleGroup.add(upperFinial);

  const lowerFinial = new THREE.Mesh(finialGeo, bronzeMaterial);
  lowerFinial.rotation.x = Math.PI;
  lowerFinial.position.set(0, -1.02, 0);
  lowerFinial.castShadow = true;
  spindleGroup.add(lowerFinial);

  const capGeo = createFracturedObsidianPillarGeometry(7.9, 1.12);
  capGeo.scale(0.64, 1.0, 0.64);
  disposables.push(capGeo);

  const upperCap = new THREE.Mesh(capGeo, pylonMaterial);
  upperCap.position.set(0, 2.26, 0);
  upperCap.castShadow = true;
  spindleGroup.add(upperCap);

  const lowerCap = new THREE.Mesh(capGeo, pylonMaterial);
  lowerCap.rotation.x = Math.PI;
  lowerCap.position.set(0, -2.26, 0);
  lowerCap.castShadow = true;
  spindleGroup.add(lowerCap);

  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.28;
    const pivot = new THREE.Group();
    pivot.rotation.y = angle;

    const upperArmGeo = createConnectorArmGeometry(
      new THREE.Vector3(0, 1.66, 0.22),
      new THREE.Vector3(0, 1.62, pillarRadius * 0.56),
      new THREE.Vector3(0, 1.42, pillarRadius - 0.24),
      0.046
    );
    const lowerArmGeo = createConnectorArmGeometry(
      new THREE.Vector3(0, -1.66, 0.22),
      new THREE.Vector3(0, -1.62, pillarRadius * 0.56),
      new THREE.Vector3(0, -1.42, pillarRadius - 0.24),
      0.046
    );
    disposables.push(upperArmGeo, lowerArmGeo);

    const upperArm = new THREE.Mesh(upperArmGeo, bronzeMaterial);
    const lowerArm = new THREE.Mesh(lowerArmGeo, bronzeMaterial);
    pivot.add(upperArm, lowerArm);

    const hingePin = new THREE.Mesh(boltGeo, bronzeMaterial);
    hingePin.rotation.z = Math.PI / 2;
    hingePin.position.set(0, 1.42, pillarRadius - 0.26);
    pivot.add(hingePin);

    spindleGroup.add(pivot);
  }

  // --- D. Multiple Concentric Thick Intersecting Orbital Rings ---
  const outerRingGeo = createThickOrbitalRingGeometry(1.46, 0.16, 0.11, 80);
  const midRingGeo = createThickOrbitalRingGeometry(1.28, 0.13, 0.09, 72);
  const innerRingGeo = createThickOrbitalRingGeometry(1.08, 0.11, 0.08, 64);
  disposables.push(outerRingGeo, midRingGeo, innerRingGeo);

  const outerTilt = new THREE.Group();
  outerTilt.position.set(0, centerY, 0);
  outerTilt.rotation.set(0.14, 0.26, 0.1);
  proceduralRoot.add(outerTilt);

  const outerGimbal = new THREE.Group();
  const outerRingMesh = new THREE.Mesh(outerRingGeo, gimbalMaterial);
  outerRingMesh.castShadow = true;
  outerRingMesh.receiveShadow = true;
  outerGimbal.add(outerRingMesh);

  const pinL = new THREE.Mesh(boltGeo, bronzeMaterial);
  pinL.rotation.z = Math.PI / 2;
  pinL.position.set(-1.46, 0, 0);
  const pinR = new THREE.Mesh(boltGeo, bronzeMaterial);
  pinR.rotation.z = Math.PI / 2;
  pinR.position.set(1.46, 0, 0);
  outerGimbal.add(pinL, pinR);
  outerTilt.add(outerGimbal);

  const midTilt = new THREE.Group();
  midTilt.position.set(0, centerY, 0);
  midTilt.rotation.set(0.68, -0.35, 0.72);
  proceduralRoot.add(midTilt);

  const midGimbal = new THREE.Group();
  const midRingMesh = new THREE.Mesh(midRingGeo, bronzeMaterial);
  midRingMesh.castShadow = true;
  midGimbal.add(midRingMesh);
  midTilt.add(midGimbal);

  const innerTilt = new THREE.Group();
  innerTilt.position.set(0, centerY, 0);
  innerTilt.rotation.set(-0.62, 0.42, -0.78);
  proceduralRoot.add(innerTilt);

  const innerGimbal = new THREE.Group();
  const innerRingMesh = new THREE.Mesh(innerRingGeo, gimbalMaterial);
  innerRingMesh.castShadow = true;
  innerGimbal.add(innerRingMesh);
  innerTilt.add(innerGimbal);

  // --- E. Suspended Elongated Faceted Smoky-Amber Crystal Core ---
  const coreGeo = createFacetedCrystalGeometry(1.94, 0.38);
  disposables.push(coreGeo);
  const coreMesh = new THREE.Mesh(coreGeo, coreMaterial);
  coreMesh.position.set(0, centerY, 0);
  coreMesh.castShadow = true;
  proceduralRoot.add(coreMesh);

  const sparkGeo = createFacetedCrystalGeometry(0.84, 0.14);
  disposables.push(sparkGeo);
  const sparkMesh = new THREE.Mesh(sparkGeo, innerSparkMat);
  coreMesh.add(sparkMesh);

  // --- F. Grounded Resonance Pulse Disc, Harmonic Beam, Light & Collider ---
  const pulseGeo = new THREE.PlaneGeometry(8.8, 8.8);
  pulseGeo.rotateX(-Math.PI / 2);
  const pulseMaterial = createArtifactPulseMaterial();
  const pulseDisc = new THREE.Mesh(pulseGeo, pulseMaterial);
  pulseDisc.position.set(0, 0.21, 0);
  group.add(pulseDisc);
  disposables.push(pulseGeo, pulseMaterial);

  const beamGeo = new THREE.CylinderGeometry(0.16, 0.48, 18, 24, 1, true);
  beamGeo.translate(0, 11.4, 0);
  const beamMaterial = createLightBeamMaterial();
  const beamMesh = new THREE.Mesh(beamGeo, beamMaterial);
  group.add(beamMesh);
  disposables.push(beamGeo, beamMaterial);

  const pointLight = new THREE.PointLight('#E59442', 1.4, 18, 1.5);
  pointLight.position.set(0, centerY, 0);
  group.add(pointLight);

  const colliderGeo = new THREE.SphereGeometry(2.35, 12, 12);
  const colliderMat = new THREE.MeshBasicMaterial({ visible: false });
  const colliderMesh = new THREE.Mesh(colliderGeo, colliderMat);
  colliderMesh.position.set(0, centerY, 0);
  colliderMesh.layers.set(1);
  group.add(colliderMesh);
  disposables.push(colliderGeo, colliderMat);

  // --- F2. Restrained Internal Warm Harmonic Core for external alienartifact.glb ---
  const extCoreGroup = new THREE.Group();
  extCoreGroup.name = 'artifact_external_inner_core';
  const extCoreGeo = createFacetedCrystalGeometry(1.18, 0.19);
  const extCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#E3923E'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSpriteTex = generateParticleSprite();
  const extCoreOrbMat = new THREE.SpriteMaterial({
    map: glowSpriteTex,
    color: new THREE.Color('#F29E44'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const extCoreMesh = new THREE.Mesh(extCoreGeo, extCoreMat);
  const extCoreSprite = new THREE.Sprite(extCoreOrbMat);
  extCoreSprite.scale.set(1.5, 1.5, 1.5);
  extCoreGroup.add(extCoreMesh, extCoreSprite);
  extCoreGroup.position.set(0, 3.05, 0);
  extCoreGroup.visible = false;
  externalRoot.add(extCoreGroup);
  disposables.push(extCoreGeo, extCoreMat, glowSpriteTex, extCoreOrbMat);

  // --- G. External GLB State (when artifact.glb is provided) ---
  let externalActive = false;
  let externalBindings: OpacityBinding[] = [];
  let externalCoreParts: Array<{ obj: THREE.Object3D; baseY: number }> = [];
  let externalRingParts: THREE.Object3D[] = [];
  let externalEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }> = [];

  const attachExternalModel = (
    record: LoadedAssetRecord,
    config: ExternalAssetConfig
  ) => {
    if (record.status !== 'loaded' || !record.scene) return;

    externalRoot.clear();
    externalRoot.add(record.scene);
    externalRoot.add(extCoreGroup);
    extCoreGroup.visible = true;
    externalRoot.visible = true;
    proceduralRoot.visible = false;
    externalActive = true;
    externalBindings = record.opacityBindings;

    const keepEffects = config.options?.keepExternalEffects ?? true;
    pulseDisc.visible = keepEffects;
    beamMesh.visible = keepEffects;

    const coreMatchers = (config.options?.corePartNames ?? ['core', 'crystal']).map((s) =>
      s.toLowerCase()
    );
    const ringMatchers = (config.options?.ringPartNames ?? ['ring', 'gimbal']).map((s) =>
      s.toLowerCase()
    );

    externalCoreParts = [];
    externalRingParts = [];
    externalEmissiveMats = [];
    const seenVisited = new Set<THREE.Material>();

    record.scene.traverse((obj) => {
      const lower = (obj.name || '').toLowerCase();
      if (lower && coreMatchers.some((k) => lower.includes(k))) {
        externalCoreParts.push({ obj, baseY: obj.position.y });
      } else if (lower && ringMatchers.some((k) => lower.includes(k))) {
        externalRingParts.push(obj);
      }

      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m || seenVisited.has(m)) continue;
          seenVisited.add(m);
          const std = m as THREE.MeshStandardMaterial;
          if (typeof std.roughness === 'number') {
            std.roughness = Math.min(std.roughness, 0.72);
          }
          if (typeof std.metalness === 'number') {
            std.metalness = Math.max(std.metalness, 0.14);
          }
          if ('envMapIntensity' in std) {
            std.envMapIntensity = config.envMapIntensity;
          }
          if (std.emissive && (std.emissive.r > 0.01 || std.emissive.g > 0.01 || std.emissive.b > 0.01)) {
            externalEmissiveMats.push({
              mat: std,
              baseIntensity: typeof std.emissiveIntensity === 'number' ? std.emissiveIntensity : 1,
            });
          }
        }
      }
    });

    // Position restrained warm interior crystal & core point light inside the central ring opening
    if (record.bounds && !record.bounds.isEmpty()) {
      const boxCenter = new THREE.Vector3();
      const boxSize = new THREE.Vector3();
      record.bounds.getCenter(boxCenter);
      record.bounds.getSize(boxSize);
      const innerY = Math.max(2.3, boxCenter.y - boxSize.y * 0.03);
      extCoreGroup.position.set(boxCenter.x, innerY, boxCenter.z);
      pointLight.position.set(boxCenter.x, innerY, boxCenter.z + 0.55);
      colliderMesh.position.copy(boxCenter);
      const radius = Math.max(1.8, Math.max(boxSize.x, boxSize.y, boxSize.z) * 0.48);
      colliderMesh.scale.setScalar(radius / 2.35);
    }
  };

  const updateExtra = (
    elapsed: number,
    energyBoost: number,
    opacity: number,
    gimbalSpeed: number
  ) => {
    const needsTransparent = opacity < 0.995;
    daisMat.opacity = opacity;
    contactShadowMat.opacity = opacity * 0.92;
    if (daisMat.transparent !== needsTransparent) {
      daisMat.transparent = needsTransparent;
      daisMat.depthWrite = !needsTransparent;
      daisMat.needsUpdate = true;
    }

    if (externalActive) {
      applyOpacityBindings(externalBindings, opacity);

      // Subtle restrained interior amber core resonance centered inside the alienartifact.glb ring
      const pulse = 0.85 + 0.15 * Math.sin(elapsed * 2.1);
      extCoreMat.opacity = opacity * (0.28 + energyBoost * 0.54) * pulse;
      extCoreOrbMat.opacity = opacity * (0.14 + energyBoost * 0.36) * pulse;
      extCoreGroup.rotation.y = elapsed * (0.45 + energyBoost * 0.9);
      const coreScale = 0.88 + energyBoost * 0.28;
      extCoreGroup.scale.setScalar(coreScale);

      // Boost any emissive seams/crystals on the external GLB when activated
      for (let i = 0; i < externalEmissiveMats.length; i++) {
        const em = externalEmissiveMats[i];
        em.mat.emissiveIntensity = em.baseIntensity * (0.65 + energyBoost * 1.45);
      }

      if (externalRingParts.length > 0 || externalCoreParts.length > 0) {
        for (let i = 0; i < externalRingParts.length; i++) {
          const ring = externalRingParts[i];
          const dir = i % 2 === 0 ? 1 : -1;
          ring.rotation.y = elapsed * gimbalSpeed * 0.55 * dir;
          ring.rotation.x = Math.sin(elapsed * 0.35 + i) * 0.22;
        }
        for (let i = 0; i < externalCoreParts.length; i++) {
          const core = externalCoreParts[i];
          core.obj.rotation.y = elapsed * (0.5 + energyBoost * 1.1);
          core.obj.position.y = core.baseY + Math.sin(elapsed * 1.35) * 0.05;
        }
      } else {
        externalRoot.position.y = Math.sin(elapsed * 1.15) * (0.025 + energyBoost * 0.035);
        externalRoot.rotation.y = Math.sin(elapsed * 0.32) * (0.035 + energyBoost * 0.05);
        externalRoot.rotation.z = Math.sin(elapsed * 0.45) * 0.012;
      }
      return;
    }

    // Procedural fallback animation
    bronzeMaterial.opacity = opacity;
    pylonMaterial.emissiveIntensity = 0.65 + energyBoost * 1.35;
    innerSparkMat.opacity = opacity * (0.22 + energyBoost * 0.48);

    outerGimbal.rotation.z = elapsed * gimbalSpeed * 0.52;
    outerGimbal.rotation.y = Math.sin(elapsed * 0.28) * 0.18;

    midGimbal.rotation.z = -elapsed * gimbalSpeed * 0.78;
    midGimbal.rotation.x = Math.cos(elapsed * 0.34) * 0.16;

    innerGimbal.rotation.z = elapsed * gimbalSpeed * 1.05;
    innerGimbal.rotation.y = Math.sin(elapsed * 0.41) * 0.2;

    coreMesh.position.y = centerY + Math.sin(elapsed * 1.35) * 0.05;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    proceduralRoot,
    externalRoot,
    outerGimbal,
    innerGimbal,
    coreMesh,
    coreMaterial,
    pylonMaterial,
    cradleMaterial,
    daisMaterial: daisMat,
    gimbalMaterial,
    pulseMaterial,
    beamMaterial,
    pointLight,
    colliderMesh,
    hasExternalModel: () => externalActive,
    attachExternalModel,
    updateExtra,
    dispose,
  };
}
