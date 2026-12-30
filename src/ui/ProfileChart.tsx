import { useEffect, useMemo, useState } from 'react'
import { elevation, length } from '../lib/format'
import { gradeColor, mark } from '../map/engine'
import { useStore, type Profile } from '../store'

const W = 320, H = 84

export function ProfileChart({ profile: p }: { profile: Profile }) {
  const units = useStore((s) => s.units)
  const [i, setI] = useState<number | null>(null)
  const { x, y, segments } = useMemo(() => {
    const lo = Math.min(...p.ele), hi = Math.max(...p.ele, lo + 30)
    const x = (k: number) => (p.d[k] / p.total) * W, y = (k: number) => H - 6 - ((p.ele[k] - lo) / (hi - lo)) * (H - 16)
    const segments = p.ele.slice(1).map((_, k) => ({
      d: `M${x(k)} ${H}V${y(k)}L${x(k + 1) + 0.4} ${y(k + 1)}V${H}z`, color: gradeColor((p.ele[k + 1] - p.ele[k]) / (p.d[k + 1] - p.d[k] || 1)),
    }))
    return { x, y, segments }
  }, [p])
  useEffect(() => () => mark('probe', null), [p])
  const show = (k: number | null) => { setI(k); mark('probe', k === null ? null : p.at[k]) }

  return (
    <figure className="profile">
      <figcaption>
        {i === null ? <><b>Up {elevation(p.up, units)}</b><span>Down {elevation(p.down, units)}</span></>
          : <><b>{elevation(p.ele[i], units)}</b><span>at {length(p.d[i], units)}</span></>}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Elevation profile: ${elevation(p.up, units)} of climbing`}
        onPointerMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect(), n = p.d.length - 1
          show(Math.max(0, Math.min(n, Math.round(((e.clientX - b.left) / b.width) * n))))
        }}
        onPointerLeave={() => show(null)}>
        {segments.map((s, k) => <path key={k} d={s.d} fill={s.color} />)}
        {i !== null && <path d={`M${x(i)} ${y(i)}V${H}`} stroke="var(--ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="grades">{[[0, 'Under 3%'], [0.04, '3–6%'], [0.08, '6–10%'], [0.2, 'Over 10%']].map(([g, t]) => <span key={t}><i style={{ background: gradeColor(g as number) }} />{t}</span>)}</div>
    </figure>
  )
}
