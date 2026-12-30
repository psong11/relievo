"""Turn published datasets into the compact grids Relievo loads.

usage: python scripts/build_data.py <raw-dir>      (fill raw-dir with scripts/fetch-sources.sh first)
needs: numpy rasterio geopandas

Every grid is 4320 x 1728 bytes (5 arc-minutes, about 9 km at the equator), rows from 84N to 60S, gzipped.
"""
import glob, gzip, json, sys, warnings
from pathlib import Path
import numpy as np, pyogrio, rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin

warnings.filterwarnings('ignore')
RAW, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / 'public/data'
W, H, NONE = 4320, 1728, 255
GRID = from_origin(-180, 84, 1 / 12, 1 / 12)
(OUT / 'cells').mkdir(parents=True, exist_ok=True)

# id: GAEZ codes (the better of several is used), in the order the app lists them
CROPS = {
    'wheat': ['WHE'], 'barley': ['BRL'], 'maize': ['MZE'], 'rice': ['RCW', 'RCD'], 'sorghum': ['SRG'], 'millet': ['PML'],
    'potato': ['WPO'], 'cassava': ['CSV'], 'sweetpotato': ['SPO'], 'soybean': ['SOY'], 'groundnut': ['GRD'], 'chickpea': ['CHK'],
    'beans': ['PHB'], 'sunflower': ['SFL'], 'cotton': ['COT'], 'sugarcane': ['SUC'], 'oilpalm': ['OLP'], 'coffee': ['COF'],
    'cocoa': ['COC'], 'tea': ['TEA'], 'banana': ['BAN'], 'olive': ['OLV'], 'citrus': ['CIT'],
}
def save(name, a):
    a = a.astype(np.uint8).copy()
    for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):  # grow one cell seaward, so color meets the drawn coastline
        near = np.roll(a, step, axis); a = np.where(a == NONE, near, a)
    (OUT / f'{name}.bin.gz').write_bytes(gzip.compress(a.tobytes(), 9, mtime=0))
tif = lambda n: rasterio.open(RAW / f'{n}.tif').read(1)

def crop(codes, when):
    return np.max([tif(f'{c}.y.{when}')[72:72 + H] for c in codes], axis=0).astype(np.float32)

now = np.stack([crop(c, 'now') for c in CROPS.values()])
fut = np.stack([crop(c, 'fut') for c in CROPS.values()])
land = now[0] >= 0
# Kilograms cannot be compared between crops, so each becomes 0..1 of the best that crop does anywhere today
# (99th percentile of land where it grows at all).
for i in range(len(CROPS)):
    ref = np.percentile(now[i][now[i] > 0], 99)
    now[i], fut[i] = np.maximum(now[i] / ref, 0), np.maximum(fut[i] / ref, 0)

def percent(a):  # 0..1 -> 0..100 in steps of 4; the coarser step halves the download
    return np.where(land, np.rint(np.minimum(a, 1) * 25) * 4, NONE).astype(np.uint8)

def best(stack):  # leading crop, from uncapped values so the very best land does not tie; only where it reaches a fifth of its own best
    return np.where(land & (stack.max(0) >= .2), stack.argmax(0), np.where(land, 254, NONE)).astype(np.uint8)

# ---- soils ----
SOILS = 'Acrisols Albeluvisols Alisols Andosols Arenosols Calcisols Cambisols Chernozems Cryosols Durisols Ferralsols Fluvisols Gleysols Gypsisols Histosols Kastanozems Leptosols Lixisols Luvisols Nitisols Phaeozems Planosols Plinthosols Podzols Regosols Solonchaks Solonetz Stagnosols Umbrisols Vertisols'.split()
chance = np.stack([tif(f'wrb-{s}') for s in SOILS]); chance[(chance < 0) | (chance > 100)] = 0
soil = np.where(chance.max(0) > 0, chance.argmax(0), NONE)
scaled = lambda n, d, top: np.where(tif(n) > 0, np.clip(np.rint(tif(n) / d), 0, top), NONE)
ph, soc, clay = scaled('ph', 1, 120), scaled('soc', 20, 250), scaled('clay', 10, 100)  # pH x10, g/kg /2, %

