import assert from 'node:assert/strict';
import {
  computeCameraPose,
  findNearestPointToCursor,
  pickHoverFromIntersections,
  findScreenSnapPoint,
  findSnapPoint,
  shouldSnapToNearest,
  screenSnapThresholdPx
} from '../src/lib/interaction.js';

function run(name, fn) {
  try {
    fn();
    // eslint-disable-next-line no-console
    console.log(`PASS ${name}`);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`FAIL ${name}`);
    throw error;
  }
}

run('findSnapPoint snaps to closest nearby sphere', () => {
  const points = [
    { entity: 'A', x: 1, y: 1, zMapped: 1, size: 0.1 },
    { entity: 'B', x: 2.5, y: 2.5, zMapped: 2.5, size: 0.1 }
  ];

  const snapped = findSnapPoint({ x: 1.08, y: 1.06, z: 1.03 }, points, { baseRadius: 0.35 });
  assert.equal(snapped?.entity, 'A');
});

run('findSnapPoint returns null when cursor is too far', () => {
  const points = [
    { entity: 'A', x: 1, y: 1, zMapped: 1, size: 0.1 }
  ];

  const snapped = findSnapPoint({ x: 3, y: 3, z: 3 }, points, { baseRadius: 0.3 });
  assert.equal(snapped, null);
});

run('computeCameraPose centers target over point cloud', () => {
  const points = [
    { x: -2, y: -1, zMapped: 1 },
    { x: 4, y: 3, zMapped: 5 }
  ];

  const pose = computeCameraPose(points);
  assert.deepEqual(pose.target, [1, 1, 3]);
  assert.ok(pose.position[0] > pose.target[0]);
  assert.ok(pose.position[2] > pose.target[2]);
  assert.ok(pose.minDistance < pose.maxDistance);
});

run('findScreenSnapPoint highlights orb only when cursor is visually near it', () => {
  const projectedPoints = [
    { point: { entity: 'United States' }, x: 420, y: 300, size: 0.16 },
    { point: { entity: 'Japan' }, x: 210, y: 140, size: 0.08 }
  ];

  const near = findScreenSnapPoint({ x: 428, y: 305 }, projectedPoints);
  assert.equal(near?.entity, 'United States');

  const far = findScreenSnapPoint({ x: 520, y: 420 }, projectedPoints);
  assert.equal(far, null);
});

run('screenSnapThresholdPx stays bounded and scales with orb size', () => {
  const small = screenSnapThresholdPx(0.04);
  const large = screenSnapThresholdPx(0.18);
  assert.ok(small >= 7);
  assert.ok(large <= 16);
  assert.ok(large > small);
});

run('pickHoverFromIntersections prefers orb hit over surface hit', () => {
  const pointData = { entity: 'Germany' };
  const pick = pickHoverFromIntersections([
    { object: { userData: { hitType: 'surface' } }, point: { x: 1, y: 2, z: 3 } },
    { object: { userData: { hitType: 'point', pointData } }, point: { x: 4, y: 5, z: 6 } }
  ]);
  assert.equal(pick?.type, 'point');
  assert.equal(pick?.point?.entity, 'Germany');
});

run('pickHoverFromIntersections returns surface point when no orb is hit', () => {
  const pick = pickHoverFromIntersections([
    { object: { userData: { hitType: 'surface' } }, point: { x: 7, y: 8, z: 9 } }
  ]);
  assert.equal(pick?.type, 'surface');
  assert.deepEqual(pick?.point, { x: 7, y: 8, z: 9 });
});

run('findNearestPointToCursor picks closest sphere to projected surface point', () => {
  const points = [
    { entity: 'A', x: 1.2, y: 1.2, zMapped: 0.9, size: 0.1 },
    { entity: 'B', x: 3, y: 2.9, zMapped: 2.8, size: 0.1 }
  ];
  const nearest = findNearestPointToCursor({ x: 1.1, y: 1.1, z: 1.0 }, points);
  assert.equal(nearest?.point?.entity, 'A');
  assert.ok(nearest?.distance < 0.25);
});

run('shouldSnapToNearest rejects distant nearest sphere', () => {
  const nearPoint = { size: 0.08 };
  const farPoint = { size: 0.08 };
  assert.equal(shouldSnapToNearest(0.07, nearPoint), true);
  assert.equal(shouldSnapToNearest(0.4, farPoint), false);
});

// eslint-disable-next-line no-console
console.log('Interaction functional checks passed.');
