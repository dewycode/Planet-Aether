import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTIFACT_ANCHOR,
  CHAPTERS,
  computeArtifactEnergy,
  evaluateCameraRig,
  evaluateOrbitalAsteroidTransform,
  generateOrbitalBeltSpecs,
  getChapterAtProgress,
  groundHeightAt,
} from './expedition';

test('getChapterAtProgress maps boundaries across all 6 chapters cleanly', () => {
  assert.equal(getChapterAtProgress(-0.2).chapter.id, 'origin');
  assert.equal(getChapterAtProgress(0.0).chapter.id, 'origin');
  assert.equal(getChapterAtProgress(0.2).chapter.id, 'descent');
  assert.equal(getChapterAtProgress(0.42).chapter.id, 'unknown');
  assert.equal(getChapterAtProgress(0.6).chapter.id, 'signal');
  assert.equal(getChapterAtProgress(0.75).chapter.id, 'exploration');
  assert.equal(getChapterAtProgress(0.95).chapter.id, 'horizon');
  assert.equal(getChapterAtProgress(1.5).chapter.id, 'horizon');
  assert.equal(CHAPTERS.length, 6);
});

test('evaluateCameraRig produces finite continuous camera and atmosphere transitions', () => {
  const samples = [0, 0.1, 0.25, 0.4, 0.58, 0.75, 0.9, 1.0];
  for (const s of samples) {
    const rig = evaluateCameraRig(s, null, 16 / 9, 0.2, -0.1);
    assert.ok(Number.isFinite(rig.cameraPos.x));
    assert.ok(Number.isFinite(rig.cameraPos.y));
    assert.ok(Number.isFinite(rig.cameraPos.z));
    assert.ok(rig.fov >= 35 && rig.fov <= 65);
    assert.ok(rig.planetOpacity >= 0 && rig.planetOpacity <= 1);
    assert.ok(rig.terrainOpacity >= 0 && rig.terrainOpacity <= 1);
  }

  // Origin shows planet and hides terrain; Horizon hides planet and raises sun
  const originRig = evaluateCameraRig(0, null, 1.6);
  assert.equal(originRig.planetOpacity, 1);
  assert.equal(originRig.orbitalBeltOpacity, 1);
  assert.equal(originRig.terrainOpacity, 0);
  assert.equal(originRig.sunIntensity, 0);

  const horizonRig = evaluateCameraRig(1, null, 1.6);
  assert.equal(horizonRig.planetOpacity, 0);
  assert.equal(horizonRig.orbitalBeltOpacity, 0);
  assert.equal(horizonRig.terrainOpacity, 1);
  assert.ok(horizonRig.sunIntensity > 2.0);
  assert.ok(horizonRig.sunElevation > 10);
});

test('evaluateCameraRig adapts framing for portrait mobile viewports', () => {
  const desktopOrigin = evaluateCameraRig(0, null, 1440 / 900);
  const mobileOrigin = evaluateCameraRig(0, null, 390 / 844);
  assert.ok(mobileOrigin.cameraPos.z > desktopOrigin.cameraPos.z);
  assert.equal(mobileOrigin.planetPos.x, 0);
});

test('evaluateCameraRig shifts focus for Chapter 05 discoveries', () => {
  const planetFocus = evaluateCameraRig(0.77, 'planet', 1.6);
  const artifactFocus = evaluateCameraRig(0.77, 'artifact', 1.6);
  assert.ok(planetFocus.lookAt.y > artifactFocus.lookAt.y);
  assert.ok(artifactFocus.cameraPos.z < planetFocus.cameraPos.z);
});

test('groundHeightAt builds flat basin around artifact anchor and high rear ridges', () => {
  const centerH = groundHeightAt(ARTIFACT_ANCHOR.x, ARTIFACT_ANCHOR.z);
  const nearbyH = groundHeightAt(ARTIFACT_ANCHOR.x + 2.5, ARTIFACT_ANCHOR.z + 2.0);
  const mountainH = groundHeightAt(0, -68);
  assert.ok(Math.abs(centerH - nearbyH) < 0.05);
  assert.ok(mountainH > centerH + 10);
});

