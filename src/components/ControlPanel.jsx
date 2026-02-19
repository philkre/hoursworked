import React from 'react';

export default function ControlPanel({
  currentYear,
  yearIndex,
  years,
  onYearChange,
  countries,
  highlightOne,
  highlightTwo,
  onHighlightOne,
  onHighlightTwo,
  yearRowCount,
  populationLegend,
  productivityRange
}) {
  const fmt = (v) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(v);

  return (
    <aside className="panel">
      <h1>Hours Worked vs Productivity</h1>
      <p className="sub">React + Three.js rendering for stronger color and faster 3D interaction.</p>

      <div className="field">
        <label>Year</label>
        <div className="yearRow">
          <span>Slide through time</span>
          <span className="pill">{currentYear || '-'}</span>
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(years.length - 1, 0)}
          value={Math.min(yearIndex, Math.max(years.length - 1, 0))}
          onChange={(e) => onYearChange(Number(e.target.value))}
        />
      </div>

      <div className="field">
        <label>Highlight country 1</label>
        <select value={highlightOne} onChange={(e) => onHighlightOne(e.target.value)}>
          <option value="">None</option>
          {countries.map((country) => <option key={country} value={country}>{country}</option>)}
        </select>
      </div>

      <div className="field">
        <label>Highlight country 2</label>
        <select value={highlightTwo} onChange={(e) => onHighlightTwo(e.target.value)}>
          <option value="">None</option>
          {countries.map((country) => <option key={country} value={country}>{country}</option>)}
        </select>
      </div>

      <p className="hint">Points shown: {yearRowCount} for {currentYear || '-'}.</p>
      <p className="hint">Sphere radius scales linearly with population.</p>
      <ul className="legendList">
        {populationLegend.map((entry) => (
          <li key={entry.value} className="legendBubbleRow">
            <span className="legendBubble" style={{ width: `${entry.sizePx}px`, height: `${entry.sizePx}px` }} />
            <span>Population ≈ {entry.label}</span>
          </li>
        ))}
      </ul>
      {productivityRange && (
        <div className="field">
          <label>Orb Color</label>
          <p className="hint">Gradient encodes productivity (low to high).</p>
          <div className="colorBar" />
          <div className="colorBarScale">
            <span>{fmt(productivityRange.min)}</span>
            <span>{fmt(productivityRange.max)}</span>
          </div>
        </div>
      )}
    </aside>
  );
}
