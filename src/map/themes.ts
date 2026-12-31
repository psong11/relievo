import { areaUnit, density } from '../lib/format'
import { ANIMALS, SCALE } from './animals'
import { GROWN } from './grown'
import { mix } from './ramps'
import type { Units } from './style'

export type ThemeId = 'crops' | 'soil' | 'risk' | 'life' | 'geology' | 'terrain' | 'satellite'
export const THEMES: { id: ThemeId; name: string; ask: string }[] = [
  { id: 'crops', name: 'Food production', ask: 'Crops and livestock around the world' },
  { id: 'soil', name: 'Soil', ask: 'Soil type, acidity and organic matter' },
  { id: 'risk', name: 'Ecological risk', ask: 'Where land and water are under pressure' },
  { id: 'life', name: 'Ecosystems', ask: 'Natural habitats of the world' },
  { id: 'geology', name: 'Geology', ask: 'The age of the rock below' },
  { id: 'terrain', name: 'Terrain', ask: 'Land height and ocean depth' },
  { id: 'satellite', name: 'Satellite', ask: 'The surface seen from orbit' },
]

export type AnimalId = (typeof ANIMALS)[number]['id']
/** Order matches ANIMALS. */
export const ANIMAL_COLORS = ['#a8501f', '#5a45a0', '#4aa3df', '#00805f', '#dd6f97', '#e5a823']
/** Livestock units to the number of cattle that would weigh the same on the land. */
const CATTLE = ANIMALS[0].size
export const packed = (perKm2: number) => Math.log1p(perKm2) * SCALE
export const unpacked = (v: number) => Math.expm1(v / SCALE)

export type CropId = 'wheat' | 'barley' | 'maize' | 'rice' | 'sorghum' | 'millet' | 'potato' | 'cassava' | 'sweetpotato' | 'soybean' | 'groundnut' | 'chickpea'
  | 'beans' | 'sunflower' | 'cotton' | 'sugarcane' | 'oilpalm' | 'coffee' | 'cocoa' | 'tea' | 'banana' | 'olive' | 'citrus'

const GROUPS = [
  { name: 'Wheat and barley', color: '#d9b02c' }, { name: 'Maize', color: '#dc5a2e' }, { name: 'Rice', color: '#0f9dbb' },
  { name: 'Sorghum and millet', color: '#a8552f' }, { name: 'Potato', color: '#7d5bb5' }, { name: 'Cassava and sweet potato', color: '#de7299' },
  { name: 'Beans, soy and nuts', color: '#3f8f35' }, { name: 'Sunflower, cotton, sugar', color: '#b0bf3a' }, { name: 'Tree crops', color: '#00775a' },
] as const
/** The same colors for what is actually farmed. That data also covers fodder, vegetables and fruit. */
const GROWN_GROUPS = [
  { ...GROUPS[0], name: 'Wheat, barley, oats' }, GROUPS[1], GROUPS[2], GROUPS[3], GROUPS[4], { ...GROUPS[5], name: 'Cassava, yams, other roots' }, GROUPS[6],
  { ...GROUPS[7], name: 'Oilseeds, cotton, sugar' }, { ...GROUPS[8], name: 'Tree crops, fruit and nuts' }, { name: 'Hay and fodder', color: '#97a3ad' }, { name: 'Vegetables and spices', color: '#5b6fb8' },
]
/** Order matches the grids written by scripts/build_data.py. */
export const CROPS: { id: CropId; name: string; group: number }[] = [
  { id: 'wheat', name: 'Wheat', group: 0 }, { id: 'barley', name: 'Barley', group: 0 }, { id: 'maize', name: 'Maize', group: 1 }, { id: 'rice', name: 'Rice', group: 2 },
  { id: 'sorghum', name: 'Sorghum', group: 3 }, { id: 'millet', name: 'Pearl millet', group: 3 }, { id: 'potato', name: 'Potato', group: 4 },
  { id: 'cassava', name: 'Cassava', group: 5 }, { id: 'sweetpotato', name: 'Sweet potato', group: 5 }, { id: 'soybean', name: 'Soybean', group: 6 },
  { id: 'groundnut', name: 'Peanut', group: 6 }, { id: 'chickpea', name: 'Chickpea', group: 6 }, { id: 'beans', name: 'Beans', group: 6 },
  { id: 'sunflower', name: 'Sunflower', group: 7 }, { id: 'cotton', name: 'Cotton', group: 7 }, { id: 'sugarcane', name: 'Sugarcane', group: 7 },
  { id: 'oilpalm', name: 'Oil palm', group: 8 }, { id: 'coffee', name: 'Coffee', group: 8 }, { id: 'cocoa', name: 'Cocoa', group: 8 }, { id: 'tea', name: 'Tea', group: 8 },
  { id: 'banana', name: 'Banana', group: 8 }, { id: 'olive', name: 'Olive', group: 8 }, { id: 'citrus', name: 'Citrus', group: 8 },
]

