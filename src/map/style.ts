import type {
  ExpressionSpecification as Expr, FilterSpecification, LayerSpecification, StyleSpecification,
} from 'maplibre-gl'
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from './categories'
import { globeExpr, landExpr, waterColor, type RampId, type Range } from './ramps'

export type Base = 'relief' | 'streets' | 'satellite'
export type Units = 'metric' | 'imperial'

export interface StyleOptions {
  base: Base
  dark: boolean
  ramp: RampId
  fit: Range | null
  terrain: boolean
  exaggeration: number
  contours: boolean
  buildings: boolean
  labels: boolean
  units: Units
  category: CategoryId | null
  route: GeoJSON.FeatureCollection
  routeGradient: Expr | null
  contourTiles: string
}

export const BATHY_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
export const DEM_URL = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'
export const ROUTE_COLOR = '#d8432b'

const e = (x: unknown) => x as Expr
const f = (x: unknown) => x as FilterSpecification
const zoom = (...stops: unknown[]) => e(['interpolate', ['linear'], ['zoom'], ...stops])
const widths = (...stops: unknown[]) => e(['interpolate', ['exponential', 1.5], ['zoom'], ...stops])
const cls = (...v: string[]) => ['match', ['get', 'class'], v, true, false]
const NAME = e(['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']])

