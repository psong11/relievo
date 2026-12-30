import type { Map as MapLibre } from 'maplibre-gl'
import { CATEGORIES, type CategoryId } from './categories'

const R = 2 // drawn at 2x for crisp retina edges

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w * R
  c.height = h * R
  const g = c.getContext('2d')!
  g.scale(R, R)
  return g
}

/** Every icon is drawn on demand, so there is no sprite sheet to download. */
export function drawIcon(map: MapLibre, id: string) {
  const [kind, arg, theme] = id.split(':')
  const dark = theme === 'dark'
  let g: CanvasRenderingContext2D | undefined
  if (kind === 'poi' && arg in CATEGORIES) {
    const { color, glyph } = CATEGORIES[arg as CategoryId]
    g = canvas(22, 22)
    g.beginPath()
    g.roundRect(1.5, 1.5, 19, 19, 6)
    g.fillStyle = color
    g.fill()
    g.lineWidth = 1.5
    g.strokeStyle = dark ? '#0f1a2b' : '#ffffff'
    g.stroke()
    g.translate(5, 5)
    g.scale(0.75, 0.75)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 1.7
    g.lineCap = g.lineJoin = 'round'
    g.stroke(new Path2D(glyph))
  } else if (kind === 'peak') {
    g = canvas(12, 11)
    g.beginPath()
    g.moveTo(6, 1.5); g.lineTo(11, 9.5); g.lineTo(1, 9.5); g.closePath()
    g.fillStyle = dark ? '#f0c08a' : '#7b3f26'
    g.strokeStyle = dark ? '#0f1a2b' : '#ffffff'
    g.lineWidth = 1.5
    g.stroke()
    g.fill()
  } else if (kind === 'dot') {
    g = canvas(9, 9)
    g.beginPath()
    g.arc(4.5, 4.5, 2.8, 0, 7)
    g.fillStyle = dark ? '#ffffff' : '#1c2733'
    g.fill()
    g.lineWidth = 1.4
    g.strokeStyle = dark ? '#1c2733' : '#ffffff'
    g.stroke()
  } else if (kind === 'shield') {
    const [network, len] = arg.split('-')
    const w = 12 + Number(len) * 6
    g = canvas(w, 17)
    g.beginPath()
    g.roundRect(1, 1, w - 2, 15, 4)
    g.fillStyle = network === 'motorway' ? '#2c5f8a' : dark ? '#26344a' : '#ffffff'
    g.fill()
    g.lineWidth = 1
    g.strokeStyle = network === 'motorway' ? '#ffffff' : dark ? '#52637d' : '#8b949c'
    g.stroke()
  }
  if (!g || map.hasImage(id)) return
  map.addImage(id, g.getImageData(0, 0, g.canvas.width, g.canvas.height), { pixelRatio: R })
}
