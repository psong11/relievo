import { useEffect, useRef, useState } from 'react'
import { elevation } from '../lib/format'
import type { LngLat } from '../lib/geo'
import { elevationAt } from '../map/dem'
import { dems, flyTo, groundView, locate, map, surveyPoint } from '../map/engine'
import { readTheme } from '../map/grids'
import { landStops, rampPosition } from '../map/ramps'
import { get, set, useStore } from '../store'
import { Icon } from './icons'
import { Switch } from './Panel'

const gradient = (stops: [number, string][]) => `linear-gradient(90deg, ${stops.map(([, c]) => c).join(',')})`

export function MapBar() {
  const s = useStore()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    addEventListener('pointerdown', away); addEventListener('keydown', away)
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', away) }
  }, [open])
  return (
    <div className="mapbar" ref={box}>
      <div className="bar">
        <button className="ghost" aria-label={s.dark ? 'Use light theme' : 'Use dark theme'} onClick={() => set({ dark: !s.dark })}><Icon name={s.dark ? 'sun' : 'moon'} /></button>
        <button className="ghost" aria-label="Display settings" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="tune" /></button>
      </div>
      {open && (
        <div className="settings">
          <Switch label="3D terrain" checked={s.terrain} onChange={(terrain) => set({ terrain })} />
          <label className="slider"><span>Height scale <output>{s.exaggeration.toFixed(1)}×</output></span>
            <input type="range" min="1" max="3" step="0.1" value={s.exaggeration} disabled={!s.terrain} onChange={(e) => set({ exaggeration: +e.target.value })} /></label>
          <Switch label="Contour lines" checked={s.contours} onChange={(contours) => set({ contours })} />
          <Switch label="Place names" checked={s.labels} onChange={(labels) => set({ labels })} />
          <Switch label="Use feet and miles" checked={s.units === 'imperial'} onChange={(v) => set({ units: v ? 'imperial' : 'metric' })} />
        </div>
      )}
    </div>
  )
}

export function NavButtons() {
  const needle = useRef<SVGSVGElement>(null)
  const tilt = useRef<HTMLInputElement>(null)
  const [tilted, setTilted] = useState(false)
  useEffect(() => {
    // Written straight to the DOM so rotating the map never re-renders React.
    const turn = () => {
      if (needle.current) needle.current.style.transform = `rotateX(${Math.min(55, map.getPitch())}deg) rotate(${-map.getBearing()}deg)`
      if (tilt.current) tilt.current.value = String(map.getPitch())
      setTilted(map.getPitch() > 5)
    }
    turn()
    map.on('move', turn)
    return () => void map.off('move', turn)
  }, [])
  return (
    <div className="nav">
      <div className="stack">
        <button aria-label="Zoom in" onClick={() => map.zoomIn()}><Icon name="plus" /></button>
        <button aria-label="Zoom out" onClick={() => map.zoomOut()}><Icon name="minus" /></button>
      </div>
      <div className="stack">
        <button aria-label="Face north" onClick={() => map.easeTo({ bearing: 0 })}>
          <svg ref={needle} width="22" height="22" viewBox="0 0 24 24" aria-hidden><path d="M12 2l4 10H8z" fill="var(--accent)" /><path d="M12 22l4-10H8z" fill="currentColor" opacity=".45" /></svg>
        </button>
        <div className="tilt" title="Tilt the camera"><input ref={tilt} type="range" min="0" max="80" defaultValue="0" aria-label="Tilt the camera" onInput={(e) => { map.stop(); map.setPitch(+e.currentTarget.value) }} /></div>
        <button title={tilted ? 'View from above' : 'See the terrain from the ground'} aria-label={tilted ? 'View from above' : 'See the terrain from the ground'} onClick={() => (tilted ? map.easeTo({ pitch: 0 }) : void groundView())}><b>{tilted ? '2D' : '3D'}</b></button>
        <button aria-label="Show the whole globe" onClick={() => flyTo(map.getCenter().toArray() as LngLat, 2.2, { pitch: 0, bearing: 0 })}><Icon name="globe" /></button>
        <button aria-label="My location" onClick={() => void locate().then((p) => { if (p) { flyTo(p.at, 10, { pitch: 45 }); void surveyPoint(p.at) } })}><Icon name="locate" /></button>
      </div>
    </div>
  )
}

/** What is under the pointer: the active map's value, plus elevation. */
export function Readout() {
  const s = useStore(), { ramp, dark, fit, fitRange, units, theme } = s
  const stops = landStops(ramp, dark, fit ? fitRange : null), relief = theme === 'terrain'
  const needle = useRef<HTMLElement>(null), height = useRef<HTMLOutputElement>(null), value = useRef<HTMLElement>(null)
  const latest = useRef(() => {}), at = useRef<LngLat | null>(null)
  const show = useRef((_: number | null) => {})
  show.current = (m) => {
    if (m === null || !height.current) return
    if (needle.current) needle.current.style.left = `${rampPosition(m, stops) * 100}%`
    height.current.textContent = (m < -1 && map.getZoom() < 6.5) || m < -450 ? `${elevation(-m, units)} deep` : elevation(m, units)
  }
  latest.current = () => { if (at.current && value.current) value.current.textContent = readTheme(get(), at.current) ?? (relief || theme === 'satellite' || theme === 'geology' ? 'Elevation' : 'No data here') }
  useEffect(() => {
    let busy = false, next: LngLat | null = null
    const run = async () => {
      if (busy) return
      busy = true
      while (next) { const p = next; next = null; show.current(await elevationAt(dems, p, map.getZoom()).catch(() => null)) }
      busy = false
    }
    // Written straight to the DOM, so moving the pointer never re-renders React.
    const track = (p: LngLat) => { at.current = next = p; latest.current(); void run() }
    const move = (ev: { lngLat: { wrap(): { toArray(): number[] } } }) => { if (!map.isMoving()) track(ev.lngLat.wrap().toArray() as LngLat) }
    const settle = () => track(map.getCenter().toArray() as LngLat), idle = () => latest.current()
    map.on('mousemove', move); map.on('moveend', settle); map.on('idle', idle)
    settle()
    return () => { map.off('mousemove', move); map.off('moveend', settle); map.off('idle', idle) }
  }, [])
  return (
    <div className="legend">
      <div className="readout"><span ref={value}>…</span><output ref={height}>…</output></div>
      {relief && <><div className="ramp" style={{ background: gradient(stops) }}><i ref={needle} /></div><div className="ticks">{[0, 3, 6, 9].map((i) => <span key={i}>{elevation(stops[i][0], units)}</span>)}</div></>}
    </div>
  )
}
