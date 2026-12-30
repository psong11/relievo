import type mlcontour from 'maplibre-contour'
import type { LngLat } from '../lib/geo'

type DemSource = InstanceType<typeof mlcontour.DemSource>
export interface Dems { land: DemSource; globe: DemSource }
type Tile = { width: number; height: number; data: Float32Array }

const cache = new Map<string, Promise<Tile>>()
function tile(dems: Dems, src: keyof Dems, z: number, x: number, y: number) {
  const key = `${src}/${z}/${x}/${y}`
  let t = cache.get(key)
  if (t) cache.delete(key)
  else {
    t = dems[src].getDemTile(z, x, y)
    t.catch(() => cache.delete(key))
  }
  cache.set(key, t) // re-insert: Map order doubles as LRU order
  if (cache.size > 40) cache.delete(cache.keys().next().value!)
  return t
}

const project = ([lng, lat]: LngLat, z: number) => {
  const n = 2 ** z, s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180)
  return [((((lng + 180) / 360) % 1) + 1) % 1 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]
}

export const elevationAt = (dems: Dems, p: LngLat, zoom: number): Promise<number> =>
  zoom < 6.5 ? read(dems, 'globe', p, zoom)
    // The land set leaves out some open-ocean tiles; the global set covers those.
    : read(dems, 'land', p, zoom).catch(() => read(dems, 'globe', p, zoom))

async function read(dems: Dems, src: keyof Dems, p: LngLat, zoom: number): Promise<number> {
  const z = src === 'globe' ? Math.min(7, Math.max(0, Math.round(zoom) + 1)) : Math.min(12, Math.floor(zoom))
  const [x, y] = project(p, z)
  const t = await tile(dems, src, z, Math.floor(x), Math.floor(y))
  const px = Math.min(t.width - 1, Math.floor((x % 1) * t.width)), py = Math.min(t.height - 1, Math.floor((y % 1) * t.height))
  return t.data[py * t.width + px]
}

/** 2nd to 98th percentile elevation inside a bounding box. */
export async function elevationRange(dems: Dems, [w, s, e, n]: [number, number, number, number], zoom: number): Promise<[number, number]> {
  const z = Math.max(0, Math.min(11, Math.floor(zoom) - 1))
  const [x0, y0] = project([w, n], z), [x1, y1] = project([e, s], z)
  const jobs: Promise<number[]>[] = []
  for (let x = Math.floor(x0); x <= Math.floor(x1) && jobs.length < 12; x++)
    for (let y = Math.floor(y0); y <= Math.floor(y1) && jobs.length < 12; y++)
      jobs.push(tile(dems, 'land', z, x, y).then((t) => {
        const out: number[] = []
        for (let j = 4; j < t.height; j += 12) for (let i = 4; i < t.width; i += 12) {
          const gx = x + i / t.width, gy = y + j / t.height
          const m = t.data[j * t.width + i]
          // Open water is stored as exactly 0 and would swamp the range on a coast.
          if (m !== 0 && gx >= x0 && gx <= x1 && gy >= y0 && gy <= y1) out.push(m)
        }
        return out
      }).catch(() => []))
  const all = (await Promise.all(jobs)).flat().sort((a, b) => a - b)
  if (!all.length) return [0, 1000]
  const lo = all[Math.floor(all.length * 0.02)], hi = all[Math.floor(all.length * 0.98)]
  return [Math.floor(lo), Math.max(Math.ceil(hi), Math.floor(lo) + 40)]
}
