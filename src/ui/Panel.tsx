import { useEffect, useState } from 'react'
import { getMeta } from '../lib/api'
import type { LngLat } from '../lib/geo'
import { flyTo, openSite } from '../map/engine'
import { ANIMALS } from '../map/animals'
import { CROPS, GEOLOGY_LEGEND, THEMES, gridLayer, inkFor, type Legend, type RiskView, type SoilView, type ThemeState, type When } from '../map/themes'
import { RAMPS, landStops, type RampId } from '../map/ramps'
import { set, useStore, type State } from '../store'
import { FeatureCard } from './FeatureCard'
import { Icon, type IconName } from './icons'
import { citeTheme } from '../sources'
import { SearchBox } from './SearchBox'
import { SiteReport } from './SiteReport'
import { SourceLine, SourcesLink } from './Sources'

type Story = { name: string; about: string; icon: IconName; at: LngLat; zoom: number; pitch?: number; bearing?: number; show: Partial<State> }
const STORIES: Story[] = [
  { name: 'Coffee is losing ground', about: 'Southeast Brazil, today versus the 2050s', icon: 'crops', at: [-46.5, -20], zoom: 4.8, show: { theme: 'crops', food: 'crops', crop: 'coffee', when: 'change', safeOnly: false } },
  { name: 'Chicken country', about: 'Arkansas and the American South', icon: 'livestock', at: [-88, 34.5], zoom: 4.7, show: { theme: 'crops', food: 'livestock', animal: 'chickens', safeOnly: false } },
  { name: 'Where the buffalo are', about: 'India and Pakistan keep most of the world’s', icon: 'livestock', at: [76, 26], zoom: 4.2, show: { theme: 'crops', food: 'livestock', animal: 'buffalo', safeOnly: false } },
  { name: 'The black earth belt', about: 'Some of the richest soil on the planet', icon: 'soil', at: [40, 50], zoom: 3.9, show: { theme: 'soil', soilView: 'type' } },
  { name: 'Farming on borrowed water', about: 'North India and Pakistan', icon: 'risk', at: [75, 29], zoom: 4.6, show: { theme: 'risk', riskView: 'risk' } },
  { name: 'The Ring of Fire', about: 'Quakes, volcanoes and plate edges, live', icon: 'geology', at: [150, 15], zoom: 2.6, show: { theme: 'terrain', hazards: true } },
  { name: 'The Strait of Malacca', about: 'One of the busiest sea lanes in the world', icon: 'port', at: [102, 3], zoom: 5, show: { theme: 'terrain', ports: true } },
  { name: 'Two billion years, stacked', about: 'Rock layers of the Grand Canyon in 3D', icon: 'geology', at: [-112.115, 36.1], zoom: 11.6, pitch: 66, bearing: 25, show: { theme: 'geology', terrain: true } },
]

export function Panel() {
  const site = useStore((s) => s.site), feature = useStore((s) => s.feature), recent = useStore((s) => s.recent)
  const [low, setLow] = useState(false)
  useEffect(() => { if (site || feature) setLow(false) }, [site, feature])
  return (
    <aside className={`panel ${low ? 'low' : ''}`} aria-label="Maps and site report">
      <button className="grip" aria-label={low ? 'Expand panel' : 'Collapse panel'} onClick={() => setLow(!low)} />
      <SearchBox label="Find a place to assess" hotkey suggestions={recent} onPick={(p) => openSite(p)} />
      <div className="scroll">{feature ? <FeatureCard feature={feature} /> : site ? <SiteReport key={site.at.join()} site={site} /> : <Layers />}</div>
    </aside>
  )
}

function Layers() {
  const s = useStore()
  return (
    <>
      <div className="themes" role="radiogroup" aria-label="Map">
        {THEMES.map((t) => (
          <div key={t.id} className="theme" data-on={s.theme === t.id}>
            <button role="radio" aria-checked={s.theme === t.id} onClick={() => set({ theme: t.id })}>
              <Icon name={t.id} size={22} /><span className="grow"><b>{t.name}</b>{s.theme !== t.id && <small>{t.ask}</small>}</span>
            </button>
            {s.theme === t.id && <div className="options"><Options s={s} /></div>}
          </div>
        ))}
      </div>
      <h2>Show on top</h2>
      <Switch label="Trade ports and sea lanes" checked={s.ports} onChange={(ports) => set({ ports })} />
      {s.ports && <SourceLine ids={['portwatch']} />}
      <Switch label="Live hazards" checked={s.hazards} onChange={(hazards) => set({ hazards })} />
      {s.hazards && <p className="note tight">Quakes over magnitude 4.5, open wildfires and storms from the last 30 days, volcanoes and plate edges.</p>}
      {s.hazards && <SourceLine ids={['usgs', 'eonet', 'gvp', 'plates']} />}
      {s.saved.length > 0 && <><h2>Saved sites</h2><ul>{s.saved.map((p) => <li key={p.id}><button className="row" onClick={() => openSite(p)}><span className="grow"><b>{p.name}</b><small>{p.detail}</small></span></button></li>)}</ul></>}
      <h2>Worth a look</h2>
      {STORIES.map((v) => (
        <button key={v.name} className="row" onClick={() => { set(v.show); flyTo(v.at, v.zoom, { pitch: v.pitch ?? 0, bearing: v.bearing ?? 0 }) }}>
          <Icon name={v.icon} size={22} /><span className="grow"><b>{v.name}</b><small>{v.about}</small></span>
        </button>
      ))}
      <p className="foot"><SourcesLink>Sources and methods</SourcesLink></p>
    </>
  )
}

