# Relievo

A 3D globe and color-coded terrain map for the web. Elevation is the main layer: land is tinted by height, the ocean floor by depth, and mountains stand up when you tilt.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

No API keys or accounts needed.

## What it does

- **Three maps:** Relief, Streets (3D buildings) and Satellite, in light or dark, all on one globe
- **Color-coded terrain:** four palettes, a live elevation legend, contour lines, height scale, and "Fit colors to this view" for flatter country
- **Search** for places and addresses, with recents and saved places
- **Around here:** nearby cafes, transit, parks and more, read from map tiles already loaded
- **Directions** by car, bike or foot, with the route colored by steepness and an elevation profile you can scrub
- Right-click or long-press to drop a pin; `/` focuses search; the URL always links to the current view

## How it fits together

| File | Role |
| --- | --- |
| `src/map/style.ts` | Pure function from app state to a MapLibre style; toggles apply as a diff, without a reload |
| `src/map/engine.ts` | Owns the map: camera, markers, clicks, nearby, routing |
| `src/map/ramps.ts` | Elevation palettes and legend math |
| `src/map/dem.ts` | Reads elevations for the legend, profiles and color fitting |
| `src/store.ts` | Zustand store; preferences persist to localStorage |
| `src/ui/` | React panels and controls |

Built with Vite, React 19, TypeScript, MapLibre GL 6 and Zustand.

## Data and limits

| Data | Source |
| --- | --- |
| Map tiles | OpenFreeMap (OpenStreetMap, ODbL) |
| Terrain | Mapterhorn; ocean floor from AWS Terrain Tiles |
| Satellite | EOX Sentinel-2 cloudless 2020, **CC BY-NC-SA (non-commercial)**, about 10 m per pixel |
| Search | Photon (komoot); place details from Nominatim |
| Routing | OSRM hosted by FOSSGIS, no live traffic |

These are free community servers with fair-use limits. Before opening this to real traffic, self-host or pay for search and routing, and license different imagery for commercial use. Searches, pins and route end points are sent to those services.