test('computeArtifactEnergy amplifies energy and spin when activated', () => {
  const dormant = computeArtifactEnergy(false, 0, 1.0);
  const active = computeArtifactEnergy(true, 1, 1.0);
  assert.ok(active.gimbalSpeed > dormant.gimbalSpeed);
  assert.ok(active.corePulse > dormant.corePulse);
  assert.ok(active.amberEmissive > dormant.amberEmissive);
});

test('Chapter 02 spacecraft executes Descent and returns on muted Ch 05 exploration recon pass', () => {
  const origin = evaluateCameraRig(0.0, null, 1.6);
  const descentEarly = evaluateCameraRig(0.17, null, 1.6);
  const descentMid = evaluateCameraRig(0.22, null, 1.6);
  const descentLate = evaluateCameraRig(0.29, null, 1.6);
  const unknown = evaluateCameraRig(0.42, null, 1.6);
  const signal = evaluateCameraRig(0.60, null, 1.6);
  const explorePlanet = evaluateCameraRig(0.77, 'planet', 1.6);
  const exploreArtifact = evaluateCameraRig(0.77, 'artifact', 1.6);
  const horizon = evaluateCameraRig(1.0, null, 1.6);

  assert.equal(origin.spacecraftOpacity, 0);
  assert.ok(descentMid.spacecraftOpacity > 0.9);
  assert.ok(descentMid.cloudVeilOpacity > 0.4);
  assert.ok(evaluateCameraRig(0.26, null, 1.6).cloudVeilOpacity > 0.55);
  assert.ok(descentMid.environmentIntensity >= 0.25 && descentMid.environmentIntensity <= 0.40);
  assert.ok(unknown.environmentIntensity <= 0.42);
  assert.ok(descentLate.spacecraftPos.z < descentEarly.spacecraftPos.z);
  assert.equal(unknown.spacecraftOpacity, 0);
  assert.equal(signal.spacecraftOpacity, 0);
  assert.ok(explorePlanet.spacecraftOpacity > 0.9);
  assert.equal(exploreArtifact.spacecraftOpacity, 0);
  assert.equal(horizon.spacecraftOpacity, 0);
});

test('Chapter 03 asteroids and sun.glb appear cleanly in Unknown while planet fades out (and Ch 02 sun stays distant)', () => {
  const origin = evaluateCameraRig(0.0, null, 1.6);
  const descent = evaluateCameraRig(0.22, null, 1.6);
  const handoff = evaluateCameraRig(0.295, null, 1.6);
  const unknown = evaluateCameraRig(0.42, null, 1.6);
  const signal = evaluateCameraRig(0.60, null, 1.6);
  const horizon = evaluateCameraRig(1.0, null, 1.6);

  assert.equal(origin.asteroidsOpacity, 0);
  assert.equal(origin.skySunOpacity, 0);
  assert.equal(descent.asteroidsOpacity, 0);
  assert.ok(descent.skySunOpacity > 0.9);
  assert.ok(descent.skySunScale < 0.35);
  assert.equal(handoff.skySunOpacity, 0);
  assert.ok(unknown.asteroidsOpacity > 0.9);
  assert.ok(unknown.skySunOpacity > 0.9);
  assert.equal(unknown.planetOpacity, 0);
  assert.ok(unknown.terrainOpacity > 0.8);
  assert.equal(unknown.artifactOpacity, 0);
  assert.ok(unknown.skySunPos.y >= 12 && unknown.skySunPos.y <= 24 && unknown.skySunPos.z < -140);
  assert.ok(unknown.skySunScale < 0.65);
  assert.ok(unknown.keyLightPos.z < -30);
  assert.equal(signal.asteroidsOpacity, 0);
  assert.equal(signal.skySunOpacity, 0);
  assert.equal(signal.planetOpacity, 0);
  assert.ok(signal.artifactOpacity > 0.9);
  assert.equal(horizon.asteroidsOpacity, 0);
  assert.equal(horizon.skySunOpacity, 0);
  assert.equal(horizon.planetOpacity, 0);
  assert.ok(horizon.horizonSunPos.z < -140 && horizon.keyLightPos.z < -30);
});

