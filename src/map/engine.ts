import {
  AttributionControl, Map as MapLibre, Marker, ScaleControl, addProtocol, setWorkerUrl,
  type ExpressionSpecification, type MapGeoJSONFeature,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import mlcontour from 'maplibre-contour'
import 'maplibre-gl/dist/maplibre-gl.css'
import { getRoutes, reverse, type Place } from '../lib/api'
import { distance, sampleLine, type LngLat } from '../lib/geo'
import { get, set, toast, useStore, type State } from '../store'
import { CATEGORIES, categoryOf } from './categories'
import { elevationAt, elevationRange, type Dems } from './dem'
import { drawIcon } from './icons'
import { BATHY_URL, DEM_URL, buildStyle } from './style'

setWorkerUrl(workerUrl)

const land = new mlcontour.DemSource({ url: DEM_URL, encoding: 'terrarium', maxzoom: 12, worker: true, cacheSize: 60, id: 'dem' })
const globe = new mlcontour.DemSource({ url: BATHY_URL, encoding: 'terrarium', maxzoom: 7, worker: true, cacheSize: 30, id: 'bathy' })
land.setupMaplibre({ addProtocol } as Parameters<typeof land.setupMaplibre>[0])
export const dems: Dems = { land, globe }

const contourTiles = (units: State['units']) =>
  land.contourProtocolUrl({
    multiplier: units === 'metric' ? 1 : 3.28084,
    thresholds: units === 'metric'
      ? { 10: [200, 1000], 11: [100, 500], 12: [50, 250], 13: [20, 100], 15: [10, 50] }
      : { 10: [500, 2500], 11: [400, 2000], 12: [200, 1000], 13: [80, 400], 15: [40, 200] },
    overzoom: 1, elevationKey: 'ele', levelKey: 'level', contourLayer: 'contours',
  })

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }
let routeData = EMPTY
let gradient: ExpressionSpecification | null = null

const styleFor = (s: State) =>
  buildStyle({
    base: s.base, dark: s.dark, ramp: s.ramp, fit: s.fit ? s.fitRange : null, terrain: s.terrain, exaggeration: s.exaggeration,
    contours: s.contours && s.base !== 'streets', buildings: s.buildings, labels: s.labels, units: s.units,
    category: s.category, route: routeData, routeGradient: gradient, contourTiles: contourTiles(s.units),
  })

export let map: MapLibre
let queued = false
/** Coalesce any number of state changes into one style diff per frame. */
function restyle() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    map.setStyle(styleFor(get()), { diff: true })
  })
}

const isWide = () => innerWidth > 760
/** Keep targets centred in the part of the map the panel does not cover. */
const offset = (): [number, number] => (isWide() ? [180, 0] : [0, -innerHeight * 0.18])
const calm = matchMedia('(prefers-reduced-motion: reduce)')

export function flyTo(at: LngLat, zoom: number, extra: { pitch?: number; bearing?: number; duration?: number } = {}) {
  map.flyTo({ center: at, zoom, offset: offset(), speed: 1.7, curve: 1.5, maxDuration: 4500, ...extra, ...(calm.matches ? { duration: 0 } : {}) })
}

const pin = (kind: string) => {
  const el = document.createElement('div')
  el.className = `pin pin-${kind}`
  return el
}
const markers: Record<string, Marker | undefined> = {}
export function mark(kind: 'place' | 'from' | 'to' | 'me' | 'probe', at: LngLat | null) {
  if (!at) { markers[kind]?.remove(); markers[kind] = undefined; return }
  markers[kind] ??= new Marker({ element: pin(kind), anchor: kind === 'place' || kind === 'to' ? 'bottom' : 'center' }).setLngLat(at).addTo(map)
  markers[kind].setLngLat(at)
}

// ---------- places ----------

export function openPlace(p: Place, move = true) {
  set({ place: p, panel: 'place', category: null, recent: [p, ...get().recent.filter((r) => r.id !== p.id)].slice(0, 6) })
  if (!move) return
  const x = p.extent
  if (x && distance([x[0], x[1]], [x[2], x[3]]) > 1500) {
    const cam = map.cameraForBounds(x, { padding: 40 })
    if (cam?.zoom !== undefined) return flyTo(p.at, Math.min(cam.zoom, 15), { pitch: cam.zoom > 8 ? 50 : 0 })
  }
  flyTo(p.at, Math.max(map.getZoom(), p.kind === 'peak' ? 12.5 : 15), { pitch: 50 })
}

const featurePlace = (ft: MapGeoJSONFeature): Place => {
  const p = ft.properties
  const osmType = ['', 'N', 'W', 'R'][Number(ft.id) % 10]
  const cat = categoryOf(p.class)
  return {
    id: `f${ft.id}`, name: p['name:en'] ?? p.name_en ?? p.name, detail: '',
    kind: ft.sourceLayer === 'mountain_peak' ? 'peak' : (cat && p.subclass ? String(p.subclass) : String(p.class ?? '')).replaceAll('_', ' '),
    at: (ft.geometry as GeoJSON.Point).coordinates as LngLat,
    osm: ft.sourceLayer === 'poi' && osmType ? osmType + Math.floor(Number(ft.id) / 10) : undefined,
  }
}