/** The 30 WRB soil groups, gathered into families by what they mean for growing. */
export const SOIL_FAMILIES = [
  { name: 'Dark grassland soil', color: '#4a3a31', about: 'Deep, rich in organic matter and naturally fertile. Among the best farmland there is.' },
  { name: 'Clay-rich temperate soil', color: '#b0793f', about: 'Fertile, with clay below that holds water and nutrients. Good for most field crops.' },
  { name: 'Weathered tropical soil', color: '#c0452f', about: 'Old, acid and leached. Productive with lime and fertilizer, quick to degrade without cover.' },
  { name: 'Young soil', color: '#d8b172', about: 'Still forming, so quality varies with the parent rock. Often good with care.' },
  { name: 'River soil', color: '#4c9a94', about: 'Laid down by floods. Usually fertile and easy to work, but flood-prone.' },
  { name: 'Sandy or acid forest soil', color: '#e6d98f', about: 'Drains fast and holds few nutrients. Needs steady inputs, suits roots and trees.' },
  { name: 'Thin, stony soil', color: '#9a9a94', about: 'Shallow over rock. Better kept as grazing or forest than plowed.' },
  { name: 'Dryland soil', color: '#efc4a0', about: 'Lime or gypsum builds up under low rainfall. Can produce well with irrigation.' },
  { name: 'Salty soil', color: '#c77fb4', about: 'Salt or sodium limits most crops. Needs drainage and salt-tolerant plants.' },
  { name: 'Wet or peat soil', color: '#46608f', about: 'Waterlogged. Draining it can release large amounts of stored carbon.' },
  { name: 'Frozen soil', color: '#a9cde0', about: 'Permafrost near the surface. Not farmable, and unstable as it thaws.' },
  { name: 'Volcanic soil', color: '#6d4a86', about: 'Light and very fertile, though it can lock up phosphorus.' },
  { name: 'Cracking clay', color: '#5b6b35', about: 'Swells when wet and cracks when dry. Fertile but hard to work at the wrong time.' },
]
export const SOILS: [name: string, family: number][] = [
  ['Acrisols', 2], ['Albeluvisols', 1], ['Alisols', 2], ['Andosols', 11], ['Arenosols', 5], ['Calcisols', 7], ['Cambisols', 3], ['Chernozems', 0], ['Cryosols', 10], ['Durisols', 7],
  ['Ferralsols', 2], ['Fluvisols', 4], ['Gleysols', 9], ['Gypsisols', 7], ['Histosols', 9], ['Kastanozems', 0], ['Leptosols', 6], ['Lixisols', 2], ['Luvisols', 1], ['Nitisols', 2],
  ['Phaeozems', 0], ['Planosols', 9], ['Plinthosols', 2], ['Podzols', 5], ['Regosols', 3], ['Solonchaks', 8], ['Solonetz', 8], ['Stagnosols', 9], ['Umbrisols', 0], ['Vertisols', 12],
]
export const BIOMES: { name: string; color: string }[] = [
  { name: 'Rock and ice', color: '#d5dbe0' }, { name: 'Tropical rainforest', color: '#14603f' }, { name: 'Tropical dry forest', color: '#8f9a3c' }, { name: 'Tropical conifer forest', color: '#4f8f78' },
  { name: 'Temperate broadleaf forest', color: '#5fa052' }, { name: 'Temperate conifer forest', color: '#2f7f86' }, { name: 'Boreal forest', color: '#54749a' }, { name: 'Tropical savanna', color: '#e0a83c' },
  { name: 'Temperate grassland', color: '#dcd07c' }, { name: 'Flooded grassland', color: '#62b9c4' }, { name: 'Mountain grassland', color: '#b08cc0' }, { name: 'Tundra', color: '#a9bccb' },
  { name: 'Mediterranean scrub', color: '#cf5f4a' }, { name: 'Desert and dry scrub', color: '#efcfa6' }, { name: 'Mangrove', color: '#b83f7c' },
]

