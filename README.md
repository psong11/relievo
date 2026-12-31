# Relievo

A planning globe: what the soil is, what is grown and raised there now, what could grow there today and in the 2050s, which land is under ecological pressure, and which ports can move the harvest. Click anywhere for a site report.

```bash
npm install
npm run dev
```

No API keys.

## Maps

| Map | Shows | Source |
|---|---|---|
| Crops, grown now | Main crop harvested around 2020 | CROPGRIDS v1.08 |
| Livestock | Main animal, all livestock, or one of six animals, 2020 | FAO GLW4 |
| Crops, potential | 23 crops, or the highest-scoring one, today / 2050s / change | FAO/IIASA GAEZ v5 |
| Soil | Type, acidity, organic carbon | ISRIC SoilGrids |
| Ecological risk | Overall blend, water stress, drought, state of nature | WRI Aqueduct 4.0, RESOLVE, GAEZ v5 |
| Ecosystems | 14 natural habitats, 847 ecoregions | RESOLVE Ecoregions 2017 |
| Geology | Rock age, and the rock under any point | Macrostrat (live) |
| Terrain, Satellite | Relief and ocean floor; Sentinel-2 | Mapterhorn, AWS Terrain Tiles, EOX |
| Ports, hazards | Ship calls and cargo; quakes, fires, storms, volcanoes | IMF PortWatch, USGS, NASA EONET (live); Smithsonian GVP |

Every map and report section names its source, and `/?sources` lists licenses, dates and formulas. All of it reads from `src/sources.ts`; update the `COPIED` date there after rebuilding the data.

## Read this before relying on it

- **Screening tool, not a survey.** Soil, crop and risk cells are about 9 km wide.
- **Grown now and growing potential are different things.** Arkansas farms soybeans and rice, yet scores high for potatoes. Reports show what is harvested first, then potential.
- **Grown now** blends 28 crop maps matched to 2020 national statistics. Reports total it within about 25 km because single cells are uncertain.
- **Livestock** compares animals by standard livestock units (a cow counts as 70 chickens). It is not part of the ecological pressure index.
- **Growing potential** is attainable yield as a share of the best that crop reaches anywhere today (99th percentile). It assumes rain-fed farming with modern inputs, and says nothing about price, demand or irrigation.
- **2050s** means 2041–2060 under SSP3-7.0, a high-emissions pathway, averaged over several climate models.
- **Ecological pressure is Relievo's own index**, a plain average of up to six parts: water stress, groundwater decline, drought, flood, habitat loss and crop outlook. It is not a published index. Soil erosion and land degradation are not included.
- Built-up cells score near zero in the source, so the report uses the land around them and says so.

## How it works

- `scripts/fetch-sources.sh <dir>` downloads the sources (about 1.4 GB); `scripts/build_data.py <dir>` turns them into `public/data` (needs numpy, rasterio, geopandas).
- `scripts/build_grown.py <dir>` adds what is grown now from CROPGRIDS, and `scripts/build_animals.py <dir>` adds livestock.
- `src/map/grids.ts` colors tiles in the browser from those grids, so switching crop or year needs one small file and no server.
- `src/map/style.ts` is a pure function from app state to map style; MapLibre applies the difference.
- `src/map/themes.ts` holds every class, color and legend.

## Before a public launch

- Satellite imagery (EOX 2020) and the Smithsonian volcano list are for non-commercial use only.
- IMF PortWatch is read live because its terms restrict redistribution. Get permission for heavy or commercial use.
- Search, tiles and geology come from free community services with fair-use limits.
