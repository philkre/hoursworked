import * as THREE from 'three';
import { SCENE_BOUNDS } from '../constants.js';
import { lerp01, solveLinearSystem } from './math.js';

export const ORB_RADIUS_MIN = 0.04;
export const ORB_RADIUS_MAX = 0.18;

export function fitSurface(rows) {
  const dim = 4;
  const ata = Array.from({ length: dim }, () => Array(dim).fill(0));
  const atb = Array(dim).fill(0);

  rows.forEach((r) => {
    const basis = [1, r.hours, r.productivity, r.hours * r.productivity];
    for (let i = 0; i < dim; i += 1) {
      atb[i] += basis[i] * r.z;
      for (let j = 0; j < dim; j += 1) ata[i][j] += basis[i] * basis[j];
    }
  });

  return solveLinearSystem(ata, atb) || [0, 0, 0, 1];
}

function mapToBounds(value, min, max, outMin, outMax) {
  return lerp01(value, min, max) * (outMax - outMin) + outMin;
}

export function buildMeta(rows) {
  const hours = rows.map((r) => r.hours);
  const prod = rows.map((r) => r.productivity);
  const zVals = rows.map((r) => r.z);
  const pops = rows.map((r) => r.population).filter((p) => Number.isFinite(p));

  return {
    hoursMin: Math.min(...hours),
    hoursMax: Math.max(...hours),
    prodMin: Math.min(...prod),
    prodMax: Math.max(...prod),
    zMin: Math.min(...zVals),
    zMax: Math.max(...zVals),
    pMin: pops.length ? Math.min(...pops) : 0,
    pMax: pops.length ? Math.max(...pops) : 1,
    prodDataMin: Math.min(...prod),
    prodDataMax: Math.max(...prod)
  };
}

export function mapPoints(rows, meta) {
  return rows.map((r) => ({
    ...r,
    x: mapToBounds(r.hours, meta.hoursMin, meta.hoursMax, SCENE_BOUNDS.xMin, SCENE_BOUNDS.xMax),
    y: mapToBounds(r.productivity, meta.prodMin, meta.prodMax, SCENE_BOUNDS.yMin, SCENE_BOUNDS.yMax),
    zMapped: mapToBounds(r.z, meta.zMin, meta.zMax, SCENE_BOUNDS.zMin, SCENE_BOUNDS.zMax),
    size: populationToOrbSize(r.population, meta)
  }));
}

export function populationToOrbSize(population, meta) {
  const base = Number.isFinite(population) ? population : meta.pMin;
  const range = (meta.pMax - meta.pMin) || 1;
  const t = (base - meta.pMin) / range;
  const clamped = Math.min(1, Math.max(0, t));
  return ORB_RADIUS_MIN + (clamped * (ORB_RADIUS_MAX - ORB_RADIUS_MIN));
}

export function buildSurfaceGeometry(meta, coeffs) {
  const [a, b, c, d] = coeffs;
  const steps = 42;
  const vertices = [];
  const colors = [];
  const indices = [];

  const lightBlue = new THREE.Color('#d6ebff');
  const lightRed = new THREE.Color('#ffd9e2');

  for (let yi = 0; yi <= steps; yi += 1) {
    for (let xi = 0; xi <= steps; xi += 1) {
      const u = xi / steps;
      const v = yi / steps;
      const xRaw = meta.hoursMin + u * (meta.hoursMax - meta.hoursMin);
      const yRaw = meta.prodMin + v * (meta.prodMax - meta.prodMin);
      const zRaw = a + (b * xRaw) + (c * yRaw) + (d * xRaw * yRaw);

      const x = mapToBounds(xRaw, meta.hoursMin, meta.hoursMax, SCENE_BOUNDS.xMin, SCENE_BOUNDS.xMax);
      const y = mapToBounds(yRaw, meta.prodMin, meta.prodMax, SCENE_BOUNDS.yMin, SCENE_BOUNDS.yMax);
      const z = mapToBounds(zRaw, meta.zMin, meta.zMax, SCENE_BOUNDS.zMin, SCENE_BOUNDS.zMax);

      vertices.push(x, y, z);

      const t = lerp01(zRaw, meta.zMin, meta.zMax);
      const cMix = lightBlue.clone().lerp(lightRed, t);
      colors.push(cMix.r, cMix.g, cMix.b);
    }
  }

  for (let yi = 0; yi < steps; yi += 1) {
    for (let xi = 0; xi < steps; xi += 1) {
      const i = yi * (steps + 1) + xi;
      indices.push(i, i + 1, i + steps + 1, i + 1, i + steps + 2, i + steps + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  return geometry;
}

export function colorForDot(value, min, max) {
  const t = lerp01(value, min, max);
  return new THREE.Color().setHSL(0.66 - (0.63 * t), 0.75, 0.32);
}
