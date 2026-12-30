import { useEffect, useState } from 'react'
import { placeExtra, type Extra, type Mode, type Place } from '../lib/api'
import { coords, duration, elevation, length } from '../lib/format'
import { distance, type LngLat } from '../lib/geo'
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from '../map/categories'
import { elevationAt } from '../map/dem'
import { dems, flyTo, locate, map, openPlace, showNearby } from '../map/engine'
import { get, set, toast, useStore } from '../store'
import { Icon, Turn, type IconName } from './icons'
import { ProfileChart } from './ProfileChart'
import { SearchBox } from './SearchBox'

const VIEWS: { name: string; where: string; at: LngLat; zoom: number; pitch: number; bearing: number; tint: string }[] = [
  { name: 'Matterhorn', where: 'Switzerland and Italy', at: [7.6586, 45.9764], zoom: 12.9, pitch: 72, bearing: 200, tint: '#a58a86' },
  { name: 'Grand Canyon', where: 'Arizona', at: [-112.115, 36.1], zoom: 12, pitch: 68, bearing: 25, tint: '#cf8a55' },
  { name: 'Mount Fuji', where: 'Japan', at: [138.7274, 35.3606], zoom: 11.6, pitch: 68, bearing: -20, tint: '#a9664c' },
  { name: 'Yosemite Valley', where: 'California', at: [-119.58, 37.735], zoom: 12.9, pitch: 72, bearing: 75, tint: '#e8b871' },
  { name: 'Everest', where: 'Nepal and Tibet', at: [86.925, 27.988], zoom: 11.6, pitch: 70, bearing: 15, tint: '#d9d2d4' },
  { name: 'Mariana Trench', where: 'Pacific Ocean', at: [144, 14.5], zoom: 5, pitch: 40, bearing: 0, tint: '#1f5f8f' },
]

const Glyph = ({ id }: { id: CategoryId }) => (
  <svg className="glyph" viewBox="-4 -4 24 24" style={{ background: CATEGORIES[id].color }} aria-hidden><path d={CATEGORIES[id].glyph} /></svg>
)

export function Panel() {
  const panel = useStore((s) => s.panel)
  const [low, setLow] = useState(false)
  useEffect(() => setLow(false), [panel])
  return (
    <aside className={`panel ${low ? 'low' : ''}`} aria-label="Places and directions">
      <button className="grip" aria-label={low ? 'Expand panel' : 'Collapse panel'} onClick={() => setLow(!low)} />
      {panel === 'directions' ? <Directions /> : <Explore />}
    </aside>
  )
}

function Explore() {
  const panel = useStore((s) => s.panel), recent = useStore((s) => s.recent)
  return (
    <>
      <header className="top">
        <SearchBox label="Search places and addresses" hotkey suggestions={recent} onPick={(p) => openPlace(p)} />
        <button className="square" aria-label="Directions" title="Directions" onClick={() => set({ panel: 'directions' })}><Icon name="route" /></button>
      </header>
      <div className="scroll">{panel === 'place' ? <PlaceCard /> : panel === 'nearby' ? <Nearby /> : <Home />}</div>
    </>
  )
}

function Home() {
  const saved = useStore((s) => s.saved)
  return (
    <>
      <h2>Around here</h2>
      <div className="chips">
        {CATEGORY_IDS.map((id) => <button key={id} onClick={() => showNearby(id)}><Glyph id={id} />{CATEGORIES[id].name}</button>)}
      </div>
      {saved.length > 0 && <><h2>Saved</h2><Places items={saved} /></>}
      <h2>Fly to</h2>
      <div className="views">
        {VIEWS.map((v) => (
          <button key={v.name} className="row" onClick={() => { set({ terrain: true }); flyTo(v.at, v.zoom, v) }}>
            <span className="swatch" style={{ background: v.tint }}><Icon name={v.name.includes('Trench') ? 'globe' : 'peak'} size={18} /></span>
            <span className="grow"><b>{v.name}</b><small>{v.where}</small></span>
          </button>
        ))}
      </div>
      <p className="note">Right-click or long-press the map to drop a pin.</p>
    </>
  )
}

function Places({ items, from }: { items: Place[]; from?: LngLat }) {
  const units = useStore((s) => s.units)
  return (
    <ul>
      {items.map((p) => (
        <li key={p.id}><button className="row" onClick={() => openPlace(p)}>
          <span className="grow"><b>{p.name}</b><small>{p.detail || p.kind}</small></span>
          {from && <small>{length(distance(from, p.at), units)}</small>}
        </button></li>
      ))}
    </ul>
  )
}

function Nearby() {
  const category = useStore((s) => s.category), nearby = useStore((s) => s.nearby)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(false)
    const t = setTimeout(() => setReady(true), 3000)
    return () => clearTimeout(t)
  }, [category])
  if (!category) return null
  return (
    <>
      <div className="title"><button className="ghost" aria-label="Back" onClick={() => set({ panel: 'home' })}><Icon name="back" /></button><h1>{CATEGORIES[category].name}</h1></div>
      {nearby.length ? <Places items={nearby} from={map.getCenter().toArray() as LngLat} />
        : <p className="note">{ready ? 'None mapped in this view. Move the map or zoom in on a town.' : 'Looking around this view…'}</p>}
    </>
  )
}