export type SoilView = 'type' | 'ph' | 'carbon'
export type RiskView = 'risk' | 'stress' | 'drought' | 'nature'
/** 'grown' is what farmers harvest today. The rest is modeled potential. */
export type When = 'grown' | 'now' | 'fut' | 'change'
export interface ThemeState { theme: ThemeId; food: 'crops' | 'livestock'; animal: AnimalId | 'main' | 'all'; units: Units; crop: CropId | 'best'; when: When; soilView: SoilView; riskView: RiskView; safeOnly: boolean }

type Stop = [value: number, color: string]
export interface Legend {
  title: string
  note?: string
  classes?: { name: string; color: string }[]
  ramp?: { stops: Stop[]; ends: [string, string] }
}
export interface GridLayer {
  /** Grid files needed; two when the layer shows a difference. */
  files: string[]
  kind: 'class' | 'ramp'
  /** Class value to legend index (class layers), and the text shown under the pointer. */
  index?: (v: number) => number
  read: (v: number) => string
  legend: Legend
}

const level = (names: string[]) => (v: number) => names[Math.min(v, names.length - 1)]
export const RISK_STEPS: [number, string][] = [[16, 'Low'], [30, 'Moderate'], [44, 'Elevated'], [58, 'High'], [101, 'Severe']]
export const riskName = (v: number) => RISK_STEPS.find(([m]) => v < m)![1]
export const UNSAFE = 44
export const STRESS = ['Low', 'Low to medium', 'Medium to high', 'High', 'Extremely high', 'Arid, little water use']
export const DROUGHT = ['Low', 'Low to medium', 'Medium', 'Medium to high', 'High']
export const NATURE = ['No rating', 'Half protected', 'Could reach half protected', 'Could recover', 'Imperiled']
const HEAT = ['#fbe9c6', '#f5c583', '#e8925a', '#cb5a3f', '#8c2b34']
const steps = (names: string[], colors: string[]) => names.map((name, i) => ({ name, color: colors[i] }))

