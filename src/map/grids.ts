import type { LngLat } from '../lib/geo'
import { mix } from './ramps'
import { ANIMALS } from './animals'
import { UNSAFE, gridLayer, inkFor, unpacked, type ThemeState } from './themes'

const W = 4320, H = 1728, TOP = 84, NONE = 255, PX = 512
type Grid = Uint8Array

async function unzip(url: string): Promise<Grid> {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`${url} answered ${res.status}`)
  const head = new Uint8Array(await res.arrayBuffer())
  // Some servers label .gz files as already-encoded, and the browser then unzips them for us.
  if (head[0] !== 0x1f || head[1] !== 0x8b) return head
  return new Uint8Array(await new Response(new Blob([head]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

const loading = new Map<string, Promise<Grid>>(), ready = new Map<string, Grid>()
export function loadGrid(name: string) {
  let g = loading.get(name)
  if (g) loading.delete(name)
  else {
    g = unzip(`/data/${name}.bin.gz`).then((a) => { ready.set(name, a); return a })
    g.catch(() => loading.delete(name))
  }
  loading.set(name, g)
  for (const old of loading.keys()) { // each grid is 7.5 MB in memory, so keep the last dozen
    if (loading.size <= 12) break
    loading.delete(old); ready.delete(old)
  }
  return g
}

const cell = ([lng, lat]: LngLat) => {
  const c = Math.floor((lng + 180) * 12), r = Math.floor((TOP - lat) * 12)
  return c >= 0 && c < W && r >= 0 && r < H ? r * W + c : -1
}
/** Text for the active theme at a point, or null over water and while loading. */
export function readTheme(s: ThemeState, p: LngLat): string | null {
  const layer = gridLayer(s), i = cell(p)
  if (!layer || i < 0) return null
  const v = layer.files.map((f) => ready.get(f)?.[i])
  if (v.some((x) => x === undefined || x === NONE)) return null
  if (s.theme === 'crops' && s.safeOnly && (ready.get('risk')?.[i] ?? NONE) !== NONE && ready.get('risk')![i] >= UNSAFE) return 'Hidden: high ecological pressure'
  return layer.read(v.length === 2 ? v[0]! - v[1]! : v[0]!)
}

const pack = (hex: string) => (0xff000000 | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16)) >>> 0

/** 511 colors, one for each value from -255 to 255. */
function palette(s: ThemeState, dark: boolean) {
  const out = new Uint32Array(511), layer = gridLayer(s)!, { classes, ramp } = layer.legend
  for (let v = -255; v < 255; v++) {
    let color: string | undefined
    if (layer.kind === 'class') color = v < 0 ? undefined : classes![layer.index!(v)]?.color
    else {
      const { stops } = ramp!, hi = stops.findIndex(([x]) => v <= x)
      color = hi === 0 ? stops[0][1] : hi < 0 ? stops.at(-1)![1] : mix(stops[hi - 1][1], stops[hi][1], (v - stops[hi - 1][0]) / (stops[hi][0] - stops[hi - 1][0]))
    }
    if (color) out[v + 255] = pack(inkFor(color, dark))
  }
  return out
}

const state = new Map<string, { s: ThemeState; dark: boolean; colors?: Uint32Array }>()
/** Tile URL for the current theme. The state is registered under a short key the tile loader looks up. */
export function gridTiles(s: ThemeState, dark: boolean) {
  const layer = gridLayer(s)
  if (!layer) return null
  const mask = s.theme === 'crops' && s.safeOnly
  const key = [...layer.files, dark ? 'd' : 'l', mask ? 'safe' : 'all'].join('+')
  if (!state.has(key)) state.set(key, { s: { ...s }, dark })
  return { id: key, url: `grid://${key}/{z}/{x}/{y}` }
}

/** Colors one map tile straight from the grids, so switching crop or year needs no server. */
export async function gridTile(url: string): Promise<ImageBitmap> {
  const [key, z, x, y] = url.replace('grid://', '').split('/')
  const entry = state.get(key)!, { s, dark } = entry, layer = gridLayer(s)!
  const masked = key.endsWith('+safe')
  const [a, b, risk] = await Promise.all([loadGrid(layer.files[0]), layer.files[1] ? loadGrid(layer.files[1]) : null, masked ? loadGrid('risk') : null])
  const colors = (entry.colors ??= palette(s, dark)), hidden = pack(dark ? '#2b3445' : '#cfccc4')
  const image = new ImageData(PX, PX), px = new Uint32Array(image.data.buffer)
  const n = 2 ** +z, smooth = layer.kind === 'ramp' && +z >= 4
  const cols = new Float32Array(PX)
  for (let i = 0; i < PX; i++) cols[i] = ((+x + (i + 0.5) / PX) / n) * W
  const at = (r: number, c: number) => { const i = r * W + c, v = a[i]; return v === NONE ? NaN : b ? (b[i] === NONE ? NaN : v - b[i]) : v }
  for (let j = 0; j < PX; j++) {
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (+y + (j + 0.5) / PX)) / n))) * 180) / Math.PI
    const row = (TOP - lat) * 12, r = Math.floor(row)
    if (r < 0 || r >= H) continue
    for (let i = 0; i < PX; i++) {
      const c = Math.floor(cols[i])
      let v = at(r, c)
      if (v !== v) continue
      if (risk && risk[r * W + c] !== NONE && risk[r * W + c] >= UNSAFE) { px[j * PX + i] = hidden; continue }
      if (smooth) {
        const fx = cols[i] - 0.5, fy = row - 0.5, c0 = Math.max(0, Math.floor(fx)), r0 = Math.max(0, Math.floor(fy)), c1 = Math.min(W - 1, c0 + 1), r1 = Math.min(H - 1, r0 + 1)
        const p = at(r0, c0), q = at(r0, c1), t = at(r1, c0), u = at(r1, c1), tx = Math.max(0, fx - c0), ty = Math.max(0, fy - r0)
        const m = (p + (q - p) * tx) * (1 - ty) + (t + (u - t) * tx) * ty
        if (m === m) v = Math.round(m) // any missing neighbor makes this NaN, and the plain cell value stands
      }
      px[j * PX + i] = colors[v + 255]
    }
  }
  return createImageBitmap(image)
}

