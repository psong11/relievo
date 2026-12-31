import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { bedrock, getMeta, getPorts, getQuakes, getVolcanoes, type Place, type Rock } from '../lib/api'
import { coords, elevation, length } from '../lib/format'
import { distance, type LngLat } from '../lib/geo'
import { elevationAt } from '../map/dem'
import { dems, flyTo } from '../map/engine'
import { readGrown, readSite, type CropYield, type Grown, type Site } from '../map/grids'
import { GROWN } from '../map/grown'
import { BIOMES, CROPS, DROUGHT, NATURE, SOILS, SOIL_FAMILIES, STRESS, riskName, type ThemeId, type ThemeState } from '../map/themes'
import { get, set, toast, useStore } from '../store'
import type { Cite } from '../sources'
import { Icon } from './icons'
import { SourceLine, SourcesLink } from './Sources'

type Loaded<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; value: T }
function useLoad<T>(run: () => Promise<T>): Loaded<T> {
  const [r, setR] = useState<Loaded<T>>({ state: 'loading' })
  useEffect(() => {
    let live = true
    run().then((value) => live && setR({ state: 'ready', value })).catch(() => live && setR({ state: 'error' }))
    return () => { live = false }
  }, []) // the report is keyed by location, so each one loads once
  return r
}
const nearest = (all: GeoJSON.Feature<GeoJSON.Point>[], at: LngLat) =>
  all.map((f) => ({ f, d: distance(at, f.geometry.coordinates as LngLat) })).sort((a, b) => a.d - b.d)

const RISKS: { key: 'stress' | 'groundwater' | 'drought' | 'flood' | 'coast' | 'nature'; name: string; words: string[]; from?: number }[] = [
  { key: 'stress', name: 'Water stress', words: STRESS }, { key: 'groundwater', name: 'Groundwater decline', words: ['None significant', 'Low to medium', 'Medium to high', 'High', 'Extremely high'] },
  { key: 'drought', name: 'Drought', words: DROUGHT }, { key: 'flood', name: 'River flooding', words: STRESS }, { key: 'coast', name: 'Coastal flooding', words: STRESS },
  { key: 'nature', name: 'Habitat loss', words: NATURE, from: 1 },
]
const share = (r: (typeof RISKS)[number], v: number) => (r.from ? (v - 1) / 3 : Math.min(v, 4) / 4)