export function gridLayer(s: ThemeState): GridLayer | null {
  if (s.theme === 'crops' && s.food === 'livestock') {
    if (s.animal === 'main') return {
      files: ['animal-main'], kind: 'class', index: (v) => (v < ANIMALS.length ? v : -1), read: (v) => (ANIMALS[v] ? `Mostly ${ANIMALS[v].name.toLowerCase()}` : 'Few or no livestock'),
      legend: { title: 'Main livestock', note: 'Compared by size, so one cow counts as 70 chickens. Blank where livestock are rare.', classes: ANIMALS.map((a, i) => ({ name: a.name, color: ANIMAL_COLORS[i] })) },
    }
    const a = ANIMALS.find((x) => x.id === s.animal), per = areaUnit(s.units), one = a ? 1 : 1 / CATTLE, top = a ? a.top1 * 2 : 300
    const count = (v: number) => density(unpacked(v) * one, s.units)
    return {
      files: [`animal-${s.animal}`], kind: 'ramp',
      read: (v) => (v === 0 ? (a ? `No ${a.name.toLowerCase()}` : 'No livestock') : a ? `${count(v)} ${a.name.toLowerCase()} per ${per}` : `Equal to ${count(v)} cattle per ${per}`).replace(/^u/, 'U'),
      legend: {
        title: a ? `${a.name} per ${per}` : `All livestock, as cattle per ${per}`, note: `${a ? '' : 'Animals are converted by size: 7 sheep or 70 chickens count as one cow. '}Each darker shade is several times denser.`,
        ramp: { stops: [[0, '#eceae0'], [packed(top * 0.01), '#f3dcb4'], [packed(top * 0.07), '#e2a467'], [packed(top * 0.3), '#b85c33'], [packed(top), '#5f2318']], ends: ['None', `${density(top * one, s.units)} or more`] },
      },
    }
  }
  if (s.theme === 'crops') {
    if (s.crop === 'best' && s.when === 'grown') return {
      files: ['best-grown'], kind: 'class', index: (v) => GROWN[v]?.[1] ?? -1, read: (v) => (GROWN[v] ? `Mostly ${GROWN[v][0].toLowerCase()}` : 'Little or no cropland'),
      legend: { title: 'Main crop grown now', note: 'The crop harvested on the most land, around 2020. Blank where under 2% of the land is harvested.', classes: GROWN_GROUPS },
    }
    if (s.crop === 'best') {
      // A leading crop has no meaningful "difference", so the change view falls back to the 2050s.
      return {
        files: [s.when === 'now' ? 'best-now' : 'best-fut'], kind: 'class', index: (v) => (v < CROPS.length ? CROPS[v].group : -1),
        read: (v) => (v < CROPS.length ? `Highest potential: ${CROPS[v].name.toLowerCase()}` : 'No crop does well on rain alone'),
        legend: { title: s.when === 'now' ? 'Highest potential today' : 'Highest potential in the 2050s', note: 'Not what is planted. The crop whose modeled yield comes closest to its own best, on rain alone.', classes: [...GROUPS] },
      }
    }
    const crop = CROPS.find((c) => c.id === s.crop)!
    if (s.when === 'change') return {
      files: [`crop-${s.crop}-fut`, `crop-${s.crop}-now`], kind: 'ramp', read: (v) => (Math.abs(v) < 4 ? 'Little change' : `${v > 0 ? '+' : '−'}${Math.abs(v)} points`),
      legend: { title: `${crop.name}: change in potential by the 2050s`, ramp: { stops: [[-40, '#a63a22'], [-16, '#e2a184'], [0, '#e9e7e0'], [16, '#8fc0b4'], [40, '#1c6f66']], ends: ['Loses ground', 'Gains ground'] } },
    }
    return {
      files: [`crop-${s.crop}-${s.when === 'fut' ? 'fut' : 'now'}`], kind: 'ramp', read: (v) => `Could reach ${v}% of best yield`,
      legend: { title: `${crop.name}: potential ${s.when === 'fut' ? 'in the 2050s' : 'today'}`, note: `Share of the best yield ${crop.name.toLowerCase()} reaches anywhere.`, ramp: { stops: [[0, '#eceae0'], [20, '#d3dfb4'], [50, '#8dbb74'], [75, '#3f8a4e'], [100, '#0f4f38']], ends: ['Won’t grow', 'World’s best'] } },
    }
  }
  if (s.theme === 'soil') {
    if (s.soilView === 'ph') return {
      files: ['ph'], kind: 'ramp', read: (v) => `pH ${(v / 10).toFixed(1)}`,
      legend: { title: 'Soil acidity', note: 'Most crops do best between pH 6 and 7.5.', ramp: { stops: [[42, '#a8412c'], [55, '#e5a57f'], [66, '#ece9dd'], [75, '#8fb4cc'], [88, '#2b5a8a']], ends: ['Acid, 4', 'Alkaline, 9'] } },
    }
    if (s.soilView === 'carbon') return {
      files: ['soc'], kind: 'ramp', read: (v) => `${v * 2} g of carbon per kg`,
      legend: { title: 'Organic carbon in topsoil', note: 'Higher usually means more fertile, and more carbon to lose if disturbed.', ramp: { stops: [[0, '#f3e8d3'], [10, '#dcb98a'], [30, '#aa7a4b'], [80, '#6b452b'], [180, '#331f16']], ends: ['Little', 'A lot'] } },
    }
    return {
      files: ['soil'], kind: 'class', index: (v) => SOILS[v]?.[1] ?? -1, read: (v) => (SOILS[v] ? `${SOIL_FAMILIES[SOILS[v][1]].name} (${SOILS[v][0]})` : 'No soil data'),
      legend: { title: 'Soil family', classes: SOIL_FAMILIES },
    }
  }
  if (s.theme === 'life') return { files: ['biome'], kind: 'class', index: (v) => (v < BIOMES.length ? v : -1), read: (v) => BIOMES[v]?.name ?? '', legend: { title: 'Natural habitat', note: 'What would grow here without people.', classes: BIOMES } }
  if (s.theme === 'risk') {
    if (s.riskView === 'stress') return { files: ['stress'], kind: 'class', index: (v) => v, read: level(STRESS), legend: { title: 'Water stress', note: 'Share of renewable water already used each year.', classes: steps(STRESS, [...HEAT, '#b9b4ad']) } }
    if (s.riskView === 'drought') return { files: ['drought'], kind: 'class', index: (v) => v, read: level(DROUGHT), legend: { title: 'Drought risk', note: 'Combines how dry it gets with who and what is exposed.', classes: steps(DROUGHT, HEAT) } }
    if (s.riskView === 'nature') return { files: ['nature'], kind: 'class', index: (v) => v - 1, read: level(NATURE), legend: { title: 'State of nature', note: 'How much natural habitat is left and protected.', classes: steps(NATURE.slice(1), [HEAT[0], HEAT[1], HEAT[2], HEAT[4]]) } }
    return {
      files: ['risk'], kind: 'class', index: (v) => RISK_STEPS.findIndex(([m]) => v < m), read: (v) => `${riskName(v)} pressure (${v} of 100)`,
      legend: { title: 'Ecological pressure', note: 'Relievo’s own blend: the average of water stress, groundwater decline, drought, flood, habitat loss and crop outlook.', classes: steps(RISK_STEPS.map((x) => x[1]), HEAT) },
    }
  }
  return null
}

