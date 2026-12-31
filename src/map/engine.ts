import {
  AttributionControl, Map as MapLibre, Marker, ScaleControl, addProtocol, setWorkerUrl,
  type MapGeoJSONFeature,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import mlcontour from 'maplibre-contour'
import 'maplibre-gl/dist/maplibre-gl.css'
import { getEvents, getPorts, getQuakes, getVolcanoes, reverse, type Place } from '../lib/api'
import { distance, type LngLat } from '../lib/geo'
import { get, set, toast, useStore, type Feature, type State } from '../store'
import { elevationAt, elevationRange, type Dems } from './dem'
import { gridTile } from './grids'
import { drawIcon } from './icons'
import { BATHY_URL, DEM_URL, buildStyle } from './style'

setWorkerUrl(workerUrl)

const land = new mlcontour.DemSource({ url: DEM_URL, encoding: 'terrarium', maxzoom: 12, worker: true, cacheSize: 60, id: 'dem' })
const globe = new mlcontour.DemSource({ url: BATHY_URL, encoding: 'terrarium', maxzoom: 7, worker: true, cacheSize: 30, id: 'bathy' })
land.setupMaplibre({ addProtocol } as Parameters<typeof land.setupMaplibre>[0])
addProtocol('grid', async (r) => ({ data: await gridTile(r.url) }))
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
let ports: GeoJSON.FeatureCollection | null = null
let hazards: { quakes: GeoJSON.FeatureCollection; events: GeoJSON.FeatureCollection; volcanoes: GeoJSON.FeatureCollection } | null = null

const styleFor = (s: State) =>
  buildStyle({ ...s, fit: s.fit ? s.fitRange : null, ports: s.ports ? ports : null, hazards: s.hazards ? hazards : null, contourTiles: contourTiles(s.units) })

/** Overlay data loads the first time its switch is turned on. */
async function loadOverlays() {
  const s = get()
  if (s.ports && !ports) {
    try { ports = await getPorts(); restyle() } catch { set({ ports: false }); toast('Port data isn’t responding. Try again in a minute.') }
  }
  if (s.hazards && !hazards) {
    let missing = 0
    const or = (p: Promise<GeoJSON.FeatureCollection>) => p.catch(() => (missing++, EMPTY))
    const [quakes, events, volcanoes] = await Promise.all([or(getQuakes()), or(getEvents()), or(getVolcanoes())])
    hazards = { quakes, events, volcanoes }
    if (missing) toast('Some live hazard feeds aren’t responding, so this may be incomplete.')
    restyle()
  }
}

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

export function flyTo(at: LngLat, zoom: number, extra: { pitch?: number; bearing?: number; duration?: number; offset?: [number, number] } = {}) {
  map.flyTo({ center: at, zoom, offset: offset(), speed: 1.7, curve: 1.5, maxDuration: 4500, ...extra, ...(calm.matches ? { duration: 0 } : {}) })
}

/** The most rugged land near a point, so a low view has something to show. */
async function ruggedNear([lng, lat]: LngLat, reach: number): Promise<LngLat> {
  const height = (x: number, y: number) => elevationAt(dems, [((x + 540) % 360) - 180, Math.max(-60, Math.min(80, y))], 6)
  const steps = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1], gap = reach / 16
  const spots = await Promise.all(steps.flatMap((i) => steps.map(async (j) => {
    const x = lng + i * reach, y = lat + j * reach
    const around = await Promise.all([height(x, y), height(x + gap, y), height(x - gap, y), height(x, y + gap), height(x, y - gap)])
    // Favor nearer spots, and skip the sea.
    const relief = Math.min(...around) <= 0 ? 0 : (Math.max(...around) - Math.min(...around)) * (1 - 0.35 * Math.hypot(i, j))
    return { at: [x, y] as LngLat, relief }
  })))
  const best = spots.reduce((p, q) => (q.relief > p.relief ? q : p))
  return best.relief > 150 ? best.at : [lng, lat]
}

/** Low, slanted view across the land. From far out the ground looks flat at any angle, so it also moves in close. */
export async function groundView() {
  const { terrain, site, feature } = get(), pinned = site?.at ?? feature?.at, zoom = map.getZoom(), here = map.getCenter().wrap().toArray() as LngLat
  if (!terrain) set({ terrain: true })
  toast(matchMedia('(pointer: coarse)').matches ? 'Drag to travel. Slide two fingers up or down to tilt.' : 'Drag to travel. Right-drag to look around.')
  if (zoom >= 9) return flyTo(here, zoom, { pitch: 72, offset: [0, 0] })
  const wait = new Promise<LngLat>((r) => setTimeout(r, 1500, here)) // never hold the button up for slow tiles
  const at = pinned ?? await Promise.race([ruggedNear(here, Math.min(5, 400 / 2 ** zoom)).catch(() => here), wait])
  flyTo(at, 10.5, { pitch: 72 })
}

