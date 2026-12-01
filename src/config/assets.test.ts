import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_SLOT_LIST,
  degToRadTuple,
  EXTERNAL_ASSETS,
  getAssetUrl,
  isGlbMagicHeader,
  MODEL_BASE_PATH,
} from './assets';

test('external asset config maps all 9 required GLB slots under /assets/models', () => {
  assert.equal(MODEL_BASE_PATH, '/assets/models');
  assert.equal(EXTERNAL_ASSETS.planet.filename, 'planet.glb');
  assert.equal(EXTERNAL_ASSETS.spacecraft.filename, 'spacecraft.glb');
  assert.equal(EXTERNAL_ASSETS.asteroids.filename, 'asteroids.glb');
  assert.equal(EXTERNAL_ASSETS.sun.filename, 'sun.glb');
  assert.equal(EXTERNAL_ASSETS.terrainTexture.filename, 'terraintexture.glb');
  assert.equal(EXTERNAL_ASSETS.landscape.filename, 'landscape.glb');
  assert.equal(EXTERNAL_ASSETS.artifact.filename, 'alienartifact.glb');
  assert.equal(EXTERNAL_ASSETS.floatingRocks.filename, 'floating_rocks.glb');
  assert.equal(EXTERNAL_ASSETS.horizon.filename, 'horizon.glb');

  assert.equal(getAssetUrl(EXTERNAL_ASSETS.planet), '/assets/models/planet.glb');
  assert.equal(getAssetUrl(EXTERNAL_ASSETS.spacecraft), '/assets/models/spacecraft.glb');
  assert.equal(getAssetUrl(EXTERNAL_ASSETS.asteroids), '/assets/models/asteroids.glb');
  assert.equal(getAssetUrl(EXTERNAL_ASSETS.sun), '/assets/models/sun.glb');
  assert.equal(
    getAssetUrl(EXTERNAL_ASSETS.terrainTexture),
    '/assets/models/terraintexture.glb'
  );
  assert.equal(
    getAssetUrl(EXTERNAL_ASSETS.artifact),
    '/assets/models/alienartifact.glb'
  );
  assert.equal(
    getAssetUrl(EXTERNAL_ASSETS.floatingRocks),
    '/assets/models/floating_rocks.glb'
  );

  for (const cfg of ASSET_SLOT_LIST) {
    assert.equal(cfg.useFallbackWhenMissing, true);
    assert.ok(cfg.loadThresholdProgress >= 0 && cfg.loadThresholdProgress <= 1);
  }
});

test('degToRadTuple converts Euler angles cleanly', () => {
  const [rx, ry, rz] = degToRadTuple([90, 180, -45]);
  assert.ok(Math.abs(rx - Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(ry - Math.PI) < 1e-6);
  assert.ok(Math.abs(rz + Math.PI / 4) < 1e-6);
});

test('isGlbMagicHeader distinguishes valid GLB headers from HTML fallbacks or empty files', () => {
  const valid = new ArrayBuffer(12);
  new DataView(valid).setUint32(0, 0x46546c67, true); // "glTF"
  assert.equal(isGlbMagicHeader(valid), true);

  const htmlBytes = new TextEncoder().encode('<!doctype html><html>').buffer;
  assert.equal(isGlbMagicHeader(htmlBytes), false);

  const tiny = new ArrayBuffer(4);
  assert.equal(isGlbMagicHeader(tiny), false);
});
