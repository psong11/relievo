import { create } from 'zustand'
import type { Mode, Place, Route } from './lib/api'
import type { LngLat } from './lib/geo'
import type { CategoryId } from './map/categories'
import type { RampId, Range } from './map/ramps'
import type { Base, Units } from './map/style'

export interface Profile { d: number[]; ele: number[]; at: LngLat[]; up: number; down: number; total: number }
export type Panel = 'home' | 'place' | 'directions' | 'nearby'
type Load = 'idle' | 'loading' | 'error'

export interface State {
  base: Base; dark: boolean; ramp: RampId; fit: boolean; fitRange: Range | null
  terrain: boolean; exaggeration: number; contours: boolean; buildings: boolean; labels: boolean; units: Units
  panel: Panel; place: Place | null; category: CategoryId | null; nearby: Place[]
  from: Place | null; to: Place | null; mode: Mode; routes: Route[]; active: number; routeState: Load; profile: Profile | null
  saved: Place[]; recent: Place[]; toast: string | null
}

const KEY = 'relievo'
const stored: Partial<State> = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
})()
const linked = new URLSearchParams(location.search).get('view') as Base | null

export const useStore = create<State>(() => ({
  base: 'relief', dark: matchMedia('(prefers-color-scheme: dark)').matches, ramp: 'atlas', fit: false,
  terrain: true, exaggeration: 1.3, contours: true, buildings: true, labels: true,
  units: /^en-(US|LR)$/.test(navigator.language) ? 'imperial' : 'metric',
  saved: [], recent: [],
  ...stored,
  ...(linked && ['relief', 'streets', 'satellite'].includes(linked) ? { base: linked } : {}),
  fitRange: null, panel: 'home', place: null, category: null, nearby: [],
  from: null, to: null, mode: 'car', routes: [], active: 0, routeState: 'idle', profile: null, toast: null,
}))
export const set = useStore.setState
export const get = useStore.getState

const PERSIST = ['base', 'dark', 'ramp', 'fit', 'terrain', 'exaggeration', 'contours', 'buildings', 'labels', 'units', 'saved', 'recent'] as const
useStore.subscribe((s, p) => {
  if (PERSIST.every((k) => s[k] === p[k])) return
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(PERSIST.map((k) => [k, s[k]])))) } catch { /* storage full or blocked */ }
})

let timer = 0
export function toast(message: string) {
  set({ toast: message })
  clearTimeout(timer)
  timer = window.setTimeout(() => set({ toast: null }), 3500)
}
