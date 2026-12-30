import { ago, coords, elevation } from '../lib/format'
import { surveyPoint } from '../map/engine'
import { set, useStore, type Feature } from '../store'
import { Icon } from './icons'
import { SourceLine } from './Sources'

const FROM = { port: 'portwatch', quake: 'usgs', volcano: 'gvp', event: 'eonet' } as const

const SHIPS = [['container', 'Container'], ['dry_bulk', 'Dry bulk'], ['tanker', 'Tanker'], ['general_cargo', 'General cargo'], ['RoRo', 'Vehicle carrier']] as const
const n = (v: unknown) => Number(v ?? 0)

export function FeatureCard({ feature: { layer, props: p, at } }: { feature: Feature }) {
  const units = useStore((s) => s.units)
  const year = n(p.last), rows: [string, string][] = []
  let title = String(p.name ?? ''), sub = ''
  if (layer === 'port') {
    title = String(p.portname)
    sub = p.kind === 'strait' ? 'Shipping chokepoint' : `Port, ${p.country}`
    rows.push([p.kind === 'strait' ? 'Ship transits' : 'Ship calls', `${n(p.vessel_count_total).toLocaleString()} a year`])
    const goods = [p.industry_top1, p.industry_top2, p.industry_top3].filter(Boolean)
    if (goods.length) rows.push(['Main goods', goods.join(', ')])
    if (p.share_country_maritime_import != null) rows.push(['Share of trade', `${n(p.share_country_maritime_import).toFixed(1)}% of the country’s imports by sea, ${n(p.share_country_maritime_export).toFixed(1)}% of exports`])
  } else if (layer === 'quake') {
    title = `Magnitude ${n(p.mag).toFixed(1)} earthquake`; sub = String(p.name); rows.push(['When', ago(n(p.time))])
  } else if (layer === 'volcano') {
    sub = `${p.type}, ${p.country}`
    rows.push(['Last eruption', p.last == null ? 'Undated, within about 12,000 years' : year < 0 ? `${-year} BCE` : String(year)], ['Summit', elevation(n(p.ele), units)])
  } else { sub = String(p.what ?? 'Natural event'); rows.push(['Last report', ago(n(p.time))]) }
  const total = SHIPS.reduce((a, [k]) => a + n(p[`vessel_count_${k}`]), 0)
  const url = typeof p.url === 'string' && /^https?:/.test(p.url) ? p.url : null
  return (
    <article className="report">
      <div className="title"><div className="grow"><h1>{title}</h1><p>{sub}</p></div><button className="ghost" aria-label="Close" onClick={() => set({ feature: null })}><Icon name="close" /></button></div>
      <dl className="rows">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<div><dt>Location</dt><dd>{coords(at)}</dd></div></dl>
      {layer === 'port' && total > 0 && <section><header><h2>Ships by type</h2></header>
        <ul className="risks">{SHIPS.map(([k, name]) => { const v = n(p[`vessel_count_${k}`]) / total; return <li key={k}><span>{name}</span><span className="meter"><i style={{ width: `${v * 100}%`, background: '#1f6fb0' }} /></span><small>{Math.round(v * 100)}%</small></li> })}</ul>
      </section>}
      {url && <p><a href={url} target="_blank" rel="noreferrer">Open the source report</a></p>}
      <SourceLine ids={[FROM[layer]]} />
      <button className="wide" onClick={() => void surveyPoint(at)}>Assess the land here</button>
    </article>
  )
}
