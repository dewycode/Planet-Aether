import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialBootLoadingState,
  reduceBootLoadingState,
} from './loadingProgress';

test('boot loading state starts indeterminate at 0 with INITIALIZING DEEP FIELD', () => {
  const state = createInitialBootLoadingState();
  assert.equal(state.progress, 0);
  assert.equal(state.hasDeterminateProgress, false);
  assert.equal(state.allCriticalSettled, false);
  assert.equal(state.statusLabel, 'INITIALIZING DEEP FIELD');
});

test('real asset progress updates weighted progress monotonically and advances status labels', () => {
  let state = createInitialBootLoadingState();

  state = reduceBootLoadingState(state, {
    snapshot: { slotId: 'planet', status: 'loading', progress: 0.8 },
  });
  assert.equal(state.hasDeterminateProgress, true);
  assert.ok(state.progress > 0.32 && state.progress < 0.45);
  assert.equal(state.statusLabel, 'LOADING CELESTIAL MAP');

  state = reduceBootLoadingState(state, {
    snapshot: { slotId: 'planet', status: 'loaded', progress: 1 },
  });
  state = reduceBootLoadingState(state, {
    snapshot: { slotId: 'asteroids', status: 'loaded', progress: 1 },
  });
  assert.ok(state.progress >= 0.70 && state.progress < 0.95);
  assert.equal(state.statusLabel, 'SYNCHRONIZING ENVIRONMENT');

  state = reduceBootLoadingState(state, {
    snapshot: { slotId: 'spacecraft', status: 'loaded', progress: 1 },
  });
  assert.equal(state.allCriticalSettled, true);
  assert.equal(state.progress, 0.95);

  state = reduceBootLoadingState(state, { webGlReady: true });
  assert.equal(state.progress, 1);
  assert.equal(state.statusLabel, 'PREPARING EXPEDITION');
});

test('missing or failed boot asset slots resolve gracefully without blocking readiness', () => {
  let state = createInitialBootLoadingState();

  state = reduceBootLoadingState(state, {
    snapshot: { slotId: 'planet', status: 'missing', progress: 1 },
  });
  state = reduceBootLoadingState(state, {
    snapshot: { slotId: 'asteroids', status: 'error', progress: 1 },
  });
  state = reduceBootLoadingState(state, {
    snapshot: { slotId: 'spacecraft', status: 'disabled', progress: 1 },
  });
  state = reduceBootLoadingState(state, { webGlReady: true });

  assert.equal(state.allCriticalSettled, true);
  assert.equal(state.progress, 1);
  assert.equal(state.statusLabel, 'PREPARING EXPEDITION');
});
