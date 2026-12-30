import type { LngLat } from './geo'

export interface Place {
  id: string
  name: string
  detail: string
  kind: string
  at: LngLat
  extent?: [number, number, number, number]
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
    id: `${p.osm_type}${p.osm_id}`, name, detail,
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

/** Nearest town and region for a point. */
export async function reverse([lng, lat]: LngLat): Promise<{ town: string; region: string } | null> {
  const r = await getJSON<{ features: PhotonFeature[] }>(`https://photon.komoot.io/reverse?lon=${lng.toFixed(3)}&lat=${lat.toFixed(3)}&lang=en&radius=30`)
  const p = r.features[0]?.properties
  if (!p) return null
  const town = p.city ?? p.county ?? p.state ?? p.name ?? p.country ?? 'Unnamed place'
  return { town: `Near ${town}`, region: [...new Set([p.state, p.country])].filter((x) => x && x !== town).join(', ') }
}

export interface Rock { name: string; age: string; made: string; years: string }
const REF = /\[?\{?Major:|[{}[\]]/g
/** Bedrock at a point, from the most detailed Macrostrat map that covers it. */
export async function bedrock([lng, lat]: LngLat): Promise<Rock | null> {
  interface Unit { name: string; strat_name: string; lith: string; best_int_name: string; t_age: number; b_age: number }
  const r = await getJSON<{ success: { data: Unit[] } }>(`https://macrostrat.org/api/v2/geologic_units/map?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`)
  const u = r.success.data[0]
  if (!u) return null
  const ma = (x: number) => (x < 0.02 ? 'today' : x < 1 ? `${Math.round(x * 1000)} thousand` : `${x < 10 ? x.toFixed(1) : Math.round(x)} million`)
  return {
    name: u.strat_name || u.name || 'Unnamed unit', age: u.best_int_name,
    made: (u.lith ?? '').replace(REF, '').replace(/,(?=\S)/g, ', ').toLowerCase(),
    years: `${ma(u.b_age)} years ago${u.t_age < u.b_age ? ` to ${ma(u.t_age)}` : ''}`,
  }
}

type Points = GeoJSON.FeatureCollection<GeoJSON.Point>
const once = <T,>(run: () => Promise<T>) => {
  let p: Promise<T> | undefined
  return () => (p ??= run().catch((e) => { p = undefined; throw e }))
}

const PORTWATCH = 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services'
const PORT_FIELDS = 'portname,country,vessel_count_total,vessel_count_container,vessel_count_dry_bulk,vessel_count_general_cargo,vessel_count_RoRo,vessel_count_tanker,industry_top1,industry_top2,industry_top3,share_country_maritime_import,share_country_maritime_export'
/** Read live: IMF's terms do not allow shipping a copy of this dataset with the app. */
export const getPorts = once(async (): Promise<Points> => {
  const page = (service: string, offset: number, kind: string) =>
    getJSON<Points>(`${PORTWATCH}/${service}/FeatureServer/0/query?where=vessel_count_total%3E0&outFields=${PORT_FIELDS}&orderByFields=vessel_count_total+DESC&resultRecordCount=1000&resultOffset=${offset}&outSR=4326&geometryPrecision=3&f=geojson`)
      .then((r) => r.features.map((f) => ({ ...f, properties: { ...f.properties, layer: 'port', kind } })))
  const all = await Promise.all([page('PortWatch_ports_database', 0, 'port'), page('PortWatch_ports_database', 1000, 'port'), page('PortWatch_ports_database', 2000, 'port'), page('PortWatch_chokepoints_database', 0, 'strait')])
  return { type: 'FeatureCollection', features: all.flat() }
})

export const getQuakes = once(async (): Promise<Points> => {
  const r = await getJSON<Points>('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson')
  return { ...r, features: r.features.map((f) => ({ ...f, properties: { layer: 'quake', name: f.properties!.place, mag: f.properties!.mag, time: f.properties!.time, url: f.properties!.url } })) }
})
/** Open wildfires, storms and eruptions from NASA's event tracker. */
export const getEvents = once(async (): Promise<Points> => {
  interface Raw { features: { properties: { title: string; date: string; categories: { id: string; title: string }[]; sources?: { url: string }[] }; geometry: { type: string; coordinates: unknown } }[] }
  const r = await getJSON<Raw>('https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&days=30&limit=400')
  return {
    type: 'FeatureCollection',
    features: r.features.filter((f) => f.geometry?.type === 'Point' && !/^prescribed/i.test(f.properties.title)).map((f) => ({
      type: 'Feature', geometry: f.geometry as GeoJSON.Point,
      properties: { layer: 'event', name: f.properties.title, kind: f.properties.categories[0]?.id, what: f.properties.categories[0]?.title, time: Date.parse(f.properties.date), url: f.properties.sources?.[0]?.url },
    })),
  }
})
export const getVolcanoes = once(() => getJSON<Points>('/data/volcanoes.geojson'))
export const getMeta = once(() => getJSON<{ ecoregions: [string, number][]; cropArea: Record<string, [number, number]> }>('/data/meta.json'))
