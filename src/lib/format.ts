import type { Units } from '../map/style'

export const elevation = (m: number, u: Units) =>
  u === 'metric' ? `${Math.round(m).toLocaleString()} m` : `${Math.round(m * 3.28084).toLocaleString()} ft`

export function length(m: number, u: Units) {
  if (u === 'metric') return m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`
  const mi = m / 1609.344
  return mi < 0.19 ? `${Math.round((m * 3.28084) / 50) * 50} ft` : `${mi.toFixed(mi < 10 ? 1 : 0)} mi`
}
/** Animals per square mile or km², to two digits, since the source is no more exact than that. */
export function density(perKm2: number, u: Units) {
  const n = u === 'metric' ? perKm2 : perKm2 * 2.59
  return n < 1 ? 'under 1' : Number(n.toPrecision(2)).toLocaleString()
}
export const areaUnit = (u: Units) => (u === 'metric' ? 'km²' : 'sq mi')
export const ago = (t: number) => {
  const h = (Date.now() - t) / 36e5
  return h < 1 ? 'in the last hour' : h < 48 ? `${Math.round(h)} hours ago` : `${Math.round(h / 24)} days ago`
}
export const coords = ([lng, lat]: [number, number]) =>
  `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lng).toFixed(5)}° ${lng < 0 ? 'W' : 'E'}`
