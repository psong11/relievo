import { create } from 'zustand'
import type { Place } from './lib/api'
import type { RampId, Range } from './map/ramps'
import { THEMES, type ThemeId, type ThemeState } from './map/themes'

/** Something clicked on an overlay: a port, quake, volcano or live event. */
export interface Feature { layer: 'port' | 'quake' | 'volcano' | 'event'; at: [number, number]; props: Record<string, string | number | null> }

export interface State extends ThemeState {
  ports: boolean; hazards: boolean
  dark: boolean; ramp: RampId; fit: boolean; fitRange: Range | null
  terrain: boolean; exaggeration: number; contours: boolean; labels: boolean
  site: Place | null; feature: Feature | null
  saved: Place[]; recent: Place[]; toast: string | null
}

const KEY = 'relievo-2'
const stored: Partial<State> = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
})()
const linked = new URLSearchParams(location.search)
const map = linked.get('map'), theme = (map === 'livestock' ? 'crops' : map) as ThemeId | null

export const useStore = create<State>(() => ({
  theme: 'crops', food: 'crops', animal: 'main', crop: 'best', when: 'grown', soilView: 'type', riskView: 'risk', safeOnly: false, ports: false, hazards: false,
  dark: matchMedia('(prefers-color-scheme: dark)').matches, ramp: 'atlas', fit: false,
  terrain: true, exaggeration: 1.3, contours: false, labels: true,
  units: /^en-(US|LR)$/.test(navigator.language) ? 'imperial' : 'metric',
  saved: [], recent: [],
  ...stored,
  ...(THEMES.some((t) => t.id === theme) ? { theme: theme! } : {}),
  ...(map === 'livestock' ? { food: 'livestock' as const } : map === 'crops' ? { food: 'crops' as const } : {}),
  fitRange: null, site: null, feature: null, toast: null,
}))
export const set = useStore.setState
export const get = useStore.getState

const PERSIST = ['theme', 'food', 'animal', 'crop', 'when', 'soilView', 'riskView', 'safeOnly', 'ports', 'hazards', 'dark', 'ramp', 'fit', 'terrain', 'exaggeration', 'contours', 'labels', 'units', 'saved', 'recent'] as const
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