const pin = (kind: string) => {
  const el = document.createElement('div')
  el.className = `pin pin-${kind}`
  return el
}
const markers: Record<string, Marker | undefined> = {}
export function mark(kind: 'place' | 'me', at: LngLat | null) {
  if (!at) { markers[kind]?.remove(); markers[kind] = undefined; return }
  markers[kind] ??= new Marker({ element: pin(kind), anchor: kind === 'place' ? 'bottom' : 'center' }).setLngLat(at).addTo(map)
  markers[kind].setLngLat(at)
}

// ---------- places ----------

export function openSite(p: Place, move = true) {
  set({ site: p, feature: null, recent: p.kind === 'pin' ? get().recent : [p, ...get().recent.filter((r) => r.id !== p.id)].slice(0, 6) })
  if (!move) return
  const x = p.extent
  if (x && distance([x[0], x[1]], [x[2], x[3]]) > 1500) {
    const cam = map.cameraForBounds(x, { padding: 40 })
    if (cam?.zoom !== undefined) return flyTo(p.at, Math.min(cam.zoom, 11), { pitch: cam.zoom > 8 ? 45 : 0 })
  }
  flyTo(p.at, p.kind === 'peak' ? 12 : 10, { pitch: 45 })
}

/** Report on any point: shows at once, then takes the name of the nearest place. */
export async function surveyPoint(at: LngLat) {
  const id = `pin${at}`
  openSite({ id, name: 'This spot', detail: '', kind: 'pin', at }, false)
  const near = await reverse(at).catch(() => null)
  if (get().site?.id !== id) return
  if (near) set({ site: { ...get().site!, name: near.town, detail: near.region } })
  else set({ site: { ...get().site!, name: 'Unnamed place' } })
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
  if (!s.fit || s.theme !== 'terrain') return
  if (map.getZoom() < 6) return void (s.fitRange && set({ fitRange: null }))
  const b = map.getBounds()
  const r = await elevationRange(dems, [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], map.getZoom()).catch(() => null)
  const cur = get().fitRange
  // Ignore tiny shifts so the colours stay steady while panning.
  if (r && (!cur || Math.abs(r[0] - cur[0]) + Math.abs(r[1] - cur[1]) > (cur[1] - cur[0]) * 0.12)) set({ fitRange: r })
}

const PLACES = ['peak', 'place-city', 'place-town', 'place-village']
const FEATURES = ['event', 'volcano', 'strait', 'port', 'quake']

const placeFrom = (ft: MapGeoJSONFeature): Place => ({
  id: `f${ft.id}`, name: ft.properties['name:en'] ?? ft.properties.name_en ?? ft.properties.name, detail: '',
  kind: ft.sourceLayer === 'mountain_peak' ? 'peak' : String(ft.properties.class ?? ''), at: (ft.geometry as GeoJSON.Point).coordinates as LngLat,
})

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

  const present = (ids: string[]) => ids.filter((id) => map.getLayer(id))
  map.on('click', (ev) => {
    const { x, y } = ev.point
    const hit = map.queryRenderedFeatures([[x - 4, y - 4], [x + 4, y + 4]], { layers: present(FEATURES) })[0]
    if (hit) {
      const layer = (hit.properties.layer ?? 'volcano') as Feature['layer']
      return set({ feature: { layer, at: (hit.geometry as GeoJSON.Point).coordinates as LngLat, props: hit.properties }, site: null })
    }
    const place = map.queryRenderedFeatures(ev.point, { layers: present(PLACES) })[0]
    if (place) openSite(placeFrom(place), false)
    else void surveyPoint(ev.lngLat.wrap().toArray() as LngLat)
  })

  let hover = 0
  map.on('mousemove', (ev) => {
    if (hover) return
    hover = requestAnimationFrame(() => {
      hover = 0
      if (map.isMoving()) return
      map.getCanvas().style.cursor = map.queryRenderedFeatures(ev.point, { layers: present([...FEATURES, ...PLACES]) }).length ? 'pointer' : 'crosshair'
    })
  })
  map.on('moveend', () => void refit())
  map.on('error', (ev) => console.warn('[map]', ev.error?.message))

  const STYLE_KEYS = ['theme', 'food', 'animal', 'crop', 'when', 'soilView', 'riskView', 'safeOnly', 'ports', 'hazards', 'dark', 'ramp', 'fit', 'fitRange', 'terrain', 'exaggeration', 'contours', 'labels', 'units'] as const
  useStore.subscribe((s, p) => {
    if (STYLE_KEYS.some((k) => s[k] !== p[k])) restyle()
    if (s.units !== p.units) scale.setUnit(s.units)
    if (s.fit !== p.fit || s.theme !== p.theme) void refit()
    if (s.ports !== p.ports || s.hazards !== p.hazards) void loadOverlays()
    if (s.site !== p.site || s.feature !== p.feature) mark('place', s.site?.at ?? s.feature?.at ?? null)
  })
  void loadOverlays()
  void refit()
  if (import.meta.env.DEV) Object.assign(window, { map, store: useStore })
}