export async function dropPin(at: LngLat) {
  const id = `pin${at}`
  openPlace({ id, name: 'Dropped pin', detail: '', kind: 'pin', at }, false)
  const near = await reverse(at).catch(() => null)
  if (near && get().place?.id === id) set({ place: { ...get().place!, detail: [near.name, near.detail].filter(Boolean).join(', ') } })
}

let nearbyJob = 0
export function showNearby(category: NonNullable<State['category']>) {
  set({ category, panel: 'nearby', nearby: [], place: null })
  if (map.getZoom() < 13.5) map.easeTo({ zoom: 14, duration: calm.matches ? 0 : 900 })
  collectNearby()
}
/** POIs already in the loaded vector tiles: no extra request, so results are instant. */
function collectNearby() {
  const job = ++nearbyJob
  map.once('idle', () => {
    const { category, panel } = get()
    if (job !== nearbyJob || !category || panel !== 'nearby') return
    const c = map.getCenter().toArray() as LngLat, bounds = map.getBounds(), seen = new Set<string>()
    const classes = CATEGORIES[category].classes
    set({
      nearby: map.querySourceFeatures('omt', { sourceLayer: 'poi' })
        .filter((x) => x.properties.name && classes.includes(x.properties.class))
        .map((x) => featurePlace(x as MapGeoJSONFeature))
        .filter((p) => bounds.contains(p.at) && !seen.has(p.id) && seen.add(p.id))
        .sort((a, b) => distance(c, a.at) - distance(c, b.at)).slice(0, 60),
    })
  })
  map.triggerRepaint()
}

// ---------- directions ----------

let routeJob: AbortController | undefined
async function route() {
  routeJob?.abort()
  const { from, to, mode } = get()
  set({ routes: [], active: 0, profile: null, routeState: from && to ? 'loading' : 'idle' })
  if (!from || !to) return
  const job = (routeJob = new AbortController())
  try {
    const routes = await getRoutes(mode, from.at, to.at, job.signal)
    if (job.signal.aborted) return
    set({ routes, routeState: 'idle' })
    const xs = routes[0].line.map((p) => p[0]), ys = routes[0].line.map((p) => p[1])
    map.fitBounds([reduce(xs, Math.min), reduce(ys, Math.min), reduce(xs, Math.max), reduce(ys, Math.max)], {
      padding: isWide() ? { left: 430, right: 90, top: 80, bottom: 90 } : { left: 40, right: 40, top: 60, bottom: innerHeight * 0.5 },
      pitch: 35, maxZoom: 16, duration: calm.matches ? 0 : 1200,
    })
  } catch {
    if (!job.signal.aborted) set({ routeState: 'error' })
  }
}
const reduce = (v: number[], fn: (a: number, b: number) => number) => v.reduce((a, b) => fn(a, b))

export const gradeColor = (g: number) => {
  const a = Math.abs(g)
  return a < 0.03 ? '#3f9b6c' : a < 0.06 ? '#d9b02f' : a < 0.1 ? '#e67a2e' : '#c4302b'
}

async function buildProfile() {
  const { routes, active } = get()
  const r = routes[active]
  if (!r) return
  const n = Math.max(24, Math.min(180, Math.round(r.distance / 60)))
  const { total, points } = sampleLine(r.line, n)
  const zoom = total > 400_000 ? 7 : total > 80_000 ? 9 : total > 15_000 ? 11 : 12
  const raw = await Promise.all(points.map((p) => elevationAt(dems, p.at, zoom))).catch(() => null)
  if (!raw || get().routes[get().active] !== r) return
  // A short moving average keeps bridges and DEM noise from reading as cliffs.
  const ele = raw.map((_, i) => { const w = raw.slice(Math.max(0, i - 2), i + 3); return w.reduce((a, b) => a + b) / w.length })
  let up = 0, down = 0
  for (let i = 1; i < n; i++) { const d = ele[i] - ele[i - 1]; if (d > 0) up += d; else down -= d }
  const stops: (string | number)[] = []
  for (let i = 1; i < n; i++) stops.push((i - 0.5) / (n - 1), gradeColor((ele[i] - ele[i - 1]) / (points[i].d - points[i - 1].d || 1)))
  gradient = ['interpolate', ['linear'], ['line-progress'], ...stops] as unknown as ExpressionSpecification
  set({ profile: { d: points.map((p) => p.d), at: points.map((p) => p.at), ele, up, down, total } })
  restyle()
}

function drawRoutes() {
  const { routes, active } = get()
  gradient = null
  routeData = routes.length
    ? { type: 'FeatureCollection', features: routes.map((r, i) => ({ type: 'Feature', properties: { active: i === active, index: i }, geometry: { type: 'LineString', coordinates: r.line } })) }
    : EMPTY
  restyle()
  void buildProfile()
}

