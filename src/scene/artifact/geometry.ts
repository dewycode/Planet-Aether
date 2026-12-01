import * as THREE from 'three';

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;

  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;

  return nxy0 + (nxy1 - nxy0) * uz;
}

/**
 * Builds a sleek, towering fractured volcanic obsidian pillar with sharp tapered
 * top & bottom spires, stepped basalt cleavage shelves, and a dressed planar outer
 * bevel face for engraved geometric runes.
 */
export function createFracturedObsidianPillarGeometry(
  seed: number,
  height = 5.55
): THREE.BufferGeometry {
  const vSegments = 38;
  const rSegments = 16;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= vSegments; iy++) {
    const t = iy / vSegments; // 0 = bottom point, 1 = top crown
    const y = (t - 0.5) * height;

    // Reference silhouette: crisp chiseled point at bottom, broad stepped mid-column,
    // tapering cleanly into a tall fractured obsidian spire at top.
    let widthScale = 1.0;
    if (t < 0.22) {
      widthScale = 0.10 + Math.pow(t / 0.22, 0.78) * 0.86;
    } else if (t < 0.70) {
      const stepWave = Math.sin(t * 24.0 + seed * 1.9) * 0.075;
      widthScale = 0.96 + Math.sin((t - 0.22) * 3.4) * 0.12 + stepWave;
    } else {
      const crownT = (t - 0.70) / 0.30;
      widthScale = Math.max(0.08, 1.0 - Math.pow(crownT, 1.2) * 0.92);
    }

    const spineShiftX = Math.sin(t * 4.8 + seed * 2.1) * 0.025;
    const spineShiftZ = Math.cos(t * 3.6 + seed * 1.3) * 0.022;

    for (let ir = 0; ir <= rSegments; ir++) {
      const u = ir / rSegments;
      const theta = (u - 0.5) * Math.PI * 2; // 0 = outward carved front face (+Z)

      // Sleeker monolith cross-section matching the tall proportions of the reference
      const baseRx = 0.33 * widthScale;
      const baseRz = 0.30 * widthScale;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Front dressed face: u in [0.40, 0.60] -> crisp flat bevel
      const distFromFront = Math.abs(u - 0.5);
      const frontFlatMask =
        distFromFront < 0.10
          ? 1.0
          : Math.max(0.0, 1.0 - (distFromFront - 0.10) / 0.07);

      const stepY = Math.floor(t * 16 + seed) / 16;
      const strataNoise = noise3(
        sinT * 2.8 + seed * 3.1,
        stepY * 10.5 + seed,
        cosT * 2.8
      );
      const sharpRidge =
        1.0 -
        Math.abs(
          noise3(sinT * 4.6 - seed, t * 15.0, cosT * 4.6 + seed * 2.0) * 2.0 - 1.0
        );

      const fractureAmp = (1.0 - frontFlatMask * 0.94) * widthScale;
      const radialDisp =
        (strataNoise - 0.45) * 0.25 * fractureAmp +
        sharpRidge * 0.17 * fractureAmp;

      let px = sinT * (baseRx + radialDisp * 0.85) + spineShiftX;
      let pz = cosT * (baseRz + radialDisp) + spineShiftZ;

      if (frontFlatMask > 0.05) {
        const flatZ = baseRz * 0.94 + spineShiftZ;
        pz = pz * (1 - frontFlatMask) + flatZ * frontFlatMask;
        px = px * (1 - frontFlatMask * 0.16);
      }

      const py =
        y +
        (1.0 - frontFlatMask) *
          (strataNoise - 0.5) *
          0.14 *
          Math.sin(t * Math.PI);

      positions.push(px, py, pz);
      uvs.push(u, t);
    }
  }

  const stride = rSegments + 1;
  for (let iy = 0; iy < vSegments; iy++) {
    for (let ir = 0; ir < rSegments; ir++) {
      const a = iy * stride + ir;
      const b = a + 1;
      const c = (iy + 1) * stride + ir;
      const d = c + 1;

      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const indexedGeo = new THREE.BufferGeometry();
  indexedGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  indexedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexedGeo.setIndex(indices);

  const facetedGeo = indexedGeo.toNonIndexed();
  indexedGeo.dispose();
  facetedGeo.computeVertexNormals();
  return facetedGeo;
}

/**
 * Builds a thick, chamfered metallic orbital ring band with raised rim lips
 * and clean cylindrical UVs along the outer band so degree markings wrap cleanly.
 */
export function createThickOrbitalRingGeometry(
  radius: number,
  bandWidth: number,
  thickness: number,
  radialSegments = 72
): THREE.BufferGeometry {
  const halfW = bandWidth * 0.5;
  const innerR = radius - thickness * 0.5;
  const outerR = radius + thickness * 0.5;
  const rimR = outerR + thickness * 0.15;
  const bevel = thickness * 0.16;

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -halfW + bevel * 0.5),
    new THREE.Vector2(innerR + bevel * 0.4, -halfW),
    new THREE.Vector2(rimR - bevel * 0.3, -halfW),
    new THREE.Vector2(rimR, -halfW + bevel * 0.4),
    new THREE.Vector2(rimR, -halfW * 0.68),
    new THREE.Vector2(outerR, -halfW * 0.62),
    new THREE.Vector2(outerR, halfW * 0.62),
    new THREE.Vector2(rimR, halfW * 0.68),
    new THREE.Vector2(rimR, halfW - bevel * 0.4),
    new THREE.Vector2(rimR - bevel * 0.3, halfW),
    new THREE.Vector2(innerR + bevel * 0.4, halfW),
    new THREE.Vector2(innerR, halfW - bevel * 0.5),
    new THREE.Vector2(innerR, -halfW + bevel * 0.5),
  ];

  const geo = new THREE.LatheGeometry(profile, radialSegments);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the central elongated faceted smoky-amber crystal (irregular 7-sided
 * multi-tiered bipyramidal prism, non-indexed for crisp outward crystal facets).
 */