test('Chapter 01 orbital asteroid belt spans full 360deg circumference with 80-110 instances and 70/20/10 layering', () => {
  const full = generateOrbitalBeltSpecs(false);
  const compact = generateOrbitalBeltSpecs(true);
  assert.ok(full.length >= 80 && full.length <= 110, `Expected 80-110 belt asteroids, got ${full.length}`);
  assert.ok(compact.length < full.length && compact.length >= 40);

  const backCount = full.filter((s) => s.layer === 'back').length;
  const midCount = full.filter((s) => s.layer === 'mid').length;
  const fgCount = full.filter((s) => s.layer === 'fg').length;
  assert.ok(backCount / full.length >= 0.65 && backCount / full.length <= 0.75);
  assert.ok(midCount / full.length >= 0.15 && midCount / full.length <= 0.25);
  assert.ok(fgCount / full.length >= 0.05 && fgCount / full.length <= 0.15);

  // Uses all 10 sculpted asteroid variants from asteroids.glb
  const variantsUsed = new Set(full.map((s) => s.variant));
  assert.ok(variantsUsed.size >= 8, `Expected broad mesh variant coverage, got ${variantsUsed.size}`);

  // Full 360-degree coverage: fragments exist on left (-X), right (+X), behind (-Z), and front (+Z)
  let leftCount = 0;
  let rightCount = 0;
  for (const s of full) {
    const tf = evaluateOrbitalAsteroidTransform(s, 0, 0);
    if (tf.position.x < -3.0) leftCount++;
    if (tf.position.x > 3.0) rightCount++;
    if (s.layer === 'back') assert.ok(tf.position.z < -0.5, `back id ${s.id} z=${tf.position.z}`);
    if (s.layer === 'fg') assert.ok(tf.position.z > 2.0, `fg id ${s.id} z=${tf.position.z}`);
  }
  assert.ok(leftCount >= 16, `Expected >= 16 fragments wrapping left flank, got ${leftCount}`);
  assert.ok(rightCount >= 22, `Expected >= 22 fragments sweeping right flank, got ${rightCount}`);

  // Scroll parallax advances foreground fragments forward along Z more than back fragments
  const fgSpec = full.find((s) => s.layer === 'fg')!;
  const backSpec = full.find((s) => s.layer === 'back')!;
  const fgStart = evaluateOrbitalAsteroidTransform(fgSpec, 0, 0);
  const fgScrolled = evaluateOrbitalAsteroidTransform(fgSpec, 0, 0.14);
  const backStart = evaluateOrbitalAsteroidTransform(backSpec, 0, 0);
  const backScrolled = evaluateOrbitalAsteroidTransform(backSpec, 0, 0.14);
  assert.ok(fgScrolled.position.z - fgStart.position.z > 0.2);
  assert.ok(backScrolled.position.z < backStart.position.z);

  // Belt fades out before Chapter 02 Descent settles
  assert.equal(evaluateCameraRig(0.0, null, 1.6).orbitalBeltOpacity, 1);
  assert.equal(evaluateCameraRig(0.22, null, 1.6).orbitalBeltOpacity, 0);
});

test('Chapter 01 lighting preserves upper-right crescent directional starlight and deep terminator contrast', () => {
  const originRig = evaluateCameraRig(0.0, null, 1.6);
  assert.ok(originRig.keyLightPos.x > 10);
  assert.ok(originRig.keyLightPos.y > 6);
  assert.ok(originRig.keyLightPos.z > -3 && originRig.keyLightPos.z < 1);
  assert.ok(originRig.keyLightIntensity >= 4.0);
  assert.ok(originRig.ambientIntensity > 0.025 && originRig.ambientIntensity < 0.08);
});