# ---- ecoregions (RESOLVE 2017) ----
feats = [f for p in sorted(glob.glob(str(RAW / 'eco*.json'))) for f in json.load(open(p))['features'] if f['geometry']]
ids = sorted({int(f['properties']['eco_id']) for f in feats}); index = {e: i for i, e in enumerate(ids)}
burn = lambda get: rasterize(((f['geometry'], get(f['properties'])) for f in feats), (H, W), fill=65535, transform=GRID, dtype='uint16', all_touched=False)
eco = burn(lambda p: index[int(p['eco_id'])])
props = {int(f['properties']['eco_id']): f['properties'] for f in feats}
biome_of = np.array([int(props[e]['biome_num'] or 0) if int(props[e]['biome_num'] or 0) <= 14 else 0 for e in ids] + [NONE], dtype=np.uint8)
nnh_of = np.array([int(props[e]['nnh'] or 0) for e in ids] + [NONE], dtype=np.uint8)
slot = np.where(eco == 65535, len(ids), eco)
biome, nature = biome_of[slot], nnh_of[slot]

# ---- water (WRI Aqueduct 4.0) ----
gdb = '/vsizip/' + str(RAW / 'aqueduct.zip') + '/Aqueduct40_waterrisk_download_Y2023M07D05/GDB/Aq40_Y2023D07M05.gdb'
KEYS = ['bws', 'gtd', 'drr', 'rfr', 'cfr']
basins = pyogrio.read_dataframe(gdb, layer='baseline_annual', columns=[f'{k}_cat' for k in KEYS])
water = {}
for k in KEYS:
    v = basins[f'{k}_cat'].fillna(-9999).astype(int)
    # -1 is "arid, little water use" for stress but "no risk" for coastal flooding; no groundwater value is "insignificant trend"
    v = v.replace({-1: 5} if k == 'bws' else {-1: 0})
    if k == 'gtd': v = v.replace(-9999, 0)
    water[k] = rasterize(((g, c) for g, c in zip(basins.geometry, v) if g is not None and not g.is_empty and c >= 0), (H, W), fill=NONE, transform=GRID, dtype='uint8')

# ---- blended ecological pressure: the plain mean of whichever parts are known ----
part = lambda a, div: np.where(a == NONE, np.nan, np.minimum(a, div) / div)
top_now, top_fut = now.max(0), fut.max(0)
loss = np.where(land & (top_now >= .1), np.clip((top_now - top_fut) / .3, 0, 1), np.nan)
flood = np.fmax(part(water['rfr'], 4), part(water['cfr'], 4))
parts = np.stack([part(water['bws'], 4), part(water['gtd'], 4), part(water['drr'], 4), flood, np.where((nature >= 1) & (nature <= 4), (nature - 1.0) / 3, np.nan), loss])
known = np.isfinite(parts).sum(0)
with np.errstate(invalid='ignore'):
    blend = np.nansum(parts, 0) / np.maximum(known, 1)
risk = np.where((known >= 3) & land, np.rint(blend * 50) * 2, NONE)

# ---- whole-world grids, one file per map ----
for name, a in dict(soil=soil, ph=ph, soc=soc, biome=biome, risk=risk, stress=water['bws'], drought=water['drr'], nature=nature).items(): save(name, a)
save('best-now', best(now)); save('best-fut', best(fut))
qn, qf = [percent(a) for a in now], [percent(a) for a in fut]
for c, a, b in zip(CROPS, qn, qf): save(f'crop-{c}-now', a); save(f'crop-{c}-fut', b)

