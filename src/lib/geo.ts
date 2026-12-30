export type LngLat = [number, number]
const rad = Math.PI / 180

export function distance([x1, y1]: LngLat, [x2, y2]: LngLat) {
  const a = Math.sin(((y2 - y1) * rad) / 2) ** 2 + Math.cos(y1 * rad) * Math.cos(y2 * rad) * Math.sin(((x2 - x1) * rad) / 2) ** 2
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** n evenly spaced points along a line, with their distance from the start. */
export function sampleLine(line: LngLat[], n: number) {
  const cum = [0]
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + distance(line[i - 1], line[i]))
  const total = cum[cum.length - 1]
  let i = 1
  const points = Array.from({ length: n }, (_, k) => {
    const d = (total * k) / (n - 1)
    while (i < line.length - 1 && cum[i] < d) i++
    const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
    const a = line[i - 1], b = line[i]
    return { d, at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as LngLat }
  })
  return { total, points }
}