test('Deep-space skybox spans Chapters 01-03 with atmospheric softening in Descent and exits by Chapter 04', () => {
  const origin = evaluateCameraRig(0.0, null, 1.6);
  const descent = evaluateCameraRig(0.22, null, 1.6);
  const unknown = evaluateCameraRig(0.42, null, 1.6);
  const signal = evaluateCameraRig(0.60, null, 1.6);
  const horizon = evaluateCameraRig(1.0, null, 1.6);

  assert.equal(origin.skyboxOpacity, 1);
  assert.ok(descent.skyboxOpacity > 0.65);
  assert.ok(unknown.skyboxOpacity > 0.85);
  assert.equal(signal.skyboxOpacity, 0);
  assert.equal(horizon.skyboxOpacity, 0);
});

test('Chapter 01 -> 02 orbital transition stays continuous, clears planet surface, reveals horizon sun & ship, and is reverse-deterministic', () => {
  const aspectDesktop = 1440 / 900;
  const aspectMobile = 390 / 844;

  // Verify C0/C1 continuity, zero sudden teleports, and safe planet surface clearance on desktop & mobile
  for (const aspect of [aspectDesktop, aspectMobile]) {
    let prev = evaluateCameraRig(0, null, aspect);
    for (let i = 1; i <= 54; i++) {
      const p = i * 0.005; // 0.005 .. 0.27
      const cur = evaluateCameraRig(p, null, aspect);

      // No discontinuous camera jump between steps
      const stepDist = Math.hypot(
        cur.cameraPos.x - prev.cameraPos.x,
        cur.cameraPos.y - prev.cameraPos.y,
        cur.cameraPos.z - prev.cameraPos.z
      );
      assert.ok(stepDist < 1.25, `Unexpected camera jump at p=${p}, aspect=${aspect}: ${stepDist}`);

      // Camera never penetrates planet crust (radius = 3.2 * planetScale)
      const camPlanetDist = Math.hypot(
        cur.cameraPos.x - cur.planetPos.x,
        cur.cameraPos.y - cur.planetPos.y,
        cur.cameraPos.z - cur.planetPos.z
      );
      const planetRadius = 3.2 * cur.planetScale;
      assert.ok(
        camPlanetDist > planetRadius + 1.1,
        `Camera clipped near planet at p=${p}, aspect=${aspect}: dist=${camPlanetDist}, radius=${planetRadius}`
      );

      prev = cur;
    }
  }

  // Storyboard stages: 0% Origin -> ~50% Approach -> ~75% Horizon + Sun -> 100% Ch02 Ship + Horizon Sun
  const s0 = evaluateCameraRig(0.0, null, aspectDesktop);
  const s40 = evaluateCameraRig(0.09, null, aspectDesktop);
  const s60 = evaluateCameraRig(0.14, null, aspectDesktop);
  const s100 = evaluateCameraRig(0.22, null, aspectDesktop);

  assert.equal(s0.horizonGlow, 0);
  assert.equal(s0.skySunOpacity, 0);
  assert.ok(s40.cameraPos.z < s0.cameraPos.z);
  assert.ok(s60.horizonGlow > 0.35);
  assert.ok(s60.skySunOpacity > 0.4);
  assert.ok(s100.horizonGlow > 0.9);
  assert.ok(s100.skySunOpacity > 0.9);
  assert.ok(s100.skySunScale < 0.35); // Distant, never oversized in Ch 02
  assert.ok(s100.spacecraftOpacity > 0.9);
  // Preserves Ch 01 directional planet lighting throughout Ch 02 horizon shot
  assert.ok(s100.keyLightIntensity >= 4.0);
  assert.ok(s100.ambientIntensity < 0.14);

  // Deterministic reverse scrolling produces exact identical state
  const forwardCheck = evaluateCameraRig(0.165, null, aspectDesktop);
  evaluateCameraRig(0.27, null, aspectDesktop);
  const reverseCheck = evaluateCameraRig(0.165, null, aspectDesktop);
  assert.deepEqual(forwardCheck, reverseCheck);
});

