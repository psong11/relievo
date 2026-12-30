import type { ExpressionSpecification as Expr, FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'
import { gridTiles } from './grids'
import { globeExpr, landExpr, waterColor, type RampId, type Range } from './ramps'
import { citeTheme, credit } from '../sources'
import type { ThemeState } from './themes'

export type Units = 'metric' | 'imperial'
type Points = GeoJSON.FeatureCollection
export interface StyleOptions extends ThemeState {
  dark: boolean; ramp: RampId; fit: Range | null
  terrain: boolean; exaggeration: number; contours: boolean; labels: boolean; units: Units
  ports: Points | null
  hazards: { quakes: Points; events: Points; volcanoes: Points } | null
  contourTiles: string
}

export const BATHY_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
export const DEM_URL = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'

const e = (x: unknown) => x as Expr
const f = (x: unknown) => x as FilterSpecification
const zoom = (...stops: unknown[]) => e(['interpolate', ['linear'], ['zoom'], ...stops])
const widths = (...stops: unknown[]) => e(['interpolate', ['exponential', 1.5], ['zoom'], ...stops])
const cls = (...v: string[]) => ['match', ['get', 'class'], v, true, false]
const NAME = e(['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']])

/** Pure function of app state. MapLibre diffs the result, so toggles apply without a reload. */
export function buildStyle(o: StyleOptions): StyleSpecification {
  const { dark } = o
  const sat = o.theme === 'satellite', terrainMap = o.theme === 'terrain', data = !sat && !terrainMap
  const lightText = dark || sat
  const ink = lightText ? '#f3f5f7' : '#1d2a36', soft = lightText ? '#c9d2dc' : '#4c5966'
  const halo = sat ? 'rgba(8,14,24,.75)' : dark ? 'rgba(12,20,34,.85)' : 'rgba(255,255,255,.85)'
  // Data maps sit on a quiet stone base, so the only strong colors are the data.
  const ramp: RampId = data ? 'mono' : o.ramp
  const water = data ? (dark ? '#22374a' : '#a9bcc4') : waterColor(ramp, dark)
  const waterText = lightText ? '#a9d3ea' : '#1f5877'
  const mode = lightText ? 'dark' : 'light'
  const text = (color = ink) => ({ 'text-color': color, 'text-halo-color': halo, 'text-halo-width': 1.4, 'text-halo-blur': 0.4 })
  const font = (w: 'Regular' | 'Bold' | 'Italic') => [`Noto Sans ${w}`]
  const grid = gridTiles(o, dark)

  const layers: LayerSpecification[] = []
  const add = (...l: unknown[]) => layers.push(...(l as LayerSpecification[]))
  const vec = (id: string, type: string, layer: string, rest: object) => add({ id, type, source: 'omt', 'source-layer': layer, ...rest })

  add({ id: 'bg', type: 'background', paint: { 'background-color': sat ? '#0b1a2b' : water } })
  if (sat) add({ id: 'satellite', type: 'raster', source: 'satellite', paint: { 'raster-fade-duration': 150, 'raster-saturation': 0.12, 'raster-contrast': 0.06 } })
  else {
    // Low zooms: one global elevation set that includes the ocean floor. Higher zooms: a sharper land set.
    add(
      { id: 'relief-land', type: 'color-relief', source: 'dem', minzoom: 5.5, paint: { 'color-relief-color': landExpr(ramp, dark, terrainMap ? o.fit : null) } },
      { id: 'relief-globe', type: 'color-relief', source: 'bathy', maxzoom: 7, paint: { 'color-relief-color': globeExpr(ramp, dark), 'color-relief-opacity': zoom(6, 1, 7, 0) } },
    )
    if (grid) add({ id: 'data', type: 'raster', source: `grid-${grid.id}`, paint: { 'raster-fade-duration': 0, 'raster-opacity': 0.92, 'raster-resampling': 'linear' } })
    if (o.theme === 'geology') add({ id: 'data', type: 'raster', source: 'geology', paint: { 'raster-fade-duration': 150, 'raster-opacity': dark ? 0.68 : 0.82 } })
    // Lakes always; the sea only once the ocean-floor shading fades out.
    vec('water', 'fill', 'water', {
      filter: f(['any', ['!=', ['get', 'class'], 'ocean'], ['>=', ['zoom'], 5]]),
      paint: { 'fill-color': water, 'fill-opacity': e(['interpolate', ['linear'], ['zoom'], 6, ['match', ['get', 'class'], 'ocean', 0, 1], 7, 1]) },
    })
    vec('waterway', 'line', 'waterway', { minzoom: 5, paint: { 'line-color': water, 'line-width': widths(5, 0.4, 12, 1.6, 18, 9) }, layout: { 'line-cap': 'round' } })
    const shade = {
      'hillshade-method': 'igor', 'hillshade-illumination-direction': 315,
      'hillshade-shadow-color': dark ? '#02060e' : '#3a2b3f', 'hillshade-highlight-color': dark ? '#90a5c4' : '#fffaf0',
    }
    const k = data ? 0.75 : 1
    add(
      { id: 'shade-globe', type: 'hillshade', source: 'bathy', maxzoom: 7, paint: { ...shade, 'hillshade-exaggeration': zoom(0, 0.55 * k, 5, 0.6 * k, 6, 0.5 * k, 7, 0) } },
      { id: 'shade-land', type: 'hillshade', source: 'dem', minzoom: 5.5, paint: { ...shade, 'hillshade-exaggeration': zoom(5.5, 0, 7, 0.6 * k, 12, 0.5 * k, 16, 0.3 * k) } },
    )
  }

  if (o.contours) {
    const color = sat ? '#ffffff' : dark ? '#c9b08c' : '#6d4326'
    add(
      { id: 'contour', type: 'line', source: 'contours', 'source-layer': 'contours', minzoom: 10, paint: { 'line-color': color, 'line-opacity': zoom(10, 0, 11.5, sat ? 0.24 : 0.34), 'line-width': e(['match', ['get', 'level'], 1, 1.1, 0.5]) } },
      { id: 'contour-label', type: 'symbol', source: 'contours', 'source-layer': 'contours', minzoom: 11.5, filter: f(['>', ['get', 'level'], 0]),
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 320, 'text-size': 9.5, 'text-font': font('Regular'), 'text-field': e(['concat', ['number-format', ['get', 'ele'], {}], o.units === 'metric' ? ' m' : ' ft']) }, paint: text(sat ? '#ffffff' : dark ? '#dcc5a3' : '#6d4326') },
    )
  }

  // Roads and rail stay faint: enough to find your way, never competing with the data.
  const way = lightText ? '#dfe5ec' : '#5a5048'
  vec('road', 'line', 'transportation', { minzoom: 8, filter: f(cls('motorway', 'trunk', 'primary')), paint: { 'line-color': way, 'line-opacity': zoom(8, 0.15, 11, 0.5), 'line-width': widths(8, 0.6, 14, 2.4, 18, 10) } })
  vec('road-minor', 'line', 'transportation', { minzoom: 12, filter: f(cls('secondary', 'tertiary', 'minor')), paint: { 'line-color': way, 'line-opacity': 0.35, 'line-width': widths(12, 0.5, 18, 7) } })
  vec('rail', 'line', 'transportation', { minzoom: 9, filter: f(cls('rail')), paint: { 'line-color': way, 'line-opacity': 0.45, 'line-width': 1, 'line-dasharray': [4, 2] } })

  const real = [['!=', ['get', 'maritime'], 1], ['!=', ['get', 'disputed'], 1]], border = lightText ? '#ffffff' : '#3d2f3a'
  vec('border-state', 'line', 'boundary', { minzoom: 3, filter: f(['all', ['==', ['get', 'admin_level'], 4], ...real]), paint: { 'line-color': border, 'line-opacity': 0.35, 'line-width': zoom(3, 0.5, 10, 1.4), 'line-dasharray': [3, 2] } })
  vec('border-country', 'line', 'boundary', { filter: f(['all', ['==', ['get', 'admin_level'], 2], ...real]), paint: { 'line-color': border, 'line-opacity': zoom(0, 0.45, 5, 0.65), 'line-width': zoom(0, 0.5, 5, 1.2, 12, 2.4) } })
  vec('border-disputed', 'line', 'boundary', { filter: f(['all', ['==', ['get', 'disputed'], 1], ['!=', ['get', 'maritime'], 1]]), paint: { 'line-color': border, 'line-opacity': 0.45, 'line-width': zoom(0, 0.5, 5, 1, 12, 2), 'line-dasharray': [2, 2] } })

  if (o.hazards) {
    const plate = lightText ? '#ff9d7a' : '#a3271f'
    add(
      { id: 'plates', type: 'line', source: 'plates', paint: { 'line-color': plate, 'line-opacity': 0.75, 'line-width': zoom(0, 1, 6, 2) }, layout: { 'line-join': 'round' } },
      { id: 'quake', type: 'circle', source: 'quakes', paint: { 'circle-color': '#d8432b', 'circle-opacity': 0.35, 'circle-stroke-color': lightText ? '#ffb09b' : '#8d2417', 'circle-stroke-width': 1.2, 'circle-radius': e(['interpolate', ['exponential', 2], ['get', 'mag'], 4.5, 3, 6, 9, 8, 26]) } },
      { id: 'volcano', type: 'symbol', source: 'volcanoes', filter: f(['>=', ['coalesce', ['get', 'last'], -9999], ['step', ['zoom'], 1900, 5, -9999]]), layout: { 'icon-image': `volcano:${mode}`, 'icon-size': zoom(1, 0.7, 6, 1), 'text-field': e(['step', ['zoom'], '', 6, ['get', 'name']]), 'text-font': font('Regular'), 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.7], 'text-optional': true }, paint: text() },
      { id: 'event', type: 'symbol', source: 'events', layout: { 'icon-image': e(['concat', ['match', ['get', 'kind'], ['wildfires', 'severeStorms'], ['get', 'kind'], 'event'], `:${mode}`]), 'icon-size': 1, 'icon-allow-overlap': e(['step', ['zoom'], false, 4, true]) } },
    )
  }
  if (o.ports) add(
    { id: 'port', type: 'circle', source: 'ports', filter: f(['all', ['==', ['get', 'kind'], 'port'], ['>=', ['get', 'vessel_count_total'], ['step', ['zoom'], 5000, 3, 2000, 4.5, 500, 6, 0]]]),
      layout: { 'circle-sort-key': e(['-', ['get', 'vessel_count_total']]) }, paint: { 'circle-color': '#1f6fb0', 'circle-opacity': 0.8, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.3, 'circle-radius': e(['interpolate', ['linear'], ['sqrt', ['get', 'vessel_count_total']], 0, 3, 200, 13]) } },
    { id: 'strait', type: 'symbol', source: 'ports', filter: f(['==', ['get', 'kind'], 'strait']), layout: { 'icon-image': `strait:${mode}`, 'icon-allow-overlap': true, 'text-field': e(['step', ['zoom'], '', 3, ['get', 'portname']]), 'text-font': font('Italic'), 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.8], 'text-optional': true }, paint: text(waterText) },
    { id: 'port-label', type: 'symbol', source: 'ports', filter: f(['all', ['==', ['get', 'kind'], 'port'], ['>=', ['get', 'vessel_count_total'], ['step', ['zoom'], 15000, 3, 8000, 4.5, 2500, 6, 0]]]),
      layout: { 'text-field': e(['get', 'portname']), 'text-font': font('Bold'), 'text-size': 11.5, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1, 'symbol-sort-key': e(['-', ['get', 'vessel_count_total']]) }, paint: text(lightText ? '#bfe0f7' : '#134a78') },
  )

  if (o.labels) {
    vec('water-label', 'symbol', 'water_name', { layout: { 'text-field': NAME, 'text-font': font('Italic'), 'text-size': zoom(0, 10, 8, 14), 'text-letter-spacing': 0.14, 'text-max-width': 6 }, paint: text(waterText) })
    vec('waterway-label', 'symbol', 'waterway', { minzoom: 9, layout: { 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': NAME, 'text-font': font('Italic'), 'text-size': 11.5, 'text-letter-spacing': 0.1 }, paint: text(waterText) })
    const ele = o.units === 'metric' ? ['concat', ['number-format', ['get', 'ele'], {}], ' m'] : ['concat', ['number-format', ['get', 'ele_ft'], {}], ' ft']
    vec('peak', 'symbol', 'mountain_peak', {
      minzoom: 8, filter: f(['all', ['has', 'name'], ['has', 'ele'], ['<=', ['get', 'rank'], ['step', ['zoom'], 1, 10, 2, 12, 6, 14, 99]]]),
      layout: { 'icon-image': `peak:${mode}`, 'text-field': e(['format', NAME, { 'font-scale': 1 }, '\n', {}, ele, { 'font-scale': 0.85 }]), 'text-font': font('Regular'), 'text-size': 11, 'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.7, 'text-justify': 'auto', 'text-optional': true, 'symbol-sort-key': e(['-', ['*', ['get', 'rank'], 9000], ['get', 'ele']]) },
      paint: text(lightText ? '#f0d3b0' : '#6a3820'),
    })
    vec('park', 'symbol', 'park', { minzoom: 7, filter: f(['==', ['get', 'class'], 'national_park']), layout: { 'text-field': NAME, 'text-font': font('Italic'), 'text-size': 11.5, 'text-max-width': 8 }, paint: text(lightText ? '#b7dcb0' : '#275c33') })
    const place = (id: string, c: string, minzoom: number, maxzoom: number, size: Expr, opts: { bold?: boolean; dot?: boolean; caps?: boolean; filter?: unknown; color?: string } = {}) =>
      vec(id, 'symbol', 'place', {
        minzoom, maxzoom, filter: f(['all', cls(...c.split(',')), ...(opts.filter ? [opts.filter] : [])]),
        layout: {
          'text-field': NAME, 'text-font': font(opts.bold ? 'Bold' : 'Regular'), 'text-size': size, 'text-max-width': 8, 'symbol-sort-key': e(['coalesce', ['get', 'rank'], 99]),
          ...(opts.caps ? { 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 } : {}),
          ...(opts.dot ? { 'icon-image': e(['step', ['zoom'], `dot:${mode}`, 9, '']), 'text-anchor': e(['step', ['zoom'], 'left', 9, 'center']), 'text-offset': e(['step', ['zoom'], ['literal', [0.5, 0]], 9, ['literal', [0, 0]]]) } : {}),
        },
        paint: text(opts.color ?? ink),
      })
    place('place-village', 'village,hamlet', 11, 17, zoom(10, 10.5, 14, 14))
    place('place-town', 'town', 8, 16, zoom(7, 11, 14, 17), { dot: true })
    place('place-state', 'state,province', 4, 8, zoom(4, 9.5, 7, 13), { caps: true, color: soft })
    place('place-city', 'city', 3.2, 15, zoom(3, 10.5, 8, 15, 13, 22), { dot: true, bold: true, filter: ['<=', ['coalesce', ['get', 'rank'], 9], ['step', ['zoom'], 3, 4.5, 5, 5.5, 8, 7, 99]] })
    place('place-country', 'country', 1.4, 7.5, zoom(1, 10, 5, 17), { bold: true, filter: ['<=', ['coalesce', ['get', 'rank'], 9], ['step', ['zoom'], 1, 2.4, 3, 3.6, 99]] })
  }

  const points = (d: Points, attribution: string) => ({ type: 'geojson' as const, data: d, attribution })
  return {
    version: 8, name: 'Relievo', projection: { type: 'globe' },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sky: {
      'sky-color': dark ? '#0d1a30' : '#7fb0d4', 'horizon-color': dark ? '#2a3d5a' : '#e6eff2', 'fog-color': dark ? '#1a2840' : '#dce6e8',
      'fog-ground-blend': 0.75, 'horizon-fog-blend': 0.6, 'sky-horizon-blend': 0.7, 'atmosphere-blend': zoom(0, 0.9, 5, 0.7, 8, 0),
    },
    ...(o.terrain ? { terrain: { source: 'terrain', exaggeration: o.exaggeration } } : {}),
    sources: {
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      // Terrain gets its own source: sharing one with hillshade lowers shading quality.
      terrain: { type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium', tileSize: 512, maxzoom: 12 },
      dem: { type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium', tileSize: 512, maxzoom: 12, attribution: credit('mapterhorn') },
      bathy: { type: 'raster-dem', tiles: [BATHY_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 7, attribution: credit('terrain') },
      contours: { type: 'vector', tiles: [o.contourTiles], maxzoom: 15, minzoom: 10 },
      satellite: { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 14, attribution: `${credit('eox')} by EOX (Copernicus data), CC BY-NC-SA` },
      geology: { type: 'raster', tiles: ['https://tiles.macrostrat.org/carto/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 13, attribution: credit('macrostrat') },
      ...(grid ? { [`grid-${grid.id}`]: { type: 'raster', tiles: [grid.url], tileSize: 256, maxzoom: 7, bounds: [-180, -60, 180, 84], attribution: credit(...citeTheme(o).ids) } } : {}),
      ...(o.ports ? { ports: points(o.ports, credit('portwatch')) } : {}),
      ...(o.hazards ? {
        plates: { type: 'geojson', data: '/data/plates.geojson', attribution: credit('plates') },
        quakes: points(o.hazards.quakes, credit('usgs')), events: points(o.hazards.events, credit('eonet')),
        volcanoes: points(o.hazards.volcanoes, credit('gvp')),
      } : {}),
    },
    layers,
  }
}
