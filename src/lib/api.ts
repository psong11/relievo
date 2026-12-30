import type { LngLat } from './geo'

export interface Place {
  id: string
  name: string
  detail: string
  kind: string
  at: LngLat
  extent?: [number, number, number, number]
  osm?: string // e.g. N123, used to look up opening hours and so on
}

const cache = new Map<string, unknown>()
async function getJSON<T>(url: string, signal?: AbortSignal): Promise<T> {
  if (cache.has(url)) return cache.get(url) as T
  const timeout = AbortSignal.timeout(15000)
  const res = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`)
  const json = await res.json()
  if (cache.size > 200) cache.delete(cache.keys().next().value!)
  cache.set(url, json)
  return json
}

interface PhotonFeature {
  properties: Record<string, string | undefined> & { osm_id: number; extent?: number[] }
  geometry: { coordinates: LngLat }
}
function toPlace({ properties: p, geometry }: PhotonFeature): Place {
  const street = [p.housenumber, p.street].filter(Boolean).join(' ')
  const name = p.name || street || p.city || p.county || p.state || p.country || 'Unnamed place'
  const detail = [...new Set([street, p.district, p.city, p.state, p.country])].filter((x) => x && x !== name).join(', ')
  const x = p.extent
  return {
    id: `${p.osm_type}${p.osm_id}`, osm: `${p.osm_type}${p.osm_id}`, name, detail,
    kind: (p.osm_value === 'yes' ? p.osm_key : p.osm_value)?.replaceAll('_', ' ') ?? '',
    at: geometry.coordinates,
    extent: x ? [x[0], x[3], x[2], x[1]] : undefined,
  }
}

export async function searchPlaces(q: string, near: LngLat, zoom: number, signal?: AbortSignal): Promise<Place[]> {
  const u = new URL('https://photon.komoot.io/api/')
  u.searchParams.set('q', q)
  u.searchParams.set('limit', '7')
  u.searchParams.set('lang', 'en')
  if (zoom > 5) {
    u.searchParams.set('lon', near[0].toFixed(1))
    u.searchParams.set('lat', near[1].toFixed(1))
    u.searchParams.set('zoom', String(Math.round(zoom)))
  }
  const r = await getJSON<{ features: PhotonFeature[] }>(u.href, signal)
  const seen = new Set<string>()
  return r.features.map(toPlace).filter((p) => {
    const k = p.name + p.detail
    if (seen.has(k) || seen.has(p.id)) return false
    return seen.add(k).add(p.id)
  })
}

export async function reverse([lng, lat]: LngLat): Promise<Place | null> {
  const r = await getJSON<{ features: PhotonFeature[] }>(`https://photon.komoot.io/reverse?lon=${lng.toFixed(5)}&lat=${lat.toFixed(5)}&lang=en`)
  return r.features[0] ? toPlace(r.features[0]) : null
}

export interface Extra { hours?: string; phone?: string; website?: string; wikipedia?: string }
export async function placeExtra(osm: string): Promise<Extra> {
  const r = await getJSON<{ extratags?: Record<string, string> }[]>(`https://nominatim.openstreetmap.org/lookup?osm_ids=${osm}&format=jsonv2&extratags=1`)
  const t = r[0]?.extratags ?? {}
  const site = t.website ?? t['contact:website']
  const [lang, ...title] = (t.wikipedia ?? '').split(':')
  return {
    hours: t.opening_hours, phone: t.phone ?? t['contact:phone'],
    website: site && /^https?:\/\//i.test(site) ? site : undefined,
    wikipedia: title.length && /^[a-z-]+$/.test(lang) ? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.join(':'))}` : undefined,
  }
}

export type Mode = 'car' | 'bike' | 'foot'
export interface Step { text: string; turn: string; distance: number; at: LngLat }
export interface Route { distance: number; duration: number; line: LngLat[]; steps: Step[]; via: string }

interface OsrmStep { distance: number; name: string; ref?: string; maneuver: { type: string; modifier?: string; location: LngLat; exit?: number } }
interface OsrmRoute { distance: number; duration: number; geometry: { coordinates: LngLat[] }; legs: { steps: OsrmStep[]; summary: string }[] }

function describe(s: OsrmStep): string {
  const { type, modifier = '', exit } = s.maneuver
  const road = s.name || s.ref || ''
  const on = road ? ` onto ${road}` : ''
  switch (type) {
    case 'depart': return road ? `Start on ${road}` : 'Start'
    case 'arrive': return 'Arrive at your destination'
    case 'roundabout': case 'rotary': return `At the roundabout, take exit ${exit ?? 1}${on}`
    case 'merge': return `Merge${on}`
    case 'on ramp': return `Take the ramp${on}`
    case 'off ramp': return `Take the exit${on}`
    case 'fork': return `Keep ${modifier.replace('slight ', '')}${on}`
    case 'new name': return `Continue${on}`
  }
  if (modifier === 'straight' || !modifier) return `Continue${on}`
  if (modifier === 'uturn') return `Make a U-turn${on}`
  return `${modifier.startsWith('slight') ? 'Bear' : modifier.startsWith('sharp') ? 'Turn sharply' : 'Turn'} ${modifier.split(' ').at(-1)}${on}`
}

export async function getRoutes(mode: Mode, a: LngLat, b: LngLat, signal?: AbortSignal): Promise<Route[]> {
  const profile = { car: 'driving', bike: 'bike', foot: 'foot' }[mode]
  const pts = [a, b].map((p) => p.map((v) => v.toFixed(6)).join(',')).join(';')
  const r = await getJSON<{ code: string; routes: OsrmRoute[] }>(
    `https://routing.openstreetmap.de/routed-${mode}/route/v1/${profile}/${pts}?overview=full&geometries=geojson&steps=true&alternatives=true`, signal)
  if (r.code !== 'Ok' || !r.routes.length) throw new Error('No route found')
  return r.routes.map((x) => ({
    distance: x.distance, duration: x.duration, line: x.geometry.coordinates, via: x.legs[0].summary,
    steps: x.legs.flatMap((l) => l.steps).map((s) => ({
      text: describe(s), distance: s.distance, at: s.maneuver.location,
      turn: s.maneuver.type === 'arrive' ? 'arrive' : s.maneuver.modifier ?? 'straight',
    })),
  }))
}