export const GEOLOGY_LEGEND: Legend = {
  title: 'Age of surface rock', note: 'Colors follow the international geologic time scale. Click the map to name the rock.',
  classes: [
    { name: 'Quaternary, last 2.6 million years', color: '#f9f97f' },
    { name: 'Neogene, to 23 million', color: '#ffe619' },
    { name: 'Paleogene, to 66 million', color: '#fd9a52' },
    { name: 'Cretaceous, to 145 million', color: '#7fc64e' },
    { name: 'Jurassic, to 201 million', color: '#34b2c9' },
    { name: 'Triassic, to 252 million', color: '#812b92' },
    { name: 'Permian, to 299 million', color: '#f04028' },
    { name: 'Carboniferous, to 359 million', color: '#67a599' },
    { name: 'Devonian, to 419 million', color: '#cb8c37' },
    { name: 'Silurian, to 443 million', color: '#b3e1b6' },
    { name: 'Ordovician, to 487 million', color: '#009270' },
    { name: 'Cambrian, to 539 million', color: '#7fa056' },
    { name: 'Proterozoic, to 2.5 billion', color: '#f73563' },
    { name: 'Archean, older still', color: '#f0047f' },
  ],
}
export const inkFor = (hex: string, dark: boolean) => (dark ? mix(hex, '#0b1524', 0.2) : hex)
