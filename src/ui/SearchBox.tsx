import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { searchPlaces, type Place } from '../lib/api'
import type { LngLat } from '../lib/geo'
import { map } from '../map/engine'
import { Icon } from './icons'

interface Props {
  label: string
  value?: string
  onPick: (p: Place) => void
  onClear?: () => void
  suggestions?: Place[]
  lead?: ReactNode
  hotkey?: boolean
  extra?: { label: string; run: () => void }
}

export function SearchBox({ label, value = '', onPick, onClear, suggestions = [], lead, hotkey, extra }: Props) {
  const id = useId(), input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(value)
  const [open, setOpen] = useState(false)
  const [found, setFound] = useState<Place[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [index, setIndex] = useState(0)
  const query = text.trim()
  const typed = query.length > 1 && query !== value
  const list = typed ? found : suggestions

  useEffect(() => setText(value), [value])
  useEffect(() => {
    if (!open || !typed) { setStatus('idle'); return }
    const job = new AbortController()
    setStatus('loading')
    const t = setTimeout(() => {
      searchPlaces(query, map.getCenter().toArray() as LngLat, map.getZoom(), job.signal)
        .then((r) => { setFound(r); setIndex(0); setStatus('done') })
        .catch(() => { if (!job.signal.aborted) setStatus('error') })
    }, 160)
    return () => { clearTimeout(t); job.abort() }
  }, [query, open, typed])
  useEffect(() => {
    if (!hotkey) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); input.current?.focus() }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [hotkey])

  const pick = (p: Place) => { setText(onClear ? p.name : ''); setOpen(false); input.current?.blur(); onPick(p) }

  return (
    <div className="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <div className="search-field">
        {lead ?? <Icon name="search" />}
        <input
          ref={input} value={text} placeholder={label} aria-label={label} role="combobox" aria-expanded={open && list.length > 0}
          aria-controls={id} aria-autocomplete="list" aria-activedescendant={open && list[index] ? `${id}-${index}` : undefined}
          autoComplete="off" spellCheck={false} enterKeyHint="search"
          onFocus={(e) => { setOpen(true); e.target.select() }}
          onChange={(e) => { setText(e.target.value); setOpen(true) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.length) setIndex((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length) }
            else if (e.key === 'Enter' && list[index] && status !== 'loading') pick(list[index])
            else if (e.key === 'Escape') { setOpen(false); input.current?.blur() }
          }}
        />
        {text ? <button className="ghost" aria-label="Clear" onClick={() => { setText(''); setFound([]); onClear?.(); input.current?.focus() }}><Icon name="close" size={16} /></button>
          : hotkey && <kbd>/</kbd>}
      </div>
      {open && (list.length > 0 || typed || extra) && (
        <div className="results" onMouseDown={(e) => e.preventDefault()}>
          {extra && !typed && <button className="row accent" onClick={() => { setOpen(false); input.current?.blur(); extra.run() }}><Icon name="locate" size={18} /><span>{extra.label}</span></button>}
          <ul id={id} role="listbox" aria-label="Places">
            {list.map((p, i) => (
              <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === index} className="row" onMouseMove={() => setIndex(i)} onClick={() => pick(p)}>
                <span className="grow"><b>{p.name}</b><small>{[p.kind, p.detail].filter(Boolean).join(' · ')}</small></span>
              </li>
            ))}
          </ul>
          {typed && status === 'loading' && !list.length && <p className="note">Searching…</p>}
          {typed && status === 'done' && !list.length && <p className="note">Nothing found for “{query}”. Try a nearby town or a full address.</p>}
          {typed && status === 'error' && <p className="note">Search isn’t responding. Check your connection and try again.</p>}
        </div>
      )}
    </div>
  )
}
