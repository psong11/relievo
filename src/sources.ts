import { RISK_STEPS, UNSAFE, type ThemeState } from './map/themes'

/** The one list of sources. Labels, the Sources page and the map credits all read from here. */
export interface Source {
  name: string
  /** Shortest clear name, for the links beside maps and reports. */
  short: string; publisher: string; url: string; used: string
  /** What sort of evidence this is, in one word for labels. */
  kind: 'Modeled' | 'Expert map' | 'Recorded' | 'Imagery'
  years: string; detail: string
  /** Cell size on this map, for labels, where the original was finer or drawn as shapes. */
  here?: string; license: string; licenseUrl?: string
  /** Set when the terms restrict reuse. */
  restricted?: string
  /** Day the copy in public/data was downloaded, or null when the app reads the service live. */
  copied: string | null
  limits?: string
}
const COPIED = 'December 30, 2026'

export const SOURCES = {
  glw: {
    name: 'FAO Gridded Livestock of the World 4', short: 'FAO', publisher: 'UN Food and Agriculture Organization', url: 'https://www.fao.org/livestock-systems/global-distributions/en/', used: 'Where cattle, buffalo, sheep, goats, pigs and chickens are kept',
    kind: 'Modeled', years: '2020', detail: '9 km cells', license: 'CC BY 4.0', licenseUrl: 'https://data.apps.fao.org/catalog/dataset/9d1e149b-d63f-4213-978b-317a8eb42d02', copied: COPIED,
    limits: 'Livestock counts for districts and countries, spread across the land by a model. It shows regions well but not single farms. Horses, camels, ducks and turkeys are not included.',
  },
  cropgrids: {
    name: 'CROPGRIDS v1.08', short: 'CROPGRIDS', publisher: 'Tang and others, 2024, with FAO’s Statistics Division', url: 'https://doi.org/10.1038/s41597-024-03247-7', used: 'What farmers harvest now',
    kind: 'Modeled', years: 'Around 2020', detail: '5.6 km, reduced here to 9 km', here: 'Totals within about 25 km', license: 'CC BY 4.0', licenseUrl: 'https://figshare.com/articles/dataset/CROPGRIDS/22491997', copied: COPIED,
    limits: 'Blends 28 crop maps and matches them to national statistics for 2020. Some crops still rely on where they were grown around 2000, so minor crops can be misplaced. Grazing land is not included.',
  },
  gaez: {
    name: 'FAO GAEZ v5', short: 'FAO', publisher: 'UN Food and Agriculture Organization, with IIASA', url: 'https://www.fao.org/gaez', used: 'Yield each crop could reach, today and in the 2050s',
    kind: 'Modeled', years: '2001–2020 and 2041–2060', detail: '9 km cells', license: 'CC BY 4.0', licenseUrl: 'https://data.apps.fao.org/catalog/dataset/suitability-and-attainable-yield-gaez-v-5', copied: COPIED,
    limits: 'Assumes rain-fed farming with modern inputs. The 2050s use a high-emissions pathway (SSP3-7.0) averaged over several climate models. Built-up land scores near zero.',
  },
  soilgrids: {
    name: 'ISRIC SoilGrids 2.0', short: 'ISRIC', publisher: 'ISRIC, World Soil Information', url: 'https://soilgrids.org', used: 'Soil type, acidity, carbon and clay',
    kind: 'Modeled', years: 'Released 2020', detail: '250 m, reduced here to 9 km', here: '9 km cells', license: 'CC BY 4.0', licenseUrl: 'https://data.isric.org/geonetwork/srv/api/records/c4dc161c-d62d-11ea-a1a3-292680b15169', copied: COPIED,
    limits: 'Predicted from soil samples and satellite data, so it is weakest where few samples exist. Acidity, carbon and clay describe the top 5 cm only.',
  },
  aqueduct: {
    name: 'WRI Aqueduct 4.0', short: 'WRI', publisher: 'World Resources Institute', url: 'https://www.wri.org/data/aqueduct-global-maps-40-data', used: 'Water stress, groundwater decline, drought and flooding',
    kind: 'Modeled', years: 'Released 2023', detail: 'River basins, drawn here at 9 km', here: '9 km cells', license: 'Creative Commons, with credit', licenseUrl: 'https://www.wri.org/aqueduct/faq', copied: COPIED,
    limits: 'Water stress covers 1979–2019. The other measures use their own periods. One value covers a whole basin, so it can miss local differences.',
  },
  resolve: {
    name: 'RESOLVE Ecoregions 2017', short: 'RESOLVE', publisher: 'RESOLVE, served by UNEP-WCMC', url: 'https://ecoregions.appspot.com', used: 'Natural habitats, and how much is left and protected',
    kind: 'Expert map', years: '2017', detail: '847 regions, drawn here at 9 km', here: '9 km cells', license: 'CC BY 4.0', licenseUrl: 'https://ecoregions.appspot.com', copied: COPIED,
    limits: 'Shows what would grow without people. Each region gets a single status, so an intact valley and a cleared one can look the same.',
  },
  macrostrat: {
    name: 'Macrostrat', short: 'Macrostrat', publisher: 'University of Wisconsin–Madison', url: 'https://macrostrat.org', used: 'Rock age and type',
    kind: 'Expert map', years: 'Varies by map', detail: 'Varies by region', license: 'CC BY 4.0', licenseUrl: 'https://macrostrat.org/about', copied: null,
    limits: 'Stitched together from many geological surveys, so detail changes at some borders.',
  },
  portwatch: {
    name: 'IMF PortWatch', short: 'IMF', publisher: 'International Monetary Fund, from UN Global Platform ship tracking', url: 'https://portwatch.imf.org', used: 'Ports, straits, ship calls and cargo',
    kind: 'Modeled', years: 'Yearly average, 2019–2025', detail: 'Individual ports', license: 'IMF terms', licenseUrl: 'https://www.imf.org/external/terms.htm', copied: null,
    restricted: 'Copying or republishing it in bulk needs IMF permission.', limits: 'Estimated from ship tracking signals. Ships with trackers off are missed.',
  },
  usgs: {
    name: 'USGS Earthquakes', short: 'USGS', publisher: 'US Geological Survey', url: 'https://earthquake.usgs.gov', used: 'Earthquakes over magnitude 4.5',
    kind: 'Recorded', years: 'Last 30 days', detail: 'Individual quakes', license: 'US public domain', copied: null,
  },
  eonet: {
    name: 'NASA EONET', short: 'NASA', publisher: 'NASA Earth Observatory', url: 'https://eonet.gsfc.nasa.gov', used: 'Open wildfires, storms and other events',
    kind: 'Recorded', years: 'Last 30 days', detail: 'Individual events', license: 'NASA open data', copied: null,
    limits: 'Gathered from several agencies. Locations are approximate, and some regions report more than others.',
  },
  gvp: {
    name: 'Smithsonian GVP', short: 'Smithsonian', publisher: 'Global Volcanism Program, Smithsonian Institution', url: 'https://volcano.si.edu', used: 'Volcanoes and their last eruption',
    kind: 'Recorded', years: 'About the last 12,000 years', detail: '1,206 volcanoes', license: 'Smithsonian terms', licenseUrl: 'https://www.si.edu/termsofuse', copied: COPIED,
    restricted: 'Non-commercial use only.',
  },
  plates: {
    name: 'Bird 2003', short: 'Bird 2003', publisher: 'Peter Bird; digital version by Hugo Ahlenius', url: 'https://github.com/fraxen/tectonicplates', used: 'Plate edges',
    kind: 'Expert map', years: '2003', detail: 'Simplified lines', license: 'ODC-By 1.0', licenseUrl: 'https://opendatacommons.org/licenses/by/1-0/', copied: COPIED,
  },
  mapterhorn: {
    name: 'Mapterhorn', short: 'Mapterhorn', publisher: 'Mapterhorn', url: 'https://mapterhorn.com/attribution', used: 'Land height up close',
    kind: 'Recorded', years: 'Varies by region', detail: 'Varies by region', license: 'Varies by region', licenseUrl: 'https://mapterhorn.com/attribution', copied: null,
  },
  terrain: {
    name: 'Terrain Tiles', short: 'Tilezen', publisher: 'Tilezen, hosted by Amazon Web Services', url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md', used: 'Land height from afar, and the ocean floor',
    kind: 'Recorded', years: 'Varies by region', detail: 'Varies by region', license: 'Varies by region', licenseUrl: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md', copied: null,
    limits: 'Much of the ocean floor is estimated from gravity, not measured by ship.',
  },
  eox: {
    name: 'Sentinel-2 cloudless 2020', short: 'EOX', publisher: 'EOX, from Copernicus satellite data', url: 'https://s2maps.eu', used: 'Satellite map',
    kind: 'Imagery', years: '2020', detail: '10 m', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/', copied: null,
    restricted: 'Non-commercial use only.',
  },
  osm: {
    name: 'OpenStreetMap', short: 'OpenStreetMap', publisher: 'OpenStreetMap contributors, served by OpenFreeMap and Photon', url: 'https://www.openstreetmap.org/copyright', used: 'Place names, borders, roads, lakes and search',
    kind: 'Recorded', years: 'Updated often', detail: 'Street level', license: 'ODbL', licenseUrl: 'https://www.openstreetmap.org/copyright', copied: null,
  },
} satisfies Record<string, Source>
export type SourceId = keyof typeof SOURCES
export const source = (id: SourceId): Source => SOURCES[id]