export function createFacetedCrystalGeometry(
  height = 1.92,
  maxRadius = 0.38
): THREE.BufferGeometry {
  const sides = 7;
  const halfH = height * 0.5;

  const bottomApex = new THREE.Vector3(0, -halfH, 0);
  const topApex = new THREE.Vector3(0, halfH, 0);

  const lowerRing: THREE.Vector3[] = [];
  const waistRing: THREE.Vector3[] = [];
  const upperRing: THREE.Vector3[] = [];

  for (let i = 0; i < sides; i++) {
    const a1 = (i / sides) * Math.PI * 2;
    const a2 = ((i + 0.38) / sides) * Math.PI * 2;
    const a3 = ((i + 0.16) / sides) * Math.PI * 2;

    const rVar1 = 0.72 + (i % 3) * 0.08;
    const rVar2 = 0.94 + ((i + 1) % 3) * 0.08;
    const rVar3 = 0.68 + ((i + 2) % 3) * 0.09;

    lowerRing.push(
      new THREE.Vector3(
        Math.cos(a1) * maxRadius * rVar1,
        -halfH * 0.34 + ((i % 2) - 0.5) * 0.07,
        Math.sin(a1) * maxRadius * rVar1
      )
    );
    waistRing.push(
      new THREE.Vector3(
        Math.cos(a2) * maxRadius * rVar2,
        ((i % 3) - 1) * 0.05,
        Math.sin(a2) * maxRadius * rVar2
      )
    );
    upperRing.push(
      new THREE.Vector3(
        Math.cos(a3) * maxRadius * rVar3,
        halfH * 0.36 + (((i + 1) % 2) - 0.5) * 0.06,
        Math.sin(a3) * maxRadius * rVar3
      )
    );
  }

  const pos: number[] = [];
  const uv: number[] = [];

  const pushTri = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    p3: THREE.Vector3,
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    u3: number,
    v3: number
  ) => {
    pos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
    uv.push(u1, v1, u2, v2, u3, v3);
  };

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const u0 = i / sides;
    const u1 = (i + 1) / sides;

    pushTri(bottomApex, lowerRing[i], lowerRing[next], (u0 + u1) * 0.5, 0, u0, 0.3, u1, 0.3);
    pushTri(lowerRing[i], waistRing[i], lowerRing[next], u0, 0.3, u0, 0.5, u1, 0.3);
    pushTri(lowerRing[next], waistRing[i], waistRing[next], u1, 0.3, u0, 0.5, u1, 0.5);
    pushTri(waistRing[i], upperRing[i], waistRing[next], u0, 0.5, u0, 0.72, u1, 0.5);
    pushTri(waistRing[next], upperRing[i], upperRing[next], u1, 0.5, u0, 0.72, u1, 0.72);
    pushTri(upperRing[i], topApex, upperRing[next], u0, 0.72, (u0 + u1) * 0.5, 1.0, u1, 0.72);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the turned bronze mechanical spindle hub with broad flanged collar disc
 * and tapered needle tip cradling the crystal apex (matching reference top & bottom).
 */
export function createSpindleFinialGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.045, 0.0), // slender tip touching crystal point
    new THREE.Vector2(0.068, 0.16),
    new THREE.Vector2(0.16, 0.24),
    new THREE.Vector2(0.16, 0.32),
    new THREE.Vector2(0.10, 0.36),
    new THREE.Vector2(0.10, 0.56),
    new THREE.Vector2(0.42, 0.62), // broad machined bronze flange disc
    new THREE.Vector2(0.42, 0.70),
    new THREE.Vector2(0.24, 0.75),
    new THREE.Vector2(0.24, 0.95),
    new THREE.Vector2(0.16, 1.04),
    new THREE.Vector2(0.16, 1.18),
    new THREE.Vector2(0.05, 1.24),
    new THREE.Vector2(0.0, 1.24),
  ];

  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds curved mechanical connector struts hugging the orbital cage between
 * the central spindle hubs and the inner rock faces of the obsidian pillars.
 */
export function createConnectorArmGeometry(
  start: THREE.Vector3,
  mid: THREE.Vector3,
  end: THREE.Vector3,
  radius = 0.045
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([start, mid, end]);
  const geo = new THREE.TubeGeometry(curve, 18, radius, 8, false);
  geo.computeVertexNormals();
  return geo;
}
