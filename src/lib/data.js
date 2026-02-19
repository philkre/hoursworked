import Papa from 'papaparse';
import { HOURS_COL, PRODUCTIVITY_COL } from '../constants.js';
import { toNumber } from './math.js';

export function loadDataset(path) {
  return new Promise((resolve, reject) => {
    Papa.parse(path, {
      download: true,
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: ({ data }) => {
        const parsed = data
          .map((row) => {
            const year = toNumber(row.Year);
            const hours = toNumber(row[HOURS_COL]);
            const productivity = toNumber(row[PRODUCTIVITY_COL]);
            if (year === null || hours === null || productivity === null) return null;

            return {
              entity: row.Entity,
              code: row.Code,
              year,
              hours,
              productivity,
              population: toNumber(row.Population),
              z: hours * productivity
            };
          })
          .filter(Boolean);

        resolve(parsed);
      },
      error: reject
    });
  });
}

export function formatPopulation(pop) {
  if (!Number.isFinite(pop)) return 'Unknown';
  if (pop >= 1e9) return `${(pop / 1e9).toFixed(2)}B`;
  if (pop >= 1e6) return `${(pop / 1e6).toFixed(1)}M`;
  return `${Math.round(pop / 1e3)}K`;
}