function PlaceCard() {
  const place = useStore((s) => s.place)!, units = useStore((s) => s.units), saved = useStore((s) => s.saved)
  const [ele, setEle] = useState<number | null>(null)
  const [extra, setExtra] = useState<Extra>({})
  const isSaved = saved.some((p) => p.id === place?.id)
  const [lng, lat] = place?.at ?? [0, 0]
  useEffect(() => {
    let live = true
    setEle(null)
    elevationAt(dems, [lng, lat], 12).then((m) => live && setEle(m)).catch(() => {})
    return () => { live = false }
  }, [lng, lat])
  useEffect(() => {
    let live = true
    setExtra({})
    if (place?.osm) placeExtra(place.osm).then((x) => live && setExtra(x)).catch(() => {})
    return () => { live = false }
  }, [place?.osm])
  if (!place) return null

  const share = async () => {
    const u = new URL(location.href)
    u.searchParams.set('view', get().base)
    try { await navigator.clipboard.writeText(u.href); toast('Link to this view copied') } catch { toast('Copying is blocked in this browser') }
  }
  return (
    <article>
      <div className="title"><div className="grow"><h1>{place.name}</h1><p>{place.kind !== 'pin' && place.kind}</p></div>
        <button className="ghost" aria-label="Close" onClick={() => set({ panel: 'home', place: null })}><Icon name="close" /></button></div>
      <div className="actions">
        <button className="primary" onClick={() => set({ to: place, panel: 'directions' })}><Icon name="route" size={18} />Directions</button>
        <button aria-pressed={isSaved} onClick={() => set({ saved: isSaved ? saved.filter((p) => p.id !== place.id) : [place, ...saved] })}><Icon name="star" size={18} />{isSaved ? 'Saved' : 'Save'}</button>
        <button onClick={share}><Icon name="share" size={18} />Copy link</button>
      </div>
      <dl>
        {place.detail && <><dt>Address</dt><dd>{place.detail}</dd></>}
        <dt>Elevation</dt><dd>{ele === null ? '…' : elevation(ele, units)}</dd>
        {extra.hours && <><dt>Hours</dt><dd>{extra.hours.split(';').map((h) => <div key={h}>{h.trim()}</div>)}</dd></>}
        {extra.phone && <><dt>Phone</dt><dd><a href={`tel:${extra.phone}`}>{extra.phone}</a></dd></>}
        {extra.website && <><dt>Website</dt><dd><a href={extra.website} target="_blank" rel="noreferrer">{new URL(extra.website).hostname.replace('www.', '')}</a></dd></>}
        {extra.wikipedia && <><dt>Read more</dt><dd><a href={extra.wikipedia} target="_blank" rel="noreferrer">Wikipedia</a></dd></>}
        <dt>Coordinates</dt><dd>{coords(place.at)}</dd>
      </dl>
    </article>
  )
}

const MODES: { id: Mode; name: string; icon: IconName }[] = [{ id: 'car', name: 'Drive', icon: 'car' }, { id: 'bike', name: 'Cycle', icon: 'bike' }, { id: 'foot', name: 'Walk', icon: 'foot' }]

function Directions() {
  const { from, to, mode, routes, active, routeState, profile, units, recent } = useStore()
  const route = routes[active]
  const mine = (key: 'from' | 'to') => ({ label: 'Use my location', run: () => void locate().then((p) => p && set({ [key]: p })) })
  return (
    <>
      <div className="title"><button className="ghost" aria-label="Back" onClick={() => set({ panel: get().place ? 'place' : 'home', from: null, to: null })}><Icon name="back" /></button><h1>Directions</h1></div>
      <div className="ends">
        <div className="grow">
          <SearchBox label="From" value={from?.name} suggestions={recent} extra={mine('from')} lead={<i className="end a" />} onPick={(p) => set({ from: p })} onClear={() => set({ from: null })} />
          <SearchBox label="To" value={to?.name} suggestions={recent} extra={mine('to')} lead={<i className="end b" />} onPick={(p) => set({ to: p })} onClear={() => set({ to: null })} />
        </div>
        <button className="ghost" aria-label="Swap start and end" onClick={() => set({ from: to, to: from })}><Icon name="swap" /></button>
      </div>
      <div className="segmented" role="radiogroup" aria-label="Travel mode">
        {MODES.map((m) => <button key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => set({ mode: m.id })}><Icon name={m.icon} size={18} />{m.name}</button>)}
      </div>
      <div className="scroll">
        {routeState === 'loading' && <p className="note">Finding routes…</p>}
        {routeState === 'error' && <p className="note">No route found between these places. Try another travel mode or move an end point.</p>}
        {!from && !to && <p className="note">Pick a start and an end to see routes with their climbs and descents.</p>}
        {routes.map((r, i) => (
          <button key={i} className="row option" aria-pressed={i === active} onClick={() => set({ active: i })}>
            <span className="grow"><b>{duration(r.duration)}</b><small>{length(r.distance, units)}{r.via && ` via ${r.via}`}</small></span>
          </button>
        ))}
        {profile && <ProfileChart profile={profile} />}
        {route && (
          <ol className="steps">
            {route.steps.map((s, i) => (
              <li key={i}><button className="row" onClick={() => flyTo(s.at, 16.5, { pitch: 55 })}>
                <Turn turn={s.turn} /><span className="grow">{s.text}{s.distance > 0 && <small>{length(s.distance, units)}</small>}</span>
              </button></li>
            ))}
          </ol>
        )}
      </div>
    </>
  )
}