// ---------- location ----------

export function locate(): Promise<Place | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) { toast('This browser cannot share a location'); return resolve(null) }
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        const at: LngLat = [c.longitude, c.latitude]
        mark('me', at)
        resolve({ id: 'me', name: 'My location', detail: '', kind: 'location', at })
      },
      (err) => { toast(err.code === 1 ? 'Location is blocked. Allow it in your browser to use this.' : 'Could not find your location'); resolve(null) },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  })
}

// ---------- setup ----------

async function refit() {
  const s = get()
  if (!s.fit || s.base !== 'relief') return
  if (map.getZoom() < 6) return void (s.fitRange && set({ fitRange: null }))
  const b = map.getBounds()
  const r = await elevationRange(dems, [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], map.getZoom()).catch(() => null)
  const cur = get().fitRange
  // Ignore tiny shifts so the colours stay steady while panning.
  if (r && (!cur || Math.abs(r[0] - cur[0]) + Math.abs(r[1] - cur[1]) > (cur[1] - cur[0]) * 0.12)) set({ fitRange: r })
}

const CLICKABLE = ['poi', 'peak', 'place-city', 'place-town', 'place-village', 'place-country', 'place-state', 'airport']

export function initMap(container: HTMLElement) {
  map = new MapLibre({
    container, style: styleFor(get()), hash: 'map', center: [-104, 38], zoom: 2.5, maxPitch: 80, maxZoom: 19.5,
    attributionControl: false, fadeDuration: 120, cancelPendingTileRequestsWhileZooming: true, canvasContextAttributes: { antialias: devicePixelRatio < 2 },
    pixelRatio: Math.min(devicePixelRatio, 2),
  })
  map.addControl(new AttributionControl({ compact: true }), 'bottom-right')
  // Phones start with the credits folded behind the (i) button; wide screens show them in full.
  if (!isWide()) map.once('idle', () => {
    const credits = container.querySelector('.maplibregl-ctrl-attrib')
    credits?.classList.remove('maplibregl-compact-show')
    credits?.removeAttribute('open')
  })
  const scale = new ScaleControl({ unit: get().units, maxWidth: 90 })
  map.addControl(scale, 'bottom-right')
  map.setMissingStyleImageResolver((id) => drawIcon(map, id))

  const present = () => CLICKABLE.filter((id) => map.getLayer(id))
  map.on('click', (ev) => {
    const routeHit = map.getLayer('route-alt') && map.queryRenderedFeatures(ev.point, { layers: ['route-alt'] })[0]
    if (routeHit) return set({ active: routeHit.properties.index })
    const hit = map.queryRenderedFeatures(ev.point, { layers: present() })[0]
    if (hit) openPlace(featurePlace(hit), false)
    else if (get().panel === 'place') set({ panel: 'home', place: null })
  })
  map.on('contextmenu', (ev) => void dropPin(ev.lngLat.wrap().toArray() as LngLat))
  // Long press is the touch equivalent of a right click.
  let press = 0
  map.on('touchstart', (ev) => {
    clearTimeout(press)
    if (ev.points.length === 1) press = window.setTimeout(() => void dropPin(ev.lngLat.wrap().toArray() as LngLat), 550)
  })
  for (const t of ['touchend', 'touchmove', 'touchcancel'] as const) map.on(t, () => clearTimeout(press))

  let hover = 0
  map.on('mousemove', (ev) => {
    if (hover) return
    hover = requestAnimationFrame(() => {
      hover = 0
      if (map.isMoving()) return
      map.getCanvas().style.cursor = map.queryRenderedFeatures(ev.point, { layers: present() }).length ? 'pointer' : ''
    })
  })
  map.on('moveend', () => { void refit(); if (get().panel === 'nearby') collectNearby() })
  map.on('error', (ev) => console.warn('[map]', ev.error?.message))

  const STYLE_KEYS = ['base', 'dark', 'ramp', 'fit', 'fitRange', 'terrain', 'exaggeration', 'contours', 'buildings', 'labels', 'units', 'category'] as const
  useStore.subscribe((s, p) => {
    if (STYLE_KEYS.some((k) => s[k] !== p[k])) restyle()
    if (s.units !== p.units) scale.setUnit(s.units)
    if (s.fit !== p.fit || s.base !== p.base) void refit()
    if (s.panel !== p.panel && s.panel !== 'nearby' && s.category) set({ category: null })
    if (s.place !== p.place || s.panel !== p.panel) mark('place', s.panel === 'place' ? s.place?.at ?? null : null)
    if (s.from !== p.from || s.to !== p.to || s.mode !== p.mode) {
      mark('from', s.from?.at ?? null)
      mark('to', s.to?.at ?? null)
      void route()
    }
    if (s.routes !== p.routes || s.active !== p.active) drawRoutes()
  })
  void refit()
  if (import.meta.env.DEV) Object.assign(window, { map, store: useStore })
}