/** Pure function of app state. MapLibre diffs the result, so toggles apply without a reload. */
export function buildStyle(o: StyleOptions): StyleSpecification {
  const { dark } = o
  const relief = o.base === 'relief', sat = o.base === 'satellite', streets = o.base === 'streets'
  const lightText = dark || sat
  const ink = lightText ? '#f3f5f7' : '#1d2a36'
  const soft = lightText ? '#c9d2dc' : '#4c5966'
  const halo = sat ? 'rgba(8,14,24,.75)' : dark ? 'rgba(12,20,34,.85)' : 'rgba(255,255,255,.82)'
  const land = dark ? '#172132' : '#f4f1ea'
  const water = relief ? waterColor(o.ramp, dark) : dark ? '#0f2c44' : '#a9d0dc'
  const waterText = sat || dark ? '#a9d3ea' : '#1f5877'
  const theme = lightText ? 'dark' : 'light'
  const road = {
    minor: dark ? (relief ? '#8391a6' : '#2c3a50') : '#ffffff', major: dark ? (relief ? '#b9a988' : '#43536b') : '#fff3d1', motorway: dark ? '#8a6a3c' : '#f2b35d',
    casing: dark ? '#0f1826' : relief ? '#a68f72' : '#d8d0c2',
  }
  const text = (color = ink) => ({ 'text-color': color, 'text-halo-color': halo, 'text-halo-width': 1.4, 'text-halo-blur': 0.4 })

  const layers: LayerSpecification[] = []
  const add = (...l: unknown[]) => layers.push(...(l as LayerSpecification[]))
  const vec = (id: string, type: string, layer: string, rest: object) =>
    add({ id, type, source: 'omt', 'source-layer': layer, ...rest })

  add({ id: 'bg', type: 'background', paint: { 'background-color': sat ? '#0b1a2b' : relief ? water : land } })

  if (sat) add({ id: 'satellite', type: 'raster', source: 'satellite', paint: { 'raster-fade-duration': 150, 'raster-saturation': 0.12, 'raster-contrast': 0.06 } })

  if (relief) {
    // Low zooms: one global DEM that includes the ocean floor. Higher zooms: a sharper land DEM.
    add(
      { id: 'relief-land', type: 'color-relief', source: 'dem', minzoom: 5.5, paint: { 'color-relief-color': landExpr(o.ramp, dark, o.fit) } },
      { id: 'relief-globe', type: 'color-relief', source: 'bathy', maxzoom: 7, paint: { 'color-relief-color': globeExpr(o.ramp, dark), 'color-relief-opacity': zoom(6, 1, 7, 0) } },
    )
  }

  if (streets) {
    vec('landcover', 'fill', 'landcover', {
      filter: f(cls('wood', 'grass', 'ice', 'sand', 'wetland')),
      paint: {
        'fill-color': e(['match', ['get', 'class'],
          'wood', dark ? '#1b3430' : '#cfe0c4', 'ice', dark ? '#33445a' : '#f8fbfc', 'sand', dark ? '#37342c' : '#f1e5c6', dark ? '#1c322f' : '#dde8cd']),
        'fill-opacity': 0.8, 'fill-antialias': false,
      },
    })
    vec('park', 'fill', 'park', { paint: { 'fill-color': dark ? '#1d3d31' : '#c5dfb8', 'fill-opacity': 0.55 } })
    vec('landuse', 'fill', 'landuse', {
      filter: f(cls('residential', 'commercial', 'industrial', 'school', 'hospital', 'cemetery', 'stadium', 'pitch')),
      paint: {
        'fill-color': e(['match', ['get', 'class'],
          'hospital', dark ? '#3a2730' : '#f5dcd8', ['pitch', 'stadium', 'cemetery'], dark ? '#1e3a31' : '#cfe3bd',
          'school', dark ? '#2e2f3b' : '#efe6d3', dark ? '#1c2739' : '#ebe6dc']),
        'fill-opacity': 0.7,
      },
    })
  }

  // Water sits under the shading at sea, and over the land tint on lakes.
  if (!sat) {
    vec('water', 'fill', 'water', {
      filter: f(relief ? ['any', ['!=', ['get', 'class'], 'ocean'], ['>=', ['zoom'], 5]] : ['all']),
      paint: {
        'fill-color': water,
        ...(relief ? { 'fill-opacity': e(['interpolate', ['linear'], ['zoom'], 6, ['match', ['get', 'class'], 'ocean', 0, 1], 7, 1]) } : {}),
      },
    })
    vec('waterway', 'line', 'waterway', { minzoom: 7, paint: { 'line-color': water, 'line-width': widths(7, 0.5, 12, 1.6, 18, 9) }, layout: { 'line-cap': 'round' } })
  }

  if (!sat) {
    const shade = {
      'hillshade-method': 'igor',
      'hillshade-illumination-direction': 315,
      'hillshade-shadow-color': dark ? '#02060e' : relief ? '#3a2b3f' : '#6b6a5e',
      'hillshade-highlight-color': dark ? '#90a5c4' : '#fffaf0',
    }
    const k = relief ? 1 : 0.4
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
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 320, 'text-size': 9.5, 'text-font': ['Noto Sans Regular'], 'text-field': e(['concat', ['number-format', ['get', 'ele'], {}], o.units === 'metric' ? ' m' : ' ft']) },
        paint: text(sat ? '#ffffff' : dark ? '#dcc5a3' : '#6d4326') },
    )
  }

  const notTunnel = ['!=', ['get', 'brunnel'], 'tunnel']
  const roadOpacity = sat ? 0.55 : relief ? 0.92 : 1
  const roads: [string, string[], number, Expr, string][] = [
    ['path', ['path', 'track'], 13.5, widths(13, 0.6, 18, 3), dark || sat ? '#a5927a' : '#a07c58'],
    ['minor', ['minor', 'service', 'raceway'], 12, widths(12, 0.4, 14, 1.8, 18, 13), road.minor],
    ['tertiary', ['tertiary', 'secondary'], 9, widths(9, 0.4, 13, 2.4, 18, 18), road.minor],
    ['primary', ['primary', 'trunk'], 7, widths(7, 0.6, 12, 2.6, 18, 22), road.major],
    ['motorway', ['motorway'], 5, widths(5, 0.6, 9, 1.8, 12, 3.6, 18, 26), road.motorway],
  ]
  if (!sat) for (const [id, c, minzoom, w] of roads.slice(1)) {
    vec(`${id}-casing`, 'line', 'transportation', {
      minzoom: Math.max(minzoom, 8), filter: f(['all', cls(...c), notTunnel]), layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': road.casing, 'line-gap-width': w, 'line-width': zoom(8, 0.5, 16, 1.2), 'line-opacity': 0.8 },
    })
  }
  for (const [id, c, minzoom, w, color] of roads) {
    vec(id, 'line', 'transportation', {
      minzoom, filter: f(['all', cls(...c), notTunnel]), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': color, 'line-width': w, 'line-opacity': roadOpacity, ...(id === 'path' ? { 'line-dasharray': [2, 1.6] } : {}) },
    })
  }
  vec('tunnel', 'line', 'transportation', { minzoom: 12, filter: f(['all', cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary'), ['==', ['get', 'brunnel'], 'tunnel']]), paint: { 'line-color': road.casing, 'line-width': widths(12, 1.4, 18, 14), 'line-opacity': 0.45, 'line-dasharray': [1.5, 1] } })
  vec('rail', 'line', 'transportation', { minzoom: 10, filter: f(['all', cls('rail', 'transit'), notTunnel]), paint: { 'line-color': dark || sat ? '#8393a9' : '#7d7a78', 'line-width': widths(10, 0.5, 18, 3), 'line-dasharray': [4, 1.5] } })
  vec('aeroway', 'line', 'aeroway', { minzoom: 11, filter: f(cls('runway', 'taxiway')), paint: { 'line-color': dark ? '#3a475c' : '#cfcac3', 'line-opacity': sat ? 0 : 1, 'line-width': e(['interpolate', ['exponential', 1.5], ['zoom'], 11, ['match', ['get', 'class'], 'runway', 3, 0.6], 18, ['match', ['get', 'class'], 'runway', 60, 16]]) } })

  const realBorder = [['!=', ['get', 'maritime'], 1], ['!=', ['get', 'disputed'], 1]]
  vec('border-state', 'line', 'boundary', { minzoom: 3, filter: f(['all', ['==', ['get', 'admin_level'], 4], ...realBorder]), paint: { 'line-color': lightText ? '#ffffff' : '#5b4a55', 'line-opacity': 0.38, 'line-width': zoom(3, 0.5, 10, 1.4), 'line-dasharray': [3, 2] } })
  vec('border-country', 'line', 'boundary', { filter: f(['all', ['==', ['get', 'admin_level'], 2], ...realBorder]), paint: { 'line-color': lightText ? '#ffffff' : '#4d3a48', 'line-opacity': zoom(0, 0.4, 5, 0.65), 'line-width': zoom(0, 0.5, 5, 1.2, 12, 2.4) } })
  vec('border-disputed', 'line', 'boundary', { filter: f(['all', ['==', ['get', 'disputed'], 1], ['!=', ['get', 'maritime'], 1]]), paint: { 'line-color': lightText ? '#ffffff' : '#4d3a48', 'line-opacity': 0.45, 'line-width': zoom(0, 0.5, 5, 1, 12, 2), 'line-dasharray': [2, 2] } })

  add(
    { id: 'route-alt', type: 'line', source: 'route', filter: f(['==', ['get', 'active'], false]), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': lightText ? '#a9b6c6' : '#6c7885', 'line-width': 5, 'line-opacity': 0.75 } },
    { id: 'route-casing', type: 'line', source: 'route', filter: f(['==', ['get', 'active'], true]), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': dark ? '#0b1220' : '#ffffff', 'line-width': widths(6, 7, 16, 13) } },
    { id: 'route', type: 'line', source: 'route', filter: f(['==', ['get', 'active'], true]), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': widths(6, 4, 16, 8), ...(o.routeGradient ? { 'line-gradient': o.routeGradient } : { 'line-color': ROUTE_COLOR }) } },
  )

  if (o.buildings && !sat) {
    vec('buildings', 'fill-extrusion', 'building', {
      minzoom: 14, filter: f(['!=', ['get', 'hide_3d'], true]),
      paint: {
        'fill-extrusion-color': dark ? '#33435c' : '#e6dfd3',
        'fill-extrusion-height': zoom(14, 0, 15.2, ['coalesce', ['get', 'render_height'], 5]),
        'fill-extrusion-base': zoom(14, 0, 15.2, ['coalesce', ['get', 'render_min_height'], 0]),
        'fill-extrusion-opacity': 0.88,
      },
    })
  }

  if (o.labels) labels()

  function labels() {
    const font = (w: 'Regular' | 'Bold' | 'Italic') => [`Noto Sans ${w}`]
    const ref = ['to-string', ['get', 'ref']]
    vec('water-label', 'symbol', 'water_name', { layout: { 'text-field': NAME, 'text-font': font('Italic'), 'text-size': zoom(0, 10, 8, 14), 'text-letter-spacing': 0.14, 'text-max-width': 6 }, paint: text(waterText) })
    vec('waterway-label', 'symbol', 'waterway', { minzoom: 11, layout: { 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': NAME, 'text-font': font('Italic'), 'text-size': 11.5, 'text-letter-spacing': 0.1 }, paint: text(waterText) })
    vec('street-label', 'symbol', 'transportation_name', { minzoom: 12.5, filter: f(['step', ['zoom'], cls('primary', 'trunk', 'secondary', 'tertiary'), 14.5, ['match', ['get', 'class'], ['ferry', 'rail', 'transit'], false, true]]), layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': font('Regular'), 'text-size': zoom(12, 10.5, 17, 13) }, paint: text(soft) })
    vec('shield', 'symbol', 'transportation_name', {
      minzoom: 7.5, filter: f(['all', ['has', 'ref'], ['<=', ['get', 'ref_length'], 6], cls('motorway', 'trunk', 'primary')]),
      layout: { 'symbol-placement': e(['step', ['zoom'], 'point', 10, 'line']), 'symbol-spacing': 420, 'icon-rotation-alignment': 'viewport', 'text-rotation-alignment': 'viewport', 'text-field': e(ref), 'text-font': font('Bold'), 'text-size': 9.5,
        'icon-image': e(['concat', 'shield:', ['match', ['get', 'class'], 'motorway', 'motorway', 'road'], '-', ['to-string', ['length', ref]], `:${dark ? 'dark' : 'light'}`]) },
      paint: { 'text-color': e(['match', ['get', 'class'], 'motorway', '#ffffff', dark ? '#dfe6ee' : '#2a3540']) },
    })
    const cat = e(['match', ['get', 'class'], ...CATEGORY_IDS.flatMap((id) => [CATEGORIES[id].classes, id]), 'none'])
    const poiFilter = o.category ? cls(...CATEGORIES[o.category].classes)
      : ['all', cls(...CATEGORY_IDS.flatMap((id) => CATEGORIES[id].classes)), ['<=', ['get', 'rank'], ['step', ['zoom'], 6, 15.5, 14, 16.5, 40, 17.5, 9999]]]
    vec('poi', 'symbol', 'poi', {
      minzoom: o.category ? 12 : 14, filter: f(['all', ['has', 'name'], poiFilter]),
      layout: { 'icon-image': e(['concat', 'poi:', cat, `:${theme}`]), 'icon-size': o.category ? 1 : 0.86, 'icon-allow-overlap': !!o.category, 'text-optional': true, 'text-field': NAME, 'text-font': font('Regular'), 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 1.05], 'text-max-width': 8, 'symbol-sort-key': e(['get', 'rank']) },
      paint: text(soft),
    })
    const ele = o.units === 'metric' ? ['concat', ['number-format', ['get', 'ele'], {}], ' m'] : ['concat', ['number-format', ['get', 'ele_ft'], {}], ' ft']
    vec('peak', 'symbol', 'mountain_peak', {
      minzoom: 8, filter: f(['all', ['has', 'name'], ['has', 'ele'], ['<=', ['get', 'rank'], ['step', ['zoom'], 1, 10, 2, 12, 6, 14, 99]]]),
      layout: { 'icon-image': `peak::${theme}`, 'text-field': e(['format', NAME, { 'font-scale': 1 }, '\n', {}, ele, { 'font-scale': 0.85 }]), 'text-font': font('Regular'), 'text-size': 11, 'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.7, 'text-justify': 'auto', 'text-optional': true, 'symbol-sort-key': e(['-', ['*', ['get', 'rank'], 9000], ['get', 'ele']]) },
      paint: text(lightText ? '#f0d3b0' : '#6a3820'),
    })
    vec('airport', 'symbol', 'aerodrome_label', { minzoom: 9, filter: f(['has', 'iata']), layout: { 'icon-image': `poi:transit:${theme}`, 'text-field': e(['get', 'iata']), 'text-font': font('Bold'), 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 1.05], 'text-optional': true }, paint: text(lightText ? '#a9d3ea' : '#2c5f8a') })
    const place = (id: string, c: string, minzoom: number, maxzoom: number, size: Expr, opts: { bold?: boolean; dot?: boolean; caps?: boolean; filter?: unknown; color?: string } = {}) =>
      vec(id, 'symbol', 'place', {
        minzoom, maxzoom, filter: f(['all', cls(...c.split(',')), ...(opts.filter ? [opts.filter] : [])]),
        layout: {
          'text-field': NAME, 'text-font': font(opts.bold ? 'Bold' : 'Regular'), 'text-size': size, 'text-max-width': 8, 'symbol-sort-key': e(['coalesce', ['get', 'rank'], 99]),
          ...(opts.caps ? { 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 } : {}),
          ...(opts.dot ? { 'icon-image': e(['step', ['zoom'], `dot::${theme}`, 9, '']), 'text-anchor': e(['step', ['zoom'], 'left', 9, 'center']), 'text-offset': e(['step', ['zoom'], ['literal', [0.5, 0]], 9, ['literal', [0, 0]]]) } : {}),
        },
        paint: text(opts.color ?? ink),
      })
    place('place-local', 'suburb,neighbourhood,quarter,hamlet,isolated_dwelling', 11.5, 17, zoom(11, 10, 15, 12), { caps: true, color: soft })
    place('place-village', 'village', 10, 16, zoom(10, 10.5, 14, 14))
    place('place-town', 'town', 7.5, 16, zoom(7, 11, 14, 17), { dot: true })
    place('place-state', 'state,province', 4, 8, zoom(4, 9.5, 7, 13), { caps: true, color: soft })
    place('place-city', 'city', 3.2, 15, zoom(3, 10.5, 8, 15, 13, 22), { dot: true, bold: true, filter: ['<=', ['coalesce', ['get', 'rank'], 9], ['step', ['zoom'], 3, 4.5, 5, 5.5, 8, 7, 99]] })
    place('place-country', 'country', 1.4, 7.5, zoom(1, 10, 5, 17), { bold: true, filter: ['<=', ['coalesce', ['get', 'rank'], 9], ['step', ['zoom'], 1, 2.4, 3, 3.6, 99]] })
  }

  return {
    version: 8,
    name: 'Relievo',
    light: { anchor: 'viewport', color: '#ffffff', intensity: 0.22, position: [1.3, 215, 35] },
    projection: { type: 'globe' },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sky: {
      'sky-color': dark ? '#0d1a30' : '#7fb0d4', 'horizon-color': dark ? '#2a3d5a' : '#e6eff2', 'fog-color': dark ? '#1a2840' : '#dce6e8',
      'fog-ground-blend': 0.75, 'horizon-fog-blend': 0.6, 'sky-horizon-blend': 0.7,
      'atmosphere-blend': zoom(0, 0.9, 5, 0.7, 8, 0),
    },
    ...(o.terrain ? { terrain: { source: 'terrain', exaggeration: o.exaggeration } } : {}),
    sources: {
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      // Terrain gets its own source: sharing one with hillshade lowers shading quality.
      terrain: { type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium', tileSize: 512, maxzoom: 12 },
      dem: { type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium', tileSize: 512, maxzoom: 12, attribution: '<a href="https://mapterhorn.com/attribution" target="_blank">© Mapterhorn</a>' },
      bathy: { type: 'raster-dem', tiles: [BATHY_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 7, attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank">Terrain Tiles</a>' },
      contours: { type: 'vector', tiles: [o.contourTiles], maxzoom: 15, minzoom: 10 },
      satellite: { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 14, attribution: '<a href="https://s2maps.eu" target="_blank">Sentinel-2 cloudless 2020</a> by EOX (Copernicus data), CC BY-NC-SA' },
      route: { type: 'geojson', data: o.route, lineMetrics: true },
    },
    layers,
  }
}
