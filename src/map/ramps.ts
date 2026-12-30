import type { ExpressionSpecification } from 'maplibre-gl'

export type RampId = 'atlas' | 'ember' | 'spectrum' | 'mono'
type Stop = [metres: number, hex: string]

export const RAMPS: Record<RampId, { name: string; land: Stop[]; sea: Stop[] }> = {
  atlas: {
    name: 'Atlas',
    land: [[0, '#6fa77c'], [150, '#93bd84'], [400, '#c2d18f'], [800, '#ead994'], [1400, '#e8b871'], [2200, '#cf8a55'], [3200, '#a9664c'], [4300, '#a58a86'], [5400, '#e4dfe0'], [7500, '#ffffff']],
    sea: [[-10000, '#0a2748'], [-6000, '#123f6b'], [-4000, '#1f5f8f'], [-2000, '#3f87b0'], [-200, '#7db9cf'], [-1, '#a3d2da']],
  },
  ember: {
    name: 'Ember',
    land: [[0, '#2f1743'], [150, '#4d1d56'], [400, '#762562'], [800, '#a13160'], [1400, '#c94a53'], [2200, '#e56f45'], [3200, '#f39b49'], [4300, '#f8c56b'], [5400, '#fbe6a5'], [7500, '#fffbe6']],
    sea: [[-10000, '#05070f'], [-6000, '#0a1020'], [-4000, '#101a30'], [-2000, '#182743'], [-200, '#243a5a'], [-1, '#2f4a6b']],
  },
  spectrum: {
    name: 'Spectrum',
    land: [[0, '#2f7f8f'], [150, '#2f9e87'], [400, '#5cba6d'], [800, '#a5cf53'], [1400, '#efd94b'], [2200, '#f6a93b'], [3200, '#ea6a35'], [4300, '#c93a49'], [5400, '#93327a'], [7500, '#f0d9ee']],
    sea: [[-10000, '#141432'], [-6000, '#1c2150'], [-4000, '#26356f'], [-2000, '#34528f'], [-200, '#4a76ab'], [-1, '#6595bd']],
  },
  mono: {
    name: 'Stone',
    land: [[0, '#b9bdb4'], [150, '#c3c5bc'], [400, '#cdcdc3'], [800, '#d6d4c9'], [1400, '#dfdbd0'], [2200, '#e7e2d8'], [3200, '#eeeae2'], [4300, '#f4f1eb'], [5400, '#f9f7f3'], [7500, '#ffffff']],
    sea: [[-10000, '#56656d'], [-6000, '#64747c'], [-4000, '#73848c'], [-2000, '#84959c'], [-200, '#98a8ad'], [-1, '#a8b6ba']],
  },
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export const mix = (a: string, b: string, t: number) => {
  const A = rgb(a), B = rgb(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const tone = (hex: string, dark: boolean) => (dark ? mix(hex, '#0b1524', 0.33) : hex)

export type Range = [min: number, max: number]
export const FULL_RANGE: Range = [0, 7500]

/** Land stops, optionally stretched over the elevations currently in view. */
export function landStops(id: RampId, dark: boolean, fit: Range | null): Stop[] {
  const land = RAMPS[id].land
  return land.map(([m, c], i) => [
    fit ? fit[0] + ((fit[1] - fit[0]) * i) / (land.length - 1) : m,
    tone(c, dark),
  ])
}
const seaStops = (id: RampId, dark: boolean): Stop[] => RAMPS[id].sea.map(([m, c]) => [m, tone(c, dark)])

const expr = (stops: Stop[]) =>
  ['interpolate', ['linear'], ['elevation'], ...stops.flat()] as unknown as ExpressionSpecification

export const landExpr = (id: RampId, dark: boolean, fit: Range | null) => expr(landStops(id, dark, fit))
export const globeExpr = (id: RampId, dark: boolean) => expr([...seaStops(id, dark), ...landStops(id, dark, null)])
export const waterColor = (id: RampId, dark: boolean) => tone(RAMPS[id].sea[4][1], dark)

/** Position (0..1) of an elevation along the evenly spaced legend. */
export function rampPosition(m: number, stops: Stop[]) {
  const n = stops.length - 1
  if (m <= stops[0][0]) return 0
  for (let i = 0; i < n; i++) {
    const [a] = stops[i], [b] = stops[i + 1]
    if (m <= b) return (i + (m - a) / (b - a)) / n
  }
  return 1
}
