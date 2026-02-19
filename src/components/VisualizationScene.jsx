import React, { useMemo, useRef, useState } from 'react';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  buildMeta,
  buildSurfaceGeometry,
  colorForDot,
  fitSurface,
  mapPoints
} from '../lib/scene.js';
import { formatPopulation } from '../lib/data.js';
import { SCENE_BOUNDS } from '../constants.js';
import { computeCameraPose, findNearestPointToCursor, shouldSnapToNearest } from '../lib/interaction.js';

const SELECTION_COLORS = ['#ff2f6e', '#23d4ff'];

function SceneLine({ points, color, opacity = 1 }) {
  const pos = useMemo(
    () => new Float32Array(points.flatMap((p) => [p[0], p[1], p[2]])),
    [points]
  );

  return (
    <line>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" array={pos} itemSize={3} count={pos.length / 3} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </line>
  );
}

function niceStep(rawStep) {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / power;
  if (normalized <= 1) return power;
  if (normalized <= 2) return 2 * power;
  if (normalized <= 5) return 5 * power;
  return 10 * power;
}

function buildNiceTicks(min, max, targetCount = 6) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) return [min];
  const step = niceStep((max - min) / Math.max(2, targetCount - 1));
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = start; v <= max + (step * 0.5); v += step) ticks.push(Number(v.toFixed(10)));
  if (!ticks.length || ticks[0] > min) ticks.unshift(min);
  if (ticks[ticks.length - 1] < max) ticks.push(max);
  return ticks;
}