/** One plain sentence built from the numbers below it. */
const list = (n: string[]) => (n.length < 3 ? n.join(' and ') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`)
const farmed = (g: Grown | null) => !!g && g.cover >= 2 && g.crops.length > 0
function summary(s: Site, g: Grown | null) {
  const main = farmed(g) ? g!.crops.filter((c, i) => i === 0 || (i < 3 && c.share >= 15)).map((c) => GROWN[c.id][0].toLowerCase()) : []
  const today = main.length ? `Farmed today mainly for ${list(main)}. ` : g ? 'Little is farmed here today. ' : ''
  const top = s.crops[0], name = (c: CropYield) => CROPS[c.id].name.toLowerCase()
  if (!top) return `${today}No growing potential data covers this spot.`
  // Yields this close are within the model's error, so name them together instead of crowning one.
  const tied = s.crops.filter((c) => top.now - c.now <= 8).slice(0, 3).map(name)
  const names = list(tied)
  const lead = top.now >= 70 ? `On rain alone, growing potential is high, led by ${names}` : top.now >= 40 ? `On rain alone, growing potential is fair, led by ${names}` : top.now >= 16 ? `On rain alone, growing potential is low; ${names} would struggle least` : 'On rain alone, almost nothing would grow well'
  const drop = Math.max(...s.crops.map((c) => c.fut)) - top.now
  const later = top.now < 16 ? '' : drop <= -8 ? ', and it gets harder by the 2050s' : drop >= 8 ? ', and it improves by the 2050s' : ', and that holds into the 2050s'
  const known = RISKS.filter((r) => s[r.key] !== null)
  const worst = [...known].sort((a, b) => share(b, s[b.key]!) - share(a, s[a.key]!))[0]
  const peril = worst && share(worst, s[worst.key]!) >= 0.75 ? ` Watch for ${worst.name.toLowerCase()}.` : known.length >= 4 ? ' No single environmental risk stands out.' : ' Risk data is thin here.'
  return today + lead + later + '.' + peril
}

const Section = ({ title, theme, show, cite, children }: { title: string; theme?: ThemeId; show?: Partial<ThemeState>; cite: Cite; children: ReactNode }) => (
  <section><header><h2>{title}</h2>{theme && <button className="link" onClick={() => set({ theme, ...show })}>Show map</button>}</header>{children}<SourceLine {...cite} /></section>
)

export function SiteReport({ site }: { site: Place }) {
  const units = useStore((s) => s.units), saved = useStore((s) => s.saved)
  const [all, setAll] = useState(false)
  const data = useLoad(() => Promise.all([readSite(site.at), readGrown(site.at).catch(() => null)])), meta = useLoad(getMeta), rock = useLoad<Rock | null>(() => bedrock(site.at))
  const ele = useLoad(() => elevationAt(dems, site.at, 11))
  const danger = useLoad(async () => {
    const [volcanoes, quakes] = await Promise.all([getVolcanoes(), getQuakes()])
    return { volcano: nearest(volcanoes.features, site.at)[0], quakes: nearest(quakes.features, site.at).filter((q) => q.d < 500_000).length }
  })
  const ports = useLoad(async () => nearest((await getPorts()).features.filter((f) => f.properties!.kind === 'port' && f.properties!.vessel_count_total >= 500), site.at).slice(0, 3))
  const isSaved = saved.some((p) => p.id === site.id), [s, g] = data.state === 'ready' ? data.value : [null, null]
  const sentence = useMemo(() => s && summary(s, g), [s, g])
  const share_ = async () => {
    const u = new URL(location.href)
    u.searchParams.set('map', get().theme)
    try { await navigator.clipboard.writeText(u.href); toast('Link to this view copied') } catch { toast('Copying is blocked in this browser') }
  }
  const soil = s?.soil != null ? SOILS[s.soil] : null, family = soil && SOIL_FAMILIES[soil[1]]
  const eco = s?.eco != null && meta.state === 'ready' ? meta.value.ecoregions[s.eco] : null

  return (
    <article className="report">
      <div className="title">
        <div className="grow"><h1>{site.name}</h1><p>{[site.detail, ele.state === 'ready' && elevation(ele.value, units)].filter(Boolean).join(' · ') || coords(site.at)}</p></div>
        <button className="ghost" aria-label={isSaved ? 'Remove from saved sites' : 'Save site'} aria-pressed={isSaved} onClick={() => set({ saved: isSaved ? saved.filter((p) => p.id !== site.id) : [site, ...saved] })}><Icon name="star" /></button>
        <button className="ghost" aria-label="Copy link to this view" onClick={share_}><Icon name="share" /></button>
        <button className="ghost" aria-label="Close report" onClick={() => set({ site: null })}><Icon name="close" /></button>
      </div>
      {data.state === 'loading' && <p className="note">Reading the ground…</p>}
      {data.state !== 'loading' && !s && <p className="note">This is open water or polar ice, so there is no soil or crop data. Click on land for a full report.</p>}
      {s && <>
        <p className="summary">{sentence}</p>
        {g && <Section title="Grown here now" theme="crops" show={{ crop: 'best', when: 'grown' }} cite={{ ids: ['cropgrids'], method: 'grown' }}>
          {farmed(g) ? <>
            <ol className="crops">{g.crops.slice(0, 5).map((c) => <li key={c.id} className="row crop grown"><span>{GROWN[c.id][0]}</span><span className="yield"><i style={{ width: `${c.share}%` }} /></span><span className="num">{c.share}%</span></li>)}</ol>
            <p className="fine"><i className="bar-key" />Share of the area harvested within {length(25_000, units)}, around 2020</p>
          </> : <p>Under 2% of the land within {length(25_000, units)} is harvested. Grazing isn’t counted.</p>}
        </Section>}
        {s.crops.length > 0 && s.crops[0].now >= 4 && <Section title="Growing potential" theme="crops" show={{ crop: 'best', when: 'now' }} cite={{ ids: ['gaez'], method: 'crop-score' }}>
          <p className="dim">What climate and soil could support on rain alone. A model, not a record of what’s planted.</p>
          <ol className="crops potential">{s.crops.filter((c) => all || c.now >= 4).slice(0, all ? 99 : 6).map((c) => <CropRow key={c.id} c={c} />)}</ol>
          <p className="fine"><i className="bar-key" />Share of that crop’s own best yield today <i className="tick-key" />2050s</p>
          {s.around && <p className="fine">This spot is mostly built up or rugged, so these figures <SourcesLink to="surroundings">describe the land around it</SourcesLink>.</p>}
          <button className="link" onClick={() => setAll(!all)}>{all ? 'Show top crops' : 'Show all 23 crops'}</button>
        </Section>}
        {soil && family && <Section title="Soil" theme="soil" cite={{ ids: ['soilgrids'], method: 'soil-family' }}>
          <p><i className="chip" style={{ background: family.color }} /><b>{family.name}</b> <span className="dim">{soil[0]}</span></p><p>{family.about}</p>
          <dl className="stats">
            {s.ph !== null && <div><dt>Acidity</dt><dd>pH {s.ph.toFixed(1)}</dd></div>}
            {s.carbon !== null && <div><dt>Carbon</dt><dd>{s.carbon} g/kg</dd></div>}
            {s.clay !== null && <div><dt>Clay</dt><dd>{s.clay}%</dd></div>}
          </dl>
        </Section>}
        <Section title={`Ecological pressure${s.risk !== null ? `: ${riskName(s.risk).toLowerCase()}` : ''}`} theme="risk" cite={{ ids: ['aqueduct', 'resolve', 'gaez', 'gvp', 'usgs'], method: 'pressure' }}>
          <ul className="risks">{RISKS.filter((r) => s[r.key] !== null).map((r) => {
            const v = s[r.key]!, n = share(r, v)
            return <li key={r.key}><span>{r.name}</span><span className="meter" data-high={n >= 0.75}><i style={{ width: `${Math.max(4, n * 100)}%` }} /></span><small>{r.words[Math.min(v, r.words.length - 1)]}</small></li>
          })}</ul>
          {danger.state === 'ready' && danger.value.volcano && <p className="dim">Nearest volcano: {danger.value.volcano.f.properties!.name}, {length(danger.value.volcano.d, units)}. {danger.value.quakes || 'No'} quake{danger.value.quakes === 1 ? '' : 's'} over magnitude 4.5 within {length(500_000, units)} this month.</p>}
        </Section>
        {eco && <Section title="Ecosystem" theme="life" cite={{ ids: ['resolve'] }}><p><i className="chip" style={{ background: BIOMES[eco[1]].color }} /><b>{eco[0]}</b></p><p className="dim">{BIOMES[eco[1]].name}</p></Section>}
      </>}
      {(s || (rock.state === 'ready' && rock.value)) && <Section title="Bedrock" theme="geology" cite={{ ids: ['macrostrat'] }}>
        {rock.state === 'loading' && <p className="dim">Looking up the rock…</p>}
        {rock.state === 'error' && <p className="dim">The geology service isn’t responding. Reopen this report to try again.</p>}
        {rock.state === 'ready' && (rock.value ? <><p><b>{rock.value.name}</b></p><p className="dim">{rock.value.age}, {rock.value.years}{rock.value.made && `. ${rock.value.made[0].toUpperCase()}${rock.value.made.slice(1)}`}</p></> : <p className="dim">No geologic map covers this spot.</p>)}
      </Section>}
      <Section title="Nearest trade ports" cite={{ ids: ['portwatch'] }}>
        {ports.state === 'loading' && <p className="dim">Finding ports…</p>}
        {ports.state === 'error' && <p className="dim">Port data isn’t responding. Reopen this report to try again.</p>}
        {ports.state === 'ready' && <ul>{ports.value.map(({ f, d }) => <li key={f.properties!.portname}><button className="row" onClick={() => { set({ ports: true }); flyTo(f.geometry.coordinates as LngLat, 7) }}><span className="grow"><b>{f.properties!.portname}</b><small>{f.properties!.country}, handles mostly {String(f.properties!.industry_top1 ?? 'mixed goods').toLowerCase()}</small></span><small>{length(d, units)}</small></button></li>)}</ul>}
        <p className="fine">Straight-line distance.</p>
      </Section>
      <p className="fine">{coords(site.at)}. Soil, crop and risk values describe a cell about 9 km wide. Use them to shortlist land, then test on site. <SourcesLink>Sources and methods</SourcesLink></p>
    </article>
  )
}

function CropRow({ c }: { c: CropYield }) {
  const { id, name } = CROPS[c.id], d = c.fut - c.now
  return (
    <li><button className="row crop" title={`Show ${name.toLowerCase()} on the map`} onClick={() => set({ theme: 'crops', crop: id, when: 'now' })}>
      <span>{name}</span>
      <span className="yield"><i style={{ width: `${c.now}%` }} /><b style={{ left: `${c.fut}%` }} /></span>
      <span className="num">{c.now}%</span><span className="num delta" data-way={d <= -8 ? 'down' : d >= 8 ? 'up' : ''}>{d === 0 ? 'same' : `${d > 0 ? '+' : '−'}${Math.abs(d)}`}</span>
    </button></li>
  )
}
