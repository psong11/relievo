import { useEffect, useRef, useState } from 'react'
import { elevation } from '../lib/format'
import type { LngLat } from '../lib/geo'
import { elevationAt } from '../map/dem'
import { dems, flyTo, locate, map } from '../map/engine'
import { RAMPS, landStops, rampPosition, type RampId } from '../map/ramps'
import type { Base } from '../map/style'
import { set, useStore } from '../store'
import { Icon } from './icons'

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
  const toggle = (key: 'terrain' | 'contours' | 'buildings' | 'labels' | 'fit', label: string, off = false) => (
    <label className="toggle" aria-disabled={off}><span>{label}</span><input type="checkbox" role="switch" checked={s[key]} disabled={off} onChange={(e) => set({ [key]: e.target.checked })} /></label>
  )
  return (
    <div className="mapbar" ref={box}>
      <div className="bar">
        <div className="segmented" role="radiogroup" aria-label="Map type">
          {(['relief', 'streets', 'satellite'] as Base[]).map((b) => <button key={b} role="radio" aria-checked={s.base === b} onClick={() => set({ base: b })}>{b[0].toUpperCase() + b.slice(1)}</button>)}
        </div>
        <button className="ghost" aria-label={s.dark ? 'Use light theme' : 'Use dark theme'} onClick={() => set({ dark: !s.dark })}><Icon name={s.dark ? 'sun' : 'moon'} /></button>
        <button className="ghost" aria-label="Map settings" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="tune" /></button>
      </div>
      {open && (
        <div className="settings">
          <h2>Elevation colors</h2>
          <div className="ramps" role="radiogroup" aria-label="Elevation colors">
            {(Object.keys(RAMPS) as RampId[]).map((r) => (
              <button key={r} role="radio" aria-checked={s.ramp === r} disabled={s.base !== 'relief'} onClick={() => set({ ramp: r })}><i style={{ background: gradient(landStops(r, s.dark, null)) }} />{RAMPS[r].name}</button>
            ))}
          </div>
          {toggle('fit', 'Fit colors to this view', s.base !== 'relief')}
          <h2>Terrain</h2>
          {toggle('terrain', '3D terrain')}
          <label className="slider"><span>Height scale <output>{s.exaggeration.toFixed(1)}×</output></span>
            <input type="range" min="1" max="3" step="0.1" value={s.exaggeration} disabled={!s.terrain} onChange={(e) => set({ exaggeration: +e.target.value })} /></label>
          {toggle('contours', 'Contour lines', s.base === 'streets')}
          <h2>Details</h2>
          {toggle('buildings', '3D buildings', s.base === 'satellite')}
          {toggle('labels', 'Labels')}
          <label className="toggle"><span>Use feet and miles</span><input type="checkbox" role="switch" checked={s.units === 'imperial'} onChange={(e) => set({ units: e.target.checked ? 'imperial' : 'metric' })} /></label>
        </div>
      )}
    </div>
  )
}

export function NavButtons() {
  const needle = useRef<SVGSVGElement>(null)
  const [tilted, setTilted] = useState(false)
  useEffect(() => {
    // Written straight to the DOM so rotating the map never re-renders React.
    const turn = () => {
      if (needle.current) needle.current.style.transform = `rotateX(${Math.min(55, map.getPitch())}deg) rotate(${-map.getBearing()}deg)`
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
        <button aria-label={tilted ? 'View from above' : 'Tilt the map'} onClick={() => map.easeTo({ pitch: tilted ? 0 : 60 })}><b>{tilted ? '2D' : '3D'}</b></button>
        <button aria-label="Show the whole globe" onClick={() => flyTo(map.getCenter().toArray() as LngLat, 2.2, { pitch: 0, bearing: 0 })}><Icon name="globe" /></button>
        <button aria-label="My location" onClick={() => void locate().then((p) => p && flyTo(p.at, 14.5, { pitch: 45 }))}><Icon name="locate" /></button>
      </div>
    </div>
  )
}

/** The key to the map's colours. Its needle tracks the elevation under the pointer. */
export function Legend() {
  const { base, ramp, dark, fit, fitRange, units } = useStore()
  const stops = landStops(ramp, dark, fit ? fitRange : null)
  const latest = useRef({ stops, units })
  latest.current = { stops, units }
  const needle = useRef<HTMLElement>(null), readout = useRef<HTMLOutputElement>(null)
  useEffect(() => {
    let busy = false, next: LngLat | null = null
    const run = async () => {
      if (busy) return
      busy = true
      while (next) {
        const p = next
        next = null
        const m = await elevationAt(dems, p, map.getZoom()).catch(() => null)
        if (m === null || !needle.current || !readout.current) continue
        const l = latest.current
        needle.current.style.left = `${rampPosition(m, l.stops) * 100}%`
        readout.current.textContent = (m < -1 && map.getZoom() < 6.5) || m < -450 ? `${elevation(-m, l.units)} deep` : elevation(m, l.units)
      }
      busy = false
    }
    const at = (p: LngLat) => { next = p; void run() }
    const move = (e: { lngLat: { wrap(): { toArray(): number[] } } }) => { if (!map.isMoving()) at(e.lngLat.wrap().toArray() as LngLat) }
    const settle = () => at(map.getCenter().toArray() as LngLat)
    map.on('mousemove', move); map.on('moveend', settle)
    settle()
    return () => { map.off('mousemove', move); map.off('moveend', settle) }
  }, [])
  const ticks = [0, 3, 6, 9].map((i) => stops[i][0])
  return (
    <div className={`legend ${base === 'relief' ? '' : 'plain'}`}>
      <div className="readout"><span>Elevation</span><output ref={readout}>…</output></div>
      <div className="ramp" style={{ background: gradient(stops) }}><i ref={needle} /></div>
      <div className="ticks">{ticks.map((t, i) => <span key={i}>{elevation(t, units)}</span>)}</div>
    </div>
  )
}