/** Numbers and groupings Relievo makes itself. None of them can be looked up at the source. */
export interface Method { name: string; link: string; how: string[]; from: SourceId[]; care: string }
export const METHODS = {
  livestock: {
    name: 'Livestock compared by size', link: 'Our calculation', from: ['glw'],
    how: ['In a site report, average the number of each animal per area of land within about 25 km.', 'Convert to tropical livestock units, a standard measure of animal size: cattle and buffalo 0.7, pigs 0.2, sheep and goats 0.1, chickens 0.01.', 'The animal with the most units is the main one. The total is compared with the average for all land on Earth.', '“Denser than 99%” compares that animal’s density with every other place on land.'],
    care: 'One set of sizes is used everywhere, though cattle in some countries are far heavier than in others. It counts animals alive at one time, not meat, milk or eggs produced in a year. It shows where animals are, not how they are raised.',
  },
  grown: {
    name: 'Crops grown now', link: 'Our calculation', from: ['cropgrids'],
    how: ['Add up the harvested area of each crop. Closely related crops, such as oranges and lemons, are counted together.', 'In a site report, divide by all harvested area within about 25 km. If under 2% of that land is harvested, no crops are listed.', 'On the map, color each 9 km cell by its largest crop, leaving out cells where under 2% of the land is harvested.'],
    care: 'It counts area, not value or tonnes. Land harvested twice a year counts twice.',
  },
  'crop-score': {
    name: 'Growing potential', link: 'Our calculation', from: ['gaez'],
    how: ['Take the yield a crop could reach in each 9 km cell.', 'Divide by that crop’s top yield today, set at the best 1% of land where it grows.', 'Cap at 100% and round to the nearest 4. The 2050s are measured against the same top yield.'],
    care: 'It is not what farmers plant. It compares land for one crop, so a high score does not make that crop a better choice than another. It ignores irrigation, price and demand, so irrigated crops such as rice can score below what farmers achieve. Rice uses the better of flooded and dry fields.',
  },
  'leading-crop': {
    name: 'Highest potential', link: 'Our calculation', from: ['gaez'],
    how: ['Compare the growing potential of each crop in a cell, before the cap at 100%.', 'Pick the highest. If none reaches 20%, the cell is left blank.'],
    care: 'Several crops are often close, so open a site report to see the runners-up.',
  },
  'good-land': {
    name: 'Good land worldwide', link: 'Our calculation', from: ['gaez'],
    how: ['Add up the area of every cell where the crop scores at least 50%.'],
    care: 'It counts forests and protected land too, so it is not land free to farm.',
  },
  pressure: {
    name: 'Ecological pressure', link: 'Our calculation', from: ['aqueduct', 'resolve', 'gaez'],
    how: [
      'Score six things from 0 to 100: water stress, groundwater decline, drought, flooding (the worse of river and coast), habitat loss, and how much the best crop score falls by the 2050s (a drop of 30 points or more counts as 100).',
      'Take the plain average. At least three of the six must be known.',
      `Name the result: ${RISK_STEPS.map(([max, name], i) => `${name.toLowerCase()} ${i ? `from ${RISK_STEPS[i - 1][0]}` : `under ${max}`}`).join(', ')}.`,
    ],
    care: `All six count equally, which is a judgment call. Deserts with little water use count as fully water-stressed. Soil erosion is not included. “Hide high-pressure land” hides ${UNSAFE} and up.`,
  },
  'soil-family': {
    name: 'Soil family', link: 'Our grouping', from: ['soilgrids'],
    how: ['Take the most likely of 30 official soil groups in each cell.', 'Sort the groups into 13 families by what they mean for growing.'],
    care: 'The official group name is shown beside the family. The family names and descriptions are Relievo’s.',
  },
  surroundings: {
    name: 'Built-up spots', link: 'Our calculation', from: ['gaez'],
    how: ['Where a cell scores under half of what is typical around it, use the middle value of its neighbors, from 25 km out to about 90 km.'],
    care: 'The site report says so whenever this happens.',
  },
} satisfies Record<string, Method>
export type MethodId = keyof typeof METHODS