export const Switch = ({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <label className="toggle" aria-disabled={disabled}><span>{label}</span><input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /></label>
)
const Tabs = <T extends string>({ label, value, items, onPick }: { label: string; value: T; items: [T, string][]; onPick: (v: T) => void }) => (
  <div className="segmented" role="radiogroup" aria-label={label}>{items.map(([id, name]) => <button key={id} role="radio" aria-checked={value === id} onClick={() => onPick(id)}>{name}</button>)}</div>
)

function Options({ s }: { s: State }) {
  const legend = s.theme === 'geology' ? GEOLOGY_LEGEND : gridLayer(s)?.legend
  return (
    <>
      {s.theme === 'crops' && <Tabs<State['food']> label="Food" value={s.food} items={[['crops', 'Crops'], ['livestock', 'Livestock']]} onPick={(food) => set({ food })} />}
      {s.theme === 'crops' && s.food === 'livestock' && <>
        <select aria-label="Animal" value={s.animal} onChange={(e) => set({ animal: e.target.value as State['animal'] })}>
          <option value="main">Main animal</option>
          <option value="all">All livestock together</option>
          <optgroup label="One animal">{ANIMALS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>
        </select>
        <Herd s={s} />
        <Switch label="Hide high-pressure land" checked={s.safeOnly} onChange={(safeOnly) => set({ safeOnly })} />
      </>}
      {s.theme === 'crops' && s.food === 'crops' && <>
        <select aria-label="Crop" value={s.crop} onChange={(e) => set({ crop: e.target.value as ThemeState['crop'], ...(e.target.value === 'best' ? s.when === 'change' && { when: 'fut' as When } : s.when === 'grown' && { when: 'now' as When }) })}>
          <option value="best">All crops</option>
          <optgroup label="Growing potential of one crop">
          {CROPS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </optgroup>
        </select>
        <Tabs<When> label="View" value={s.when} items={s.crop === 'best' ? [['grown', 'Grown now'], ['now', 'Potential'], ['fut', '2050s']] : [['now', 'Today'], ['fut', '2050s'], ['change', 'Change']]} onPick={(when) => set({ when })} />
        <Outlook s={s} />
        <Switch label="Hide high-pressure land" checked={s.safeOnly} onChange={(safeOnly) => set({ safeOnly })} />
      </>}
      {s.theme === 'soil' && <Tabs<SoilView> label="Soil property" value={s.soilView} items={[['type', 'Type'], ['ph', 'Acidity'], ['carbon', 'Carbon']]} onPick={(soilView) => set({ soilView })} />}
      {s.theme === 'risk' && <Tabs<RiskView> label="Risk" value={s.riskView} items={[['risk', 'Overall'], ['stress', 'Water'], ['drought', 'Drought'], ['nature', 'Nature']]} onPick={(riskView) => set({ riskView })} />}
      {s.theme === 'terrain' && <>
        <div className="ramps" role="radiogroup" aria-label="Elevation colors">
          {(Object.keys(RAMPS) as RampId[]).map((r) => <button key={r} role="radio" aria-checked={s.ramp === r} onClick={() => set({ ramp: r })}><i style={{ background: css(landStops(r, s.dark, null).map((x) => x[1])) }} />{RAMPS[r].name}</button>)}
        </div>
        <Switch label="Fit colors to this view" checked={s.fit} onChange={(fit) => set({ fit })} />
      </>}
      {s.theme === 'satellite' && <p className="note tight">Cloud-free Sentinel-2 mosaic from 2020, about 10 m per pixel.</p>}
      {legend && <Key legend={legend} dark={s.dark} />}
      <SourceLine {...citeTheme(s)} />
      {s.theme === 'crops' && s.food === 'crops' && s.when !== 'grown' && <p className="note tight">For rain-fed farming with modern inputs. Irrigated land can do better than shown.</p>}
    </>
  )
}

/** World total for one animal. */
function Herd({ s }: { s: State }) {
  const a = ANIMALS.find((x) => x.id === s.animal)
  return a ? <p className="outlook"><b>{a.heads >= 1e9 ? `${(a.heads / 1e9).toFixed(1)} billion` : `${Math.round(a.heads / 1e6)} million`}</b> {a.name.toLowerCase()} worldwide in 2020</p> : null
}

/** World total for one crop, before and after. */
function Outlook({ s }: { s: State }) {
  const [area, setArea] = useState<Record<string, [number, number]>>({})
  useEffect(() => { getMeta().then((m) => setArea(m.cropArea)).catch(() => {}) }, [])
  const a = area[s.crop]
  if (!a) return null
  const pct = Math.round((a[1] / a[0] - 1) * 100)
  return <p className="outlook"><b>{a[0].toFixed(1)} → {a[1].toFixed(1)} million km²</b> of <SourcesLink to="good-land">good land</SourcesLink> worldwide by the 2050s ({pct > 0 ? '+' : pct < 0 ? '−' : ''}{Math.abs(pct)}%)</p>
}

const css = (colors: string[]) => `linear-gradient(90deg, ${colors.join(',')})`
function Key({ legend, dark }: { legend: Legend; dark: boolean }) {
  return (
    <figure className="key">
      <figcaption>{legend.title}</figcaption>
      {legend.ramp && <><div className="ramp" style={{ background: css(legend.ramp.stops.map((x) => inkFor(x[1], dark))) }} /><div className="ticks"><span>{legend.ramp.ends[0]}</span><span>{legend.ramp.ends[1]}</span></div></>}
      {legend.classes && <ul>{legend.classes.map((c) => <li key={c.name}><i style={{ background: inkFor(c.color, dark) }} />{c.name}</li>)}</ul>}
      {legend.note && <p>{legend.note}</p>}
    </figure>
  )
}
