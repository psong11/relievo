export type LngLat = [number, number]
const rad = Math.PI / 180

export function distance([x1, y1]: LngLat, [x2, y2]: LngLat) {
  const a = Math.sin(((y2 - y1) * rad) / 2) ** 2 + Math.cos(y1 * rad) * Math.cos(y2 * rad) * Math.sin(((x2 - x1) * rad) / 2) ** 2
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(a)))
}
