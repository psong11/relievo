import { useEffect, useRef, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react'
import { METHODS, SOURCES, source, type Cite, type Method, type MethodId, type SourceId } from '../sources'
import { Icon } from './icons'

// The page lives at ?sources, so it can be linked to and the back button closes it.
const PARAM = 'sources'
const current = () => new URLSearchParams(location.search).get(PARAM)
const address = (section: string | null) => {
  const u = new URL(location.href)
  if (section === null) u.searchParams.delete(PARAM)
  else u.searchParams.set(PARAM, section)
  return u.href
}
const go = (section: string | null) => {
  history[section === null ? 'replaceState' : 'pushState'](null, '', address(section))
  dispatchEvent(new PopStateEvent('popstate'))
}
const listen = (f: () => void) => { addEventListener('popstate', f); return () => removeEventListener('popstate', f) }

export function SourcesLink({ to = 'all', className, children }: { to?: MethodId | SourceId | 'all'; className?: string; children: ReactNode }) {
  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return // let the browser open a new tab
    e.preventDefault()
    go(to)
  }
  return <a className={className} href={`?${PARAM}=${to}`} onClick={open}>{children}</a>
}
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

/** Short links under a legend or report section. The detail is one hover or click away, so the page stays clean. */
export function SourceLine({ ids, years, method }: Cite) {
  return (
    <p className="source">
      {ids.map((id) => {
        const s = source(id)
        return <a key={id} href={s.url} target="_blank" rel="noreferrer" title={[s.name, s.kind, s.here ?? s.detail, years ?? s.years].join(' · ')}>{s.short}</a>
      })}
      {method && <SourcesLink to={method}>{METHODS[method].link}</SourcesLink>}
    </p>
  )
}

const GROUPS: { title: string; ids: SourceId[] }[] = [
  { title: 'Land and water', ids: ['cropgrids', 'glw', 'gaez', 'soilgrids', 'aqueduct', 'resolve', 'macrostrat'] },
  { title: 'Trade and hazards', ids: ['portwatch', 'usgs', 'eonet', 'gvp', 'plates'] },
  { title: 'The map itself', ids: ['mapterhorn', 'terrain', 'eox', 'osm'] },
]

export function SourcesPage() {
  const section = useSyncExternalStore(listen, current)
  const box = useRef<HTMLDialogElement>(null), open = section !== null
  useEffect(() => {
    const d = box.current!
    if (!open) return d.close()
    if (!d.open) d.showModal()
    const target = d.querySelector(`#src-${CSS.escape(section)}`)
    if (target) target.scrollIntoView({ block: 'start' })
    else d.scrollTop = 0
  }, [open, section])
  return (
    <dialog ref={box} className="sources" aria-labelledby="sources-title" onCancel={(e) => { e.preventDefault(); go(null) }}>
      {open && <>
        <button className="ghost" aria-label="Back to the map" onClick={() => go(null)}><Icon name="close" /></button>
        <div className="page">
          <h1 id="sources-title">Where the numbers come from</h1>
          <p>Most figures come straight from the publishers listed here. Many are model estimates, not measurements taken at that exact spot. The ones below are calculated by Relievo, so you won’t find them anywhere else.</p>
          <h2>Calculated by Relievo</h2>
          {(Object.entries(METHODS) as [MethodId, Method][]).map(([id, m]) => (
            <section key={id} id={`src-${id}`} data-here={section === id}>
              <h3>{m.name}</h3>
              <ol>{m.how.map((step) => <li key={step}>{step}</li>)}</ol>
              <p>{m.care}</p>
              <p className="dim">Built from {m.from.map((s, i) => <span key={s}>{i > 0 && ', '}<SourcesLink to={s}>{SOURCES[s].name}</SourcesLink></span>)}</p>
            </section>
          ))}
          {GROUPS.map((g) => (
            <div key={g.title}>
              <h2>{g.title}</h2>
              {g.ids.map((id) => {
                const s = source(id)
                return (
                  <section key={id} id={`src-${id}`} data-here={section === id}>
                    <h3><Out href={s.url}>{s.name}</Out></h3>
                    <p>{s.used}. <span className="dim">{s.publisher}.</span></p>
                    <dl>
                      <div><dt>Type</dt><dd>{s.kind}</dd></div>
                      <div><dt>Covers</dt><dd>{s.years}</dd></div>
                      <div><dt>Detail</dt><dd>{s.detail}</dd></div>
                      <div><dt>Updated</dt><dd>{s.copied ? `Copied ${s.copied}` : 'Read live'}</dd></div>
                      <div><dt>License</dt><dd>{s.licenseUrl ? <Out href={s.licenseUrl}>{s.license}</Out> : s.license}{s.restricted && <strong>{s.restricted}</strong>}</dd></div>
                    </dl>
                    {s.limits && <p>{s.limits}</p>}
                  </section>
                )
              })}
            </div>
          ))}
        </div>
      </>}
    </dialog>
  )
}
