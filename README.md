# Hours Worked vs Productivity (React + Three.js)

Interactive 3D visualization using React, Vite, and `react-three-fiber`.

Data source:

- OWID graph: `https://ourworldindata.org/grapher/productivity-vs-annual-hours-worked`
- Local CSV: `public/data/productivity-vs-annual-hours-worked.csv`

## Run locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

## Build

```bash
npm run build
npm run preview
```

## Mapping

- X = `Annual working hours per worker`
- Y = `Productivity: output per hour worked`
- Z = `X * Y`
