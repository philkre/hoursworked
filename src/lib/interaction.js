function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist3(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z || 0) - (b.zMapped || b.z || 0);
  return Math.sqrt((dx * dx) + (dy * dy) + (dz * dz));
}

export function findSnapPoint(cursorPoint, points, options = {}) {
  if (!cursorPoint || !Array.isArray(points) || points.length === 0) return null;
  const baseRadius = options.baseRadius ?? 0.5;

  let best = null;
  let bestDistance = Infinity;
  for (const point of points) {
    const d = dist3(cursorPoint, point);
    if (d < bestDistance) {
      best = point;
      bestDistance = d;
    }
  }

  if (!best) return null;
  const pointRadius = Number.isFinite(best.size) ? best.size : 0;
  const snapRadius = Math.max(baseRadius, pointRadius * 2.8);
  return bestDistance <= snapRadius ? best : null;
}

export function screenSnapThresholdPx(pointSize, options = {}) {
  const basePx = options.basePx ?? 8;
  const sizeFactor = options.sizeFactor ?? 22;
  const minPx = options.minPx ?? 7;
  const maxPx = options.maxPx ?? 16;
  return clamp(basePx + ((pointSize || 0) * sizeFactor), minPx, maxPx);
}

export function findScreenSnapPoint(cursor, projectedPoints, options = {}) {
  if (!cursor || !Array.isArray(projectedPoints) || projectedPoints.length === 0) return null;
  let best = null;
  let bestDistSq = Infinity;

  for (const candidate of projectedPoints) {
    if (!Number.isFinite(candidate.x) || !Number.isFinite(candidate.y)) continue;
    const dx = candidate.x - cursor.x;
    const dy = candidate.y - cursor.y;
    const d2 = (dx * dx) + (dy * dy);
    const thresholdPx = screenSnapThresholdPx(candidate.size, options);
    if (d2 <= (thresholdPx * thresholdPx) && d2 < bestDistSq) {
      bestDistSq = d2;
      best = candidate.point || null;
    }
  }

  return best;
}

export function pickHoverFromIntersections(intersections) {
  if (!Array.isArray(intersections) || intersections.length === 0) return null;

  const pointHit = intersections.find((hit) => hit.object?.userData?.hitType === 'point');
  if (pointHit?.object?.userData?.pointData) {
    return { type: 'point', point: pointHit.object.userData.pointData };
  }

  const surfaceHit = intersections.find((hit) => hit.object?.userData?.hitType === 'surface');
  if (surfaceHit?.point) {
    return { type: 'surface', point: surfaceHit.point };
  }

  return null;
}

export function findNearestPointToCursor(cursorPoint, points) {
  if (!cursorPoint || !Array.isArray(points) || points.length === 0) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const point of points) {
    const distance = dist3(cursorPoint, point);
    if (distance < bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  if (!best) return null;
  return { point: best, distance: bestDistance };
}

export function shouldSnapToNearest(distance, point, options = {}) {
  if (!Number.isFinite(distance) || !point) return false;
  const minThreshold = options.minThreshold ?? 0.09;
  const maxThreshold = options.maxThreshold ?? 0.22;
  const sizeFactor = options.sizeFactor ?? 1.35;
  const threshold = clamp((point.size || 0) * sizeFactor, minThreshold, maxThreshold);
  return distance <= threshold;
}

export function computeCameraPose(points) {
  if (!points?.length) {
    return {
      target: [0, 0, 2],
      position: [6.2, 4.3, 6.8],
      minDistance: 3.2,
      maxDistance: 20
    };
  }

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const zs = points.map((p) => p.zMapped);

  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const zMin = Math.min(...zs);
  const zMax = Math.max(...zs);

  const target = [
    (xMin + xMax) * 0.5,
    (yMin + yMax) * 0.5,
    (zMin + zMax) * 0.5
  ];

  const spanX = Math.max(0.6, xMax - xMin);
  const spanY = Math.max(0.6, yMax - yMin);
  const spanZ = Math.max(0.6, zMax - zMin);
  const diagonal = Math.sqrt((spanX * spanX) + (spanY * spanY) + (spanZ * spanZ));
  const distance = clamp(diagonal * 0.62, 4.4, 8.6);

  return {
    target,
    position: [
      target[0] + (distance * 0.62),
      target[1] + (distance * 0.38),
      target[2] + (distance * 0.74)
    ],
    minDistance: clamp(distance * 0.55, 2.8, 6.2),
    maxDistance: clamp(distance * 3.4, 9.5, 24)
  };
}
