export function detectImageMimeType(
  bytes: Uint8Array,
  declaredMime?: string
): string {
  if (bytes.length >= 4) {
    // PNG: 89 50 4E 47
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return 'image/png';
    }
    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'image/jpeg';
    }
    // WebP: RIFF....WEBP
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
  }
  return declaredMime && declaredMime.trim().length > 0
    ? declaredMime
    : 'image/png';
}

export function hasValidImageData(
  bytes: Uint8Array,
  offset: number,
  length: number
): boolean {
  if (length < 12 || offset < 0 || offset + length > bytes.length) {
    return false;
  }

  const b0 = bytes[offset];
  const b1 = bytes[offset + 1];
  const b2 = bytes[offset + 2];
  const b3 = bytes[offset + 3];

  const isPng = b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47;
  if (isPng) {
    const scanStart = Math.max(offset + 8, offset + length - 64);
    const end = offset + length - 8;
    for (let i = scanStart; i <= end; i++) {
      if (
        bytes[i] === 0x49 &&
        bytes[i + 1] === 0x45 &&
        bytes[i + 2] === 0x4e &&
        bytes[i + 3] === 0x44 &&
        bytes[i + 4] === 0xae &&
        bytes[i + 5] === 0x42 &&
        bytes[i + 6] === 0x60 &&
        bytes[i + 7] === 0x82
      ) {
        return true;
      }
    }
    return false;
  }

  const isJpg = b0 === 0xff && b1 === 0xd8 && b2 === 0xff;
  if (isJpg) {
    const scanStart = Math.max(offset + 4, offset + length - 64);
    const end = offset + length - 2;
    for (let i = scanStart; i <= end; i++) {
      if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) {
        return true;
      }
    }
    return false;
  }

  const isWebp =
    length >= 20 &&
    b0 === 0x52 &&
    b1 === 0x49 &&
    b2 === 0x46 &&
    b3 === 0x46 &&
    bytes[offset + 8] === 0x57 &&
    bytes[offset + 9] === 0x45 &&
    bytes[offset + 10] === 0x42 &&
    bytes[offset + 11] === 0x50;
  if (isWebp) {
    const riffSize =
      (bytes[offset + 4] |
        (bytes[offset + 5] << 8) |
        (bytes[offset + 6] << 16) |
        (bytes[offset + 7] << 24)) >>>
      0;
    return riffSize >= 12 && riffSize + 8 <= length;
  }

  return false;
}

const BLACK_PNG_1X1 = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0,
  0, 0, 1, 8, 2, 0, 0, 0, 144, 119, 83, 222, 0, 0, 0, 12, 73, 68, 65, 84, 120,
  156, 99, 96, 96, 96, 0, 0, 0, 4, 0, 1, 246, 23, 56, 85, 0, 0, 0, 0, 73, 69,
  78, 68, 174, 66, 96, 130,
]);

const NEUTRAL_MR_AO_PNG_1X1 = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0,
  0, 0, 1, 8, 2, 0, 0, 0, 144, 119, 83, 222, 0, 0, 0, 12, 73, 68, 65, 84, 120,
  156, 99, 248, 63, 243, 63, 0, 5, 50, 2, 152, 140, 141, 192, 178, 0, 0, 0, 0,
  73, 69, 78, 68, 174, 66, 96, 130,
]);

/**
 * Replaces any corrupted or truncated embedded image bufferView in memory with a valid 1x1 PNG
 * so Three.js GLTFLoader never fails decoding or renders broken textures.
 */
