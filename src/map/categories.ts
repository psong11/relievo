export type CategoryId = 'food' | 'cafe' | 'shop' | 'stay' | 'transit' | 'nature' | 'culture' | 'civic' | 'fuel'

/** Colour, a 16x16 glyph, and the OpenMapTiles POI classes each category covers. */
export const CATEGORIES: Record<CategoryId, { name: string; color: string; glyph: string; classes: string[] }> = {
  food: { name: 'Restaurants', color: '#c4502e', glyph: 'M4 2v4a2 2 0 0 0 4 0V2M6 2v12M11.5 14V2c-2 1-2 6 0 6.5', classes: ['restaurant', 'fast_food', 'ice_cream'] },
  cafe: { name: 'Coffee & bars', color: '#8a5a34', glyph: 'M3 6h8v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM11 7h1a1.5 1.5 0 0 1 0 3h-1M6 1.5v2M9 1.5v2', classes: ['cafe', 'bar', 'beer', 'bakery'] },
  shop: { name: 'Shops', color: '#b07a12', glyph: 'M3 5h10l-1 9H4zM5.5 7V4a2.5 2.5 0 0 1 5 0v3', classes: ['shop', 'grocery', 'clothing_store', 'alcohol_shop', 'furniture', 'hairdresser', 'laundry'] },
  stay: { name: 'Places to stay', color: '#7a4b8f', glyph: 'M2 3v10M2 10h12v3M14 10V8a2 2 0 0 0-2-2H7v4M4.5 7.5h.1', classes: ['lodging', 'campsite'] },
  transit: { name: 'Transit', color: '#2c6491', glyph: 'M4 3h8v8H4zM4 7h8M5 11l-1.5 3M11 11l1.5 3', classes: ['railway', 'bus', 'airport', 'ferry_terminal', 'harbor', 'bicycle_rental', 'aerialway'] },
  nature: { name: 'Parks', color: '#3b7d4c', glyph: 'M8 1.5 4 7h2l-3 4h10l-3-4h2zM8 11v3.5', classes: ['park', 'garden', 'playground', 'zoo', 'golf', 'stadium', 'pitch', 'swimming', 'sports_centre', 'picnic_site', 'information'] },
  culture: { name: 'Sights', color: '#a33c63', glyph: 'M2 6 8 2l6 4zM4 6v6M8 6v6M12 6v6M2 14h12', classes: ['museum', 'castle', 'attraction', 'art_gallery', 'theatre', 'cinema', 'library', 'monument', 'place_of_worship', 'music'] },
  civic: { name: 'Services', color: '#56657a', glyph: 'M8 3v10M3 8h10', classes: ['hospital', 'pharmacy', 'doctors', 'dentist', 'school', 'college', 'post', 'bank', 'town_hall', 'police', 'fire_station', 'office', 'veterinary'] },
  fuel: { name: 'Fuel & charging', color: '#33808a', glyph: 'M3 14V3h6v11M2 14h8M4.5 5.5h3M9 8h2v4a1 1 0 0 0 2 0V6l-2-2', classes: ['fuel', 'charging_station', 'car'] },
}
export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[]
export const categoryOf = (cls: string): CategoryId | undefined =>
  CATEGORY_IDS.find((id) => CATEGORIES[id].classes.includes(cls))
