import type { Units } from '../map/style'

export const elevation = (m: number, u: Units) =>
  u === 'metric' ? `${Math.round(m).toLocaleString()} m` : `${Math.round(m * 3.28084).toLocaleString()} ft`

export function length(m: number, u: Units) {
  if (u === 'metric') return m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`
  const mi = m / 1609.344
  return mi < 0.19 ? `${Math.round((m * 3.28084) / 50) * 50} ft` : `${mi.toFixed(mi < 10 ? 1 : 0)} mi`
}
export function duration(s: number) {
  const min = Math.max(1, Math.round(s / 60)), h = Math.floor(min / 60)
  return h ? `${h} hr ${min % 60} min` : `${min} min`
}
export const coords = ([lng, lat]: [number, number]) =>
  `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lng).toFixed(5)}° ${lng < 0 ? 'W' : 'E'}`
