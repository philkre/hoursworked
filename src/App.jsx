import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import ControlPanel from './components/ControlPanel.jsx';
import { loadDataset, formatPopulation } from './lib/data.js';
import { quantile } from './lib/math.js';
import { ORB_RADIUS_MAX, ORB_RADIUS_MIN, populationToOrbSize } from './lib/scene.js';

const VizCanvas = lazy(() => import('./components/VizCanvas.jsx'));

export default function App() {
  const [rows, setRows] = useState([]);
  const [yearIndex, setYearIndex] = useState(0);
  const [highlightOne, setHighlightOne] = useState('');
  const [highlightTwo, setHighlightTwo] = useState('');

  useEffect(() => {
    loadDataset('/data/productivity-vs-annual-hours-worked.csv').then(setRows).catch(() => setRows([]));
  }, []);

  const years = useMemo(() => [...new Set(rows.map((r) => r.year))].sort((a, b) => a - b), [rows]);

  useEffect(() => {
    if (years.length > 0) setYearIndex(years.length - 1);
  }, [years.length]);

  const currentYear = years[yearIndex] || years[years.length - 1] || 0;

  const yearRows = useMemo(() => rows.filter((r) => r.year === currentYear), [rows, currentYear]);

  const countries = useMemo(
    () => [...new Set(rows.map((r) => r.entity))].sort((a, b) => a.localeCompare(b)),
    [rows]
  );

  const populationLegend = useMemo(() => {
    const populations = yearRows
      .map((r) => r.population)
      .filter((p) => Number.isFinite(p))
      .sort((a, b) => a - b);

    if (populations.length < 3) return [];

    const pMin = populations[0];
    const pMax = populations[populations.length - 1];
    const meta = { pMin, pMax };

    return [
      quantile(populations, 0.2),
      quantile(populations, 0.55),
      quantile(populations, 0.85)
    ].map((value) => {
      const radius = populationToOrbSize(value, meta);
      const t = (radius - ORB_RADIUS_MIN) / (ORB_RADIUS_MAX - ORB_RADIUS_MIN || 1);
      return {
        value,
        label: formatPopulation(value),
        sizePx: 8 + (t * 22)
      };
    });
  }, [yearRows]);

  const productivityRange = useMemo(() => {
    const values = yearRows
      .map((r) => r.productivity)
      .filter((v) => Number.isFinite(v));
    if (!values.length) return null;
    return {
      min: Math.min(...values),
      max: Math.max(...values)
    };
  }, [yearRows]);

  return (
    <main className="app">
      <ControlPanel
        currentYear={currentYear}
        yearIndex={yearIndex}
        years={years}
        onYearChange={setYearIndex}
        countries={countries}
        highlightOne={highlightOne}
        highlightTwo={highlightTwo}
        onHighlightOne={setHighlightOne}
        onHighlightTwo={setHighlightTwo}
        yearRowCount={yearRows.length}
        populationLegend={populationLegend}
        productivityRange={productivityRange}
      />

      <section className="viz">
        {yearRows.length > 0 ? (
          <Suspense fallback={<div className="loading">Loading 3D scene...</div>}>
            <VizCanvas yearRows={yearRows} highlight={[highlightOne, highlightTwo]} />
          </Suspense>
        ) : (
          <div className="loading">Loading data...</div>
        )}
      </section>
    </main>
  );
}