// ---------- everything known about one point ----------

export interface CropYield { id: number; now: number; fut: number }
export interface Site {
  soil: number | null; ph: number | null; carbon: number | null; clay: number | null
  eco: number | null; nature: number | null; stress: number | null; groundwater: number | null; drought: number | null; flood: number | null; coast: number | null
  risk: number | null; crops: CropYield[]
  /** True when the cell itself is mostly built up or rugged, so crops describe the land around it. */
  around: boolean
}
export interface Grown { cover: number; crops: { id: number; share: number }[] }
const TOP_N = 6
/** What is harvested within about 25 km, or null where the source has nothing to say. */
export async function readGrown(p: LngLat): Promise<Grown | null> {
  const i = cell(p)
  if (i < 0) return null
  const r = Math.floor(i / W), c = i % W, d = await unzip(`/data/grown/${Math.floor(c / SIDE)}-${Math.floor(r / SIDE)}.bin.gz`)
  if (d.length !== (1 + 2 * TOP_N) * SIDE * SIDE) return null
  const raw = (k: number) => d[k * SIDE * SIDE + (r % SIDE) * SIDE + (c % SIDE)]
  return { cover: raw(0), crops: Array.from({ length: TOP_N }, (_, k) => ({ id: raw(1 + 2 * k), share: raw(2 + 2 * k) })).filter((x) => x.share > 0) }
}

/** Animals per km² within about 25 km, in the order of ANIMALS, or null where there is no data. */
export async function readAnimals(p: LngLat): Promise<number[] | null> {
  const i = cell(p)
  if (i < 0) return null
  const r = Math.floor(i / W), c = i % W, d = await unzip(`/data/animals/${Math.floor(c / SIDE)}-${Math.floor(r / SIDE)}.bin.gz`)
  return d.length === ANIMALS.length * SIDE * SIDE ? ANIMALS.map((_, k) => unpacked(d[k * SIDE * SIDE + (r % SIDE) * SIDE + (c % SIDE)])) : null
}

const FIXED = 13, CROPS_N = 23, SIDE = 120
export async function readSite(p: LngLat): Promise<Site | null> {
  const i = cell(p)
  if (i < 0) return null
  const r = Math.floor(i / W), c = i % W
  let d: Grid
  try { d = await unzip(`/data/cells/${Math.floor(c / SIDE)}-${Math.floor(r / SIDE)}.bin.gz`) } catch { return null }
  if (d.length !== (FIXED + 2 * CROPS_N) * SIDE * SIDE) return null // no file: open ocean
  const o = (r % SIDE) * SIDE + (c % SIDE), raw = (k: number) => d[k * SIDE * SIDE + o], v = (k: number) => (raw(k) === NONE ? null : raw(k))
  const eco = raw(4) * 256 + raw(5), scale = (k: number, f: number) => { const x = v(k); return x === null ? null : x * f }
  const top = (o: number) => { let m = 0; for (let k = 0; k < CROPS_N; k++) m = Math.max(m, d[(FIXED + k) * SIDE * SIDE + o]); return m }
  // Cities score near zero because the source leaves out built-up land. Where a cell falls far below its
  // neighbors (25 km out, then up to about 90 km for big metros), use the typical value there and say so.
  const median = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1] ?? 0
  const r0 = r % SIDE, c0 = c % SIDE
  let near: number[] = [], around = false
  for (const reach of v(FIXED) === null ? [] : [3, 6, 10]) {
    near = []
    for (let y = Math.max(0, r0 - reach); y <= Math.min(SIDE - 1, r0 + reach); y++)
      for (let x = Math.max(0, c0 - reach); x <= Math.min(SIDE - 1, c0 + reach); x++) if (d[FIXED * SIDE * SIDE + y * SIDE + x] !== NONE) near.push(y * SIDE + x)
    const typical = median(near.map(top))
    around = typical >= 20 && top(o) < typical / 2
    if (around) break
  }
  const pick = (k: number) => (around ? median(near.map((n) => d[k * SIDE * SIDE + n])) : raw(k))
  const crops = v(FIXED) === null ? [] : Array.from({ length: CROPS_N }, (_, id) => ({ id, now: pick(FIXED + id), fut: pick(FIXED + CROPS_N + id) })).sort((a, b) => b.now - a.now)
  const site = { soil: v(0), ph: scale(1, 0.1), carbon: scale(2, 2), clay: v(3), eco: eco === 65535 ? null : eco, nature: v(6) || null, stress: v(7), groundwater: v(8), drought: v(9), flood: v(10), coast: v(11), risk: v(12), crops, around }
  return site.soil === null && site.eco === null && !crops.length ? null : site
}