export interface Cite { ids: SourceId[]; years?: string; method?: MethodId }
/** What the active map is drawn from. */
export function citeTheme(s: ThemeState): Cite {
  switch (s.theme) {
    case 'crops': return s.food === 'livestock' ? { ids: ['glw'], method: s.animal === 'main' || s.animal === 'all' ? 'livestock' : undefined } : s.when === 'grown' ? { ids: ['cropgrids'], method: 'grown' } : { ids: ['gaez'], years: s.when === 'now' ? '2001–2020' : s.when === 'fut' ? '2041–2060' : '2041–2060 against 2001–2020', method: s.crop === 'best' ? 'leading-crop' : 'crop-score' }
    case 'soil': return { ids: ['soilgrids'], method: s.soilView === 'type' ? 'soil-family' : undefined }
    case 'risk': return s.riskView === 'risk' ? { ids: ['aqueduct', 'resolve', 'gaez'], method: 'pressure' } : { ids: [s.riskView === 'nature' ? 'resolve' : 'aqueduct'] }
    case 'life': return { ids: ['resolve'] }
    case 'geology': return { ids: ['macrostrat'] }
    case 'terrain': return { ids: ['mapterhorn', 'terrain'] }
    case 'satellite': return { ids: ['eox'] }
  }
}
export const credit = (...ids: SourceId[]) => ids.map((id) => `<a href="${SOURCES[id].url}" target="_blank" rel="noreferrer">${SOURCES[id].name}</a>`).join(', ')