export function sanitizeCorruptGlbImagesInMemory(buffer: ArrayBuffer): ArrayBuffer {
  if (buffer.byteLength < 28) return buffer;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) return buffer;

  const jsonChunkLen = view.getUint32(12, true);
  const jsonChunkType = view.getUint32(16, true);
  if (jsonChunkType !== 0x4e4f534a || 20 + jsonChunkLen + 8 > buffer.byteLength) {
    return buffer;
  }

  const binHeaderOffset = 20 + jsonChunkLen;
  const binChunkLen = view.getUint32(binHeaderOffset, true);
  const binChunkType = view.getUint32(binHeaderOffset + 4, true);
  if (binChunkType !== 0x004e4942) return buffer;

  const binOffset = binHeaderOffset + 8;
  const binBytes = new Uint8Array(
    buffer,
    binOffset,
    Math.min(binChunkLen, buffer.byteLength - binOffset)
  );

  let gltfJson: {
    images?: Array<{ bufferView?: number; mimeType?: string }>;
    textures?: Array<{ source?: number }>;
    materials?: Array<{
      occlusionTexture?: { index?: number };
      pbrMetallicRoughness?: { metallicRoughnessTexture?: { index?: number } };
    }>;
    bufferViews?: Array<{ byteOffset?: number; byteLength?: number }>;
  };
  try {
    const jsonText = new TextDecoder('utf-8').decode(
      new Uint8Array(buffer, 20, jsonChunkLen)
    );
    gltfJson = JSON.parse(jsonText);
  } catch {
    return buffer;
  }

  if (!Array.isArray(gltfJson.images) || !Array.isArray(gltfJson.bufferViews)) {
    return buffer;
  }

  const mrAoImageIndices = new Set<number>();
  const textures = gltfJson.textures ?? [];
  for (const mat of gltfJson.materials ?? []) {
    const mrTexIdx = mat.pbrMetallicRoughness?.metallicRoughnessTexture?.index;
    const occTexIdx = mat.occlusionTexture?.index;
    if (typeof mrTexIdx === 'number' && typeof textures[mrTexIdx]?.source === 'number') {
      mrAoImageIndices.add(textures[mrTexIdx].source);
    }
    if (typeof occTexIdx === 'number' && typeof textures[occTexIdx]?.source === 'number') {
      mrAoImageIndices.add(textures[occTexIdx].source);
    }
  }

  const replacements: Array<{ bvIdx: number; payload: Uint8Array }> = [];
  for (let imgIdx = 0; imgIdx < gltfJson.images.length; imgIdx++) {
    const img = gltfJson.images[imgIdx];
    if (typeof img.bufferView !== 'number') continue;
    const bv = gltfJson.bufferViews[img.bufferView];
    if (!bv || typeof bv.byteLength !== 'number') continue;
    const off = bv.byteOffset ?? 0;
    const payload = mrAoImageIndices.has(imgIdx)
      ? NEUTRAL_MR_AO_PNG_1X1
      : BLACK_PNG_1X1;
    if (
      !hasValidImageData(binBytes, off, bv.byteLength) &&
      bv.byteLength >= payload.length
    ) {
      replacements.push({ bvIdx: img.bufferView, payload });
      bv.byteLength = payload.length;
      img.mimeType = 'image/png';
    }
  }

  if (replacements.length === 0) return buffer;

  const encodedJson = new TextEncoder().encode(JSON.stringify(gltfJson));
  const paddedJsonLen = (encodedJson.length + 3) & ~3;
  const totalLength = 12 + 8 + paddedJsonLen + 8 + binBytes.length;

  const out = new ArrayBuffer(totalLength);
  const outView = new DataView(out);
  const outBytes = new Uint8Array(out);

  outView.setUint32(0, 0x46546c67, true);
  outView.setUint32(4, view.getUint32(4, true), true);
  outView.setUint32(8, totalLength, true);

  outView.setUint32(12, paddedJsonLen, true);
  outView.setUint32(16, 0x4e4f534a, true);
  outBytes.set(encodedJson, 20);
  for (let i = encodedJson.length; i < paddedJsonLen; i++) {
    outBytes[20 + i] = 0x20;
  }

  const outBinHeader = 20 + paddedJsonLen;
  outView.setUint32(outBinHeader, binBytes.length, true);
  outView.setUint32(outBinHeader + 4, 0x004e4942, true);
  outBytes.set(binBytes, outBinHeader + 8);

  for (const rep of replacements) {
    const bv = gltfJson.bufferViews[rep.bvIdx];
    const off = bv?.byteOffset ?? 0;
    outBytes.set(rep.payload, outBinHeader + 8 + off);
  }

  return out;
}

export interface AsyncConcurrencyLimiter {
  run: <T>(task: () => Promise<T>) => Promise<T>;
}

export function createAsyncConcurrencyLimiter(
  maxConcurrent: number
): AsyncConcurrencyLimiter {
  const limit = Math.max(1, Math.floor(maxConcurrent));
  let active = 0;
  const queue: Array<() => void> = [];

  const next = () => {
    if (active >= limit) return;
    const start = queue.shift();
    if (!start) return;
    start();
  };

  const run = <T>(task: () => Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const execute = () => {
        active++;
        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            active--;
            next();
          });
      };

      if (active < limit) {
        execute();
      } else {
        queue.push(execute);
      }
    });

  return { run };
}
