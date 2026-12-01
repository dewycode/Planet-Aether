import type { AssetSlotId } from '../config/assets';
import type { AssetLoadStatus, AssetProgressSnapshot } from '../scene/assetLoader';

export const BOOT_ASSET_SLOTS = ['planet', 'asteroids', 'spacecraft'] as const;
export type BootAssetSlot = (typeof BOOT_ASSET_SLOTS)[number];

const BOOT_SLOT_WEIGHTS: Record<BootAssetSlot, number> = {
  planet: 0.45,
  asteroids: 0.30,
  spacecraft: 0.25,
};

export interface BootSlotState {
  status: AssetLoadStatus;
  progress: number;
}

export interface BootLoadingState {
  slots: Record<BootAssetSlot, BootSlotState>;
  webGlReady: boolean;
  progress: number;
  hasDeterminateProgress: boolean;
  allCriticalSettled: boolean;
  statusLabel: string;
}

export function isBootAssetSlot(slotId: AssetSlotId): slotId is BootAssetSlot {
  return (
    slotId === 'planet' || slotId === 'asteroids' || slotId === 'spacecraft'
  );
}

export function isSlotSettled(status: AssetLoadStatus): boolean {
  return (
    status === 'loaded' ||
    status === 'missing' ||
    status === 'error' ||
    status === 'disabled'
  );
}

export function createInitialBootLoadingState(): BootLoadingState {
  return {
    slots: {
      planet: { status: 'idle', progress: 0 },
      asteroids: { status: 'idle', progress: 0 },
      spacecraft: { status: 'idle', progress: 0 },
    },
    webGlReady: false,
    progress: 0,
    hasDeterminateProgress: false,
    allCriticalSettled: false,
    statusLabel: 'INITIALIZING DEEP FIELD',
  };
}

export function computeBootStatusLabel(
  progress: number,
  allCriticalSettled: boolean,
  webGlReady: boolean
): string {
  if (webGlReady && allCriticalSettled) {
    return 'PREPARING EXPEDITION';
  }
  if (allCriticalSettled || progress >= 0.70) {
    return 'SYNCHRONIZING ENVIRONMENT';
  }
  if (progress >= 0.32) {
    return 'LOADING CELESTIAL MAP';
  }
  return 'INITIALIZING DEEP FIELD';
}

export function reduceBootLoadingState(
  prev: BootLoadingState,
  update: { snapshot?: AssetProgressSnapshot; webGlReady?: boolean }
): BootLoadingState {
  const nextSlots: Record<BootAssetSlot, BootSlotState> = {
    planet: { ...prev.slots.planet },
    asteroids: { ...prev.slots.asteroids },
    spacecraft: { ...prev.slots.spacecraft },
  };

  if (update.snapshot && isBootAssetSlot(update.snapshot.slotId)) {
    const settled = isSlotSettled(update.snapshot.status);
    const clampedRatio = settled
      ? 1
      : Math.max(0, Math.min(1, update.snapshot.progress));
    nextSlots[update.snapshot.slotId] = {
      status: update.snapshot.status,
      progress: Math.max(nextSlots[update.snapshot.slotId].progress, clampedRatio),
    };
  }

  const nextWebGlReady = update.webGlReady ?? prev.webGlReady;

  let weightedAssetProgress = 0;
  let allCriticalSettled = true;
  let hasRealBytesOrResolution = false;

  for (const slotId of BOOT_ASSET_SLOTS) {
    const st = nextSlots[slotId];
    const settled = isSlotSettled(st.status);
    if (!settled) {
      allCriticalSettled = false;
    }
    if (settled || st.progress > 0.01) {
      hasRealBytesOrResolution = true;
    }
    weightedAssetProgress += st.progress * BOOT_SLOT_WEIGHTS[slotId];
  }

  // Reserve the final 5% exclusively for first WebGL frame compilation & reveal
  const rawCombined = nextWebGlReady
    ? 1
    : Math.min(0.95, weightedAssetProgress * 0.95);
  const progress = Math.max(prev.progress, rawCombined);

  return {
    slots: nextSlots,
    webGlReady: nextWebGlReady,
    progress,
    hasDeterminateProgress:
      prev.hasDeterminateProgress || hasRealBytesOrResolution || nextWebGlReady,
    allCriticalSettled,
    statusLabel: computeBootStatusLabel(progress, allCriticalSettled, nextWebGlReady),
  };
}
