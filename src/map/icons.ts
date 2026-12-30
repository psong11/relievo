import type { Map as MapLibre } from 'maplibre-gl'

const R = 2 // drawn at 2x for crisp retina edges
function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w * R
  c.height = h * R
  const g = c.getContext('2d')!
  g.scale(R, R)
  g.lineJoin = 'round'
  return g
}

/** Every icon is drawn on demand, so there is no sprite sheet to download. */
export function drawIcon(map: MapLibre, id: string) {
  const [kind, theme] = id.split(':')
  const dark = theme === 'dark', edge = dark ? '#0f1a2b' : '#ffffff'
  const g = canvas(18, 18)
  const shape = (path: string, fill: string) => {
    const p = new Path2D(path)
    g.strokeStyle = edge; g.lineWidth = 2.4; g.stroke(p)
    g.fillStyle = fill; g.fill(p)
  }
  if (kind === 'peak') shape('M9 4 14 13H4z', dark ? '#f0c08a' : '#7b3f26')
  else if (kind === 'dot') { g.beginPath(); g.arc(9, 9, 2.8, 0, 7); g.strokeStyle = edge; g.lineWidth = 2.4; g.stroke(); g.fillStyle = dark ? '#fff' : '#1c2733'; g.fill() }
  else if (kind === 'volcano') shape('M6.8 5.500h4.400L15.500 14h-13z', '#a3271f')
  else if (kind === 'wildfires') shape('M9 2.500c.5 3 4.500 4.500 4.500 8.500a4.500 4.500 0 0 1-9 0c0-2 1-3 1.800-4 .2 1.200.8 1.800 1.400 2C7.500 7 8 4.500 9 2.500z', '#e2661a')
  else if (kind === 'severeStorms') shape('M9 5.500a3.500 3.500 0 1 0 3.500 3.500c0-3-2-5.500-6-6 1 .8 1.500 1.500 1.700 2.500zM9 12.500a3.500 3.500 0 0 0 3.500-3.500M9 12.500c0 1 .8 2 2 2.700-3.500-.2-5.500-3-5.500-6.200', '#4a62a8')
  else if (kind === 'event') shape('M9 3.500 14.500 9 9 14.500 3.500 9z', '#7b5a9a')
  else if (kind === 'strait') shape('M9 3 15 9 9 15 3 9z', '#0f3f66')
  else return
  if (!map.hasImage(id)) map.addImage(id, g.getImageData(0, 0, g.canvas.width, g.canvas.height), { pixelRatio: R })
}