export default function VisualizationScene({ yearRows, highlight }) {
  const [surfaceHover, setSurfaceHover] = useState(null);
  const [directHoveredPoint, setDirectHoveredPoint] = useState(null);
  const controlsRef = useRef(null);
  const plotGroupRef = useRef(null);

  const { meta, surfaceGeometry, points, coeffs } = useMemo(() => {
    const nextMeta = buildMeta(yearRows);
    const nextCoeffs = fitSurface(yearRows);
    const geometry = buildSurfaceGeometry(nextMeta, nextCoeffs);
    const mappedPoints = mapPoints(yearRows, nextMeta);
    return { meta: nextMeta, surfaceGeometry: geometry, points: mappedPoints, coeffs: nextCoeffs };
  }, [yearRows]);

  const highlighted = useMemo(() => {
    const set = new Set(highlight.filter(Boolean));
    return points.filter((p) => set.has(p.entity));
  }, [points, highlight]);

  const highlightedKeySet = useMemo(
    () => new Set(highlighted.map((p) => `${p.entity}-${p.code}`)),
    [highlighted]
  );

  const highlightColorByEntity = useMemo(() => {
    const map = new Map();
    highlight.filter(Boolean).forEach((entity, idx) => {
      map.set(entity, SELECTION_COLORS[idx % SELECTION_COLORS.length]);
    });
    return map;
  }, [highlight]);

  const toWorld = (vec3) => [vec3[0], vec3[2], -vec3[1]];
  const cameraPose = useMemo(() => computeCameraPose(points), [points]);
  const worldTarget = useMemo(() => toWorld(cameraPose.target), [cameraPose]);
  const worldCameraPosition = useMemo(() => toWorld(cameraPose.position), [cameraPose]);

  const hoveredPoint = directHoveredPoint;
  const hoveredKey = hoveredPoint ? `${hoveredPoint.entity}-${hoveredPoint.code}` : null;

  const formatStat = (value, digits = 2) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value);

  const mapRawToScene = (value, inMin, inMax, outMin, outMax) => {
    if (!Number.isFinite(value)) return outMin;
    if (inMax === inMin) return outMin + ((outMax - outMin) * 0.5);
    const t = (value - inMin) / (inMax - inMin);
    return outMin + ((outMax - outMin) * t);
  };

  const mapSceneToRaw = (value, inMin, inMax, outMin, outMax) => {
    if (!Number.isFinite(value)) return outMin;
    if (inMax === inMin) return outMin + ((outMax - outMin) * 0.5);
    const t = (value - inMin) / (inMax - inMin);
    return outMin + ((outMax - outMin) * t);
  };

  const surfaceZRawAt = (xRaw, yRaw) => {
    const [a, b, c, d] = coeffs;
    return a + (b * xRaw) + (c * yRaw) + (d * xRaw * yRaw);
  };

  const axisColor = '#8ea2bd';
  const axisGuides = useMemo(() => {
    if (!points.length) return null;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const zs = points.map((p) => p.zMapped);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const yMin = Math.min(...ys);
    const yMax = Math.max(...ys);
    const zMin = Math.min(...zs);
    const zMax = Math.max(...zs);

    const xAxisY = yMin - 0.35;
    const xAxisZ = zMin - 0.22;
    const yAxisX = xMin - 0.35;
    const yAxisZ = zMin - 0.22;
    const zAxisX = xMin - 0.35;
    const zAxisY = yMin - 0.35;

    return {
      xLine: [[xMin, xAxisY, xAxisZ], [xMax, xAxisY, xAxisZ]],
      yLine: [[yAxisX, yMin, yAxisZ], [yAxisX, yMax, yAxisZ]],
      zLine: [[zAxisX, zAxisY, zMin], [zAxisX, zAxisY, zMax]],
      xLabel: [xMax + 0.15, xAxisY, xAxisZ],
      yLabel: [yAxisX, yMax + 0.15, yAxisZ],
      zLabel: [zAxisX, zAxisY, zMax + 0.18],
      xAxisY,
      xAxisZ,
      yAxisX,
      yAxisZ,
      zAxisX,
      zAxisY
    };
  }, [points]);

  const axisTicks = useMemo(() => {
    if (!axisGuides) return null;
    const tickSize = 0.08;

    const xTicks = buildNiceTicks(meta.hoursMin, meta.hoursMax).map((value) => {
      const x = mapRawToScene(value, meta.hoursMin, meta.hoursMax, SCENE_BOUNDS.xMin, SCENE_BOUNDS.xMax);
      return {
        value,
        line: [[x, axisGuides.xAxisY - tickSize, axisGuides.xAxisZ], [x, axisGuides.xAxisY + tickSize, axisGuides.xAxisZ]],
        labelPos: [x, axisGuides.xAxisY - 0.2, axisGuides.xAxisZ]
      };
    });

    const yTicks = buildNiceTicks(meta.prodMin, meta.prodMax).map((value) => {
      const y = mapRawToScene(value, meta.prodMin, meta.prodMax, SCENE_BOUNDS.yMin, SCENE_BOUNDS.yMax);
      return {
        value,
        line: [[axisGuides.yAxisX - tickSize, y, axisGuides.yAxisZ], [axisGuides.yAxisX + tickSize, y, axisGuides.yAxisZ]],
        labelPos: [axisGuides.yAxisX - 0.19, y, axisGuides.yAxisZ]
      };
    });

    const zTicks = buildNiceTicks(meta.zMin, meta.zMax).map((value) => {
      const z = mapRawToScene(value, meta.zMin, meta.zMax, SCENE_BOUNDS.zMin, SCENE_BOUNDS.zMax);
      return {
        value,
        line: [[axisGuides.zAxisX - tickSize, axisGuides.zAxisY, z], [axisGuides.zAxisX + tickSize, axisGuides.zAxisY, z]],
        labelPos: [axisGuides.zAxisX - 0.2, axisGuides.zAxisY, z]
      };
    });

    return { xTicks, yTicks, zTicks };
  }, [axisGuides, meta]);

  const surfaceTrace = useMemo(() => {
    if (!surfaceHover) return null;

    const xRaw = mapSceneToRaw(surfaceHover.x, SCENE_BOUNDS.xMin, SCENE_BOUNDS.xMax, meta.hoursMin, meta.hoursMax);
    const yRaw = mapSceneToRaw(surfaceHover.y, SCENE_BOUNDS.yMin, SCENE_BOUNDS.yMax, meta.prodMin, meta.prodMax);
    const zRaw = surfaceZRawAt(xRaw, yRaw);
    const zScene = mapRawToScene(zRaw, meta.zMin, meta.zMax, SCENE_BOUNDS.zMin, SCENE_BOUNDS.zMax);

    const xLine = [
      [
        SCENE_BOUNDS.xMin,
        surfaceHover.y,
        mapRawToScene(surfaceZRawAt(meta.hoursMin, yRaw), meta.zMin, meta.zMax, SCENE_BOUNDS.zMin, SCENE_BOUNDS.zMax)
      ],
      [
        SCENE_BOUNDS.xMax,
        surfaceHover.y,
        mapRawToScene(surfaceZRawAt(meta.hoursMax, yRaw), meta.zMin, meta.zMax, SCENE_BOUNDS.zMin, SCENE_BOUNDS.zMax)
      ]
    ];

    const yLine = [
      [
        surfaceHover.x,
        SCENE_BOUNDS.yMin,
        mapRawToScene(surfaceZRawAt(xRaw, meta.prodMin), meta.zMin, meta.zMax, SCENE_BOUNDS.zMin, SCENE_BOUNDS.zMax)
      ],
      [
        surfaceHover.x,
        SCENE_BOUNDS.yMax,
        mapRawToScene(surfaceZRawAt(xRaw, meta.prodMax), meta.zMin, meta.zMax, SCENE_BOUNDS.zMin, SCENE_BOUNDS.zMax)
      ]
    ];

    return {
      marker: [surfaceHover.x, surfaceHover.y, zScene],
      xLine,
      yLine
    };
  }, [surfaceHover, coeffs, meta]);

  const viewPresets = useMemo(() => {
    if (!points.length) return null;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const zs = points.map((p) => p.zMapped);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const yMin = Math.min(...ys);
    const yMax = Math.max(...ys);
    const zMin = Math.min(...zs);
    const zMax = Math.max(...zs);
    const center = [(xMin + xMax) * 0.5, (yMin + yMax) * 0.5, (zMin + zMax) * 0.5];
    const span = Math.max(xMax - xMin, yMax - yMin, zMax - zMin, 0.6);
    const distance = span * 1.9;

    return {
      xy: toWorld([center[0], center[1], center[2] + distance]),
      xz: toWorld([center[0], center[1] + distance, center[2]]),
      yz: toWorld([center[0] + distance, center[1], center[2]]),
      target: toWorld(center)
    };
  }, [points]);

  const moveToView = (viewKey) => {
    const controls = controlsRef.current;
    if (!controls || !viewPresets) return;
    const nextPosition = viewPresets[viewKey];
    if (!nextPosition) return;

    controls.object.position.set(nextPosition[0], nextPosition[1], nextPosition[2]);
    controls.target.set(viewPresets.target[0], viewPresets.target[1], viewPresets.target[2]);
    controls.update();
  };

  const handlePlotPointerMove = (event) => {
    const surfaceHit = event.intersections.find((hit) => hit.object?.userData?.hitType === 'surface');
    if (!surfaceHit?.point) {
      setDirectHoveredPoint(null);
      setSurfaceHover(null);
      return;
    }

    const localPoint = plotGroupRef.current
      ? plotGroupRef.current.worldToLocal(surfaceHit.point.clone())
      : surfaceHit.point;
    setSurfaceHover({ x: localPoint.x, y: localPoint.y, z: localPoint.z });

    const nearest = findNearestPointToCursor(localPoint, points);
    if (nearest && shouldSnapToNearest(nearest.distance, nearest.point)) {
      setDirectHoveredPoint(nearest.point);
      return;
    }
    setDirectHoveredPoint(null);
  };

  const renderCountryInfoCard = (point, className = 'orbTooltip') => (
    <div className={className}>
      <h4>{point.entity}</h4>
      <p>Hours worked: {formatStat(point.hours, 1)}</p>
      <p>Productivity: {formatStat(point.productivity, 2)}</p>
      <p>Z (prod × hours): {formatStat(point.z, 0)}</p>
      <p>Population: {formatPopulation(point.population)}</p>
    </div>
  );

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[7, 5, 12]} intensity={0.6} />

      <group
        ref={plotGroupRef}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={handlePlotPointerMove}
        onPointerOut={() => {
          setDirectHoveredPoint(null);
          setSurfaceHover(null);
        }}
      >
        <mesh geometry={surfaceGeometry} renderOrder={1} userData={{ hitType: 'surface' }}>
          <meshBasicMaterial vertexColors transparent opacity={0.72} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>

        {points.map((p) => {
          const isHovered = hoveredKey === `${p.entity}-${p.code}`;
          const hoverColor = highlightColorByEntity.get(p.entity) || SELECTION_COLORS[0];
          return (
            <mesh
              key={`${p.entity}-${p.code}`}
              position={[p.x, p.y, p.zMapped]}
              renderOrder={2}
              scale={isHovered ? 1.12 : 1}
              userData={{ hitType: 'point', pointData: p }}
            >
              <sphereGeometry args={[p.size, 14, 14]} />
            <meshStandardMaterial
              color={colorForDot(p.productivity, meta.prodDataMin, meta.prodDataMax)}
              roughness={isHovered ? 0.12 : 0.2}
              metalness={isHovered ? 0.15 : 0.05}
              emissive={isHovered ? hoverColor : '#12071a'}
              emissiveIntensity={isHovered ? 0.88 : 0.25}
            />
            </mesh>
          );
        })}

        {highlighted.map((p, i) => (
          <group key={`hl-${p.entity}-${p.code}-${i}`} position={[p.x, p.y, p.zMapped + 0.22]} renderOrder={5}>
            <mesh raycast={() => null}>
              <sphereGeometry args={[p.size * 1.9, 22, 22]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? '#ff2f6e' : '#23d4ff'}
                roughness={0.05}
                metalness={0.35}
                emissive={i % 2 === 0 ? '#6d0830' : '#0f3e54'}
                emissiveIntensity={0.55}
                depthTest={false}
              />
            </mesh>
            <mesh raycast={() => null} position={[-p.size * 0.35, p.size * 0.35, p.size * 1.2]}>
              <sphereGeometry args={[p.size * 0.55, 14, 14]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.95} depthTest={false} />
            </mesh>
          </group>
        ))}

        {surfaceTrace && (
          <>
            <mesh position={surfaceTrace.marker} renderOrder={10}>
              <sphereGeometry args={[0.08, 12, 12]} />
              <meshBasicMaterial color="#fff7cc" transparent opacity={0.95} />
            </mesh>
            <SceneLine points={surfaceTrace.xLine} color="#ffd76c" opacity={0.62} />
            <SceneLine points={surfaceTrace.yLine} color="#8fd9ff" opacity={0.62} />
          </>
        )}

        {hoveredPoint && !highlightedKeySet.has(hoveredKey) && (
          <Html
            position={[hoveredPoint.x, hoveredPoint.y, hoveredPoint.zMapped + hoveredPoint.size + 0.55]}
            className="orbTooltipAnchor"
            distanceFactor={8}
            zIndexRange={[30, 0]}
          >
            {renderCountryInfoCard(hoveredPoint, 'orbTooltip')}
          </Html>
        )}

        {highlighted.map((p, i) => (
          <Html
            key={`highlight-info-${p.entity}-${p.code}-${i}`}
            position={[p.x, p.y, p.zMapped + p.size + 0.75]}
            className="highlightTooltipAnchor"
            distanceFactor={8}
            zIndexRange={[28, 0]}
          >
            {renderCountryInfoCard(p, 'highlightTooltip')}
          </Html>
        ))}

        {axisGuides && (
          <>
            <SceneLine points={axisGuides.xLine} color={axisColor} opacity={0.58} />
            <SceneLine points={axisGuides.yLine} color={axisColor} opacity={0.58} />
            <SceneLine points={axisGuides.zLine} color={axisColor} opacity={0.58} />
            <Html position={axisGuides.xLabel} center zIndexRange={[20, 0]}>
              <span className="axisLabel">X Hours</span>
            </Html>
            <Html position={axisGuides.yLabel} center zIndexRange={[20, 0]}>
              <span className="axisLabel">Y Productivity</span>
            </Html>
            <Html position={axisGuides.zLabel} center zIndexRange={[20, 0]}>
              <span className="axisLabel">Z Prod x Hours</span>
            </Html>
            {axisTicks?.xTicks.map((tick) => (
              <group key={`x-tick-${tick.value}`}>
                <SceneLine points={tick.line} color={axisColor} opacity={0.72} />
                <Html position={tick.labelPos} center zIndexRange={[20, 0]}>
                  <span className="axisTick">{formatStat(tick.value, 0)}</span>
                </Html>
              </group>
            ))}
            {axisTicks?.yTicks.map((tick) => (
              <group key={`y-tick-${tick.value}`}>
                <SceneLine points={tick.line} color={axisColor} opacity={0.72} />
                <Html position={tick.labelPos} center zIndexRange={[20, 0]}>
                  <span className="axisTick">{formatStat(tick.value, 1)}</span>
                </Html>
              </group>
            ))}
            {axisTicks?.zTicks.map((tick) => (
              <group key={`z-tick-${tick.value}`}>
                <SceneLine points={tick.line} color={axisColor} opacity={0.72} />
                <Html position={tick.labelPos} center zIndexRange={[20, 0]}>
                  <span className="axisTick">{formatStat(tick.value, 0)}</span>
                </Html>
              </group>
            ))}
          </>
        )}
      </group>

      <Html fullscreen>
        <div className="viewPresetBar">
          <button type="button" className="viewPresetBtn" onClick={() => moveToView('xy')}>X-Y</button>
          <button type="button" className="viewPresetBtn" onClick={() => moveToView('xz')}>X-Z</button>
          <button type="button" className="viewPresetBtn" onClick={() => moveToView('yz')}>Y-Z</button>
        </div>
      </Html>

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        target={worldTarget}
        minDistance={cameraPose.minDistance}
        maxDistance={cameraPose.maxDistance}
      />
      <perspectiveCamera makeDefault position={worldCameraPosition} fov={44} near={0.1} far={100} />
    </>
  );
}