# ---- 10-degree cells holding every value, so a site report needs one small file ----
planes = [soil, ph, soc, clay, eco >> 8, eco & 255, nature, *[water[k] for k in KEYS], risk, *qn, *qf]
cube = np.stack([p.astype(np.uint8) for p in planes])
for r in range(0, H, 120):
    for c in range(0, W, 120):
        cell = cube[:, r:r + 120, c:c + 120]
        if (cell[0] != NONE).any() or land[r:r + 120, c:c + 120].any():
            (OUT / f'cells/{c // 120}-{r // 120}.bin.gz').write_bytes(gzip.compress(cell.tobytes(), 9, mtime=0))

# ---- totals: land where the crop reaches half its best, millions of km2 ----
lat = np.radians(84 - (np.arange(H) + .5) / 12)
area = (np.cos(lat) * (111.32 / 12) ** 2)[:, None] / 1e6
total = lambda a: round(float(((a >= .5) * area).sum()), 2)
json.dump({
    'ecoregions': [[props[e]['eco_name'], int(biome_of[i])] for i, e in enumerate(ids)],
    'biomes': {int(p['biome_num']): p['biome_name'] for p in props.values() if p['biome_num'] and p['biome_num'] <= 14},
    'cropArea': {c: [total(now[i]), total(fut[i])] for i, c in enumerate(CROPS)},
}, open(OUT / 'meta.json', 'w'), separators=(',', ':'))

# ---- points and lines ----
point = lambda lon, lat, p: {'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(lon, 4), round(lat, 4)]}, 'properties': p}
fc = lambda n, f: json.dump({'type': 'FeatureCollection', 'features': f}, open(OUT / n, 'w'), separators=(',', ':'), ensure_ascii=False)
fc('volcanoes.geojson', [point(*f['geometry']['coordinates'][:2], {'name': q['Volcano_Name'], 'type': q['Primary_Volcano_Type'], 'last': q['Last_Eruption_Year'], 'ele': q['Elevation'], 'country': q['Country']})
    for f in json.load(open(RAW / 'volc.json'))['features'] for q in [f['properties']]])
rnd = lambda c: [round(c[0], 2), round(c[1], 2)]
fc('plates.geojson', [{'type': 'Feature', 'properties': {'kind': f['properties']['Type']}, 'geometry': {'type': 'LineString', 'coordinates': [rnd(c) for c in f['geometry']['coordinates']]}} for f in json.load(open(RAW / 'plates.json'))['features']])

print('risk percentiles', np.percentile(risk[risk != NONE], [5, 20, 40, 60, 80, 95]))
print('area', {c: [total(now[i]), total(fut[i])] for i, c in enumerate(CROPS)}); print('known parts', np.bincount(known[land]))
b = best(now); print('leading crop share', {c: round(float((b == i).mean() / (b < 254).mean()), 3) for i, c in enumerate(CROPS)})
def at(lon, la):
    r, c = int((84 - la) * 12), int((lon + 180) * 12); i = np.argsort(-now[:, r, c])[:4]; k = list(CROPS)
    return dict(soil=int(soil[r, c]), ph=int(ph[r, c]), eco=props[ids[eco[r, c]]]['eco_name'] if eco[r, c] < 60000 else None, water={x: int(water[x][r, c]) for x in KEYS}, risk=int(risk[r, c]), soil_name=SOILS[soil[r, c]] if soil[r, c] < 30 else None, top=[(k[j], round(float(now[j, r, c]), 2), round(float(fut[j, r, c]), 2)) for j in i])
for n, p in dict(iowa=(-93.6, 42), fayetteville=(-94.16, 36.06), ghana=(-2.3, 6.5), punjab=(75.8, 30.9), sahara=(10, 24), seville=(-5.3, 37.4), amazon=(-60, -3), netherlands=(5.5, 52.3), saopaulo=(-47, -21), kyiv=(31.5, 50)).items(): print(n, at(*p))
