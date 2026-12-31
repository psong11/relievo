// Written by scripts/build_animals.py. Order matches the numbers in public/data/animals and animal-main.
/** size: livestock units per animal. heads: world total. top5, top1: animals per km² exceeded on only 5% and 1% of the world's land. */
export const ANIMALS = [
  { id: 'cattle', name: 'Cattle', size: 0.7, heads: 1530000000, top5: 55.5, top1: 118 },
  { id: 'buffalo', name: 'Buffalo', size: 0.7, heads: 204000000, top5: 2.73, top1: 34.9 },
  { id: 'sheep', name: 'Sheep', size: 0.1, heads: 1240000000, top5: 48.6, top1: 121 },
  { id: 'goats', name: 'Goats', size: 0.1, heads: 1130000000, top5: 42.4, top1: 124 },
  { id: 'pigs', name: 'Pigs', size: 0.2, heads: 955000000, top5: 29.5, top1: 147 },
  { id: 'chickens', name: 'Chickens', size: 0.01, heads: 25900000000, top5: 814, top1: 3.57e+03 },
] as const
/** Average livestock units per km² of land worldwide. */
export const AVERAGE = 13.7
/** Grids store this times ln(1 + density). */
export const SCALE = 20
