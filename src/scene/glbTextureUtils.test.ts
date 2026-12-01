import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createAsyncConcurrencyLimiter,
  detectImageMimeType,
  hasValidImageData,
  sanitizeCorruptGlbImagesInMemory,
} from './glbTextureUtils';

test('detectImageMimeType identifies PNG, JPEG, WebP and falls back cleanly', () => {
  assert.equal(detectImageMimeType(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), 'image/png');
  assert.equal(detectImageMimeType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'image/png'), 'image/jpeg');
  assert.equal(
    detectImageMimeType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])),
    'image/webp'
  );
  assert.equal(detectImageMimeType(new Uint8Array([1, 2, 3, 4]), 'image/avif'), 'image/avif');
});

test('hasValidImageData catches truncated PNG, JPEG, and WebP buffers', () => {
  const validPng = new Uint8Array([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82,
    73, 69, 78, 68, 174, 66, 96, 130,
  ]);
  const truncatedPng = validPng.slice(0, 16);
  assert.equal(hasValidImageData(validPng, 0, validPng.length), true);
  assert.equal(hasValidImageData(truncatedPng, 0, truncatedPng.length), false);

  const validJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0, 0, 0xff, 0xd9]);
  const truncatedJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0, 0, 0, 0]);
  assert.equal(hasValidImageData(validJpg, 0, validJpg.length), true);
  assert.equal(hasValidImageData(truncatedJpg, 0, truncatedJpg.length), false);

  const validWebp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 14, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x58, 0, 0, 0, 0, 0, 0,
  ]);
  const truncatedWebp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 99, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x58, 0, 0, 0, 0,
  ]);
  assert.equal(hasValidImageData(validWebp, 0, validWebp.length), true);
  assert.equal(hasValidImageData(truncatedWebp, 0, truncatedWebp.length), false);
});

test('all embedded images across public/assets/models/*.glb pass validation untouched', () => {
  const dir = path.join(process.cwd(), 'public', 'assets', 'models');
  const glbs = fs.readdirSync(dir).filter((f) => f.endsWith('.glb'));
  assert.ok(glbs.length >= 6);
  for (const file of glbs) {
    const fileBuf = fs.readFileSync(path.join(dir, file));
    const ab = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);
    const out = sanitizeCorruptGlbImagesInMemory(ab);
    assert.equal(out, ab, `${file} should have zero corrupt images`);
  }
});

test('createAsyncConcurrencyLimiter enforces max concurrent execution and resolves in order', async () => {
  const limiter = createAsyncConcurrencyLimiter(2);
  let active = 0;
  let peak = 0;
  const results = await Promise.all(
    [1, 2, 3, 4, 5].map((id) =>
      limiter.run(async () => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 10));
        active--;
        return id * 10;
      })
    )
  );
  assert.equal(peak, 2);
  assert.deepEqual(results, [10, 20, 30, 40, 50]);
});
