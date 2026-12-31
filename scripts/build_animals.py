"""Where farm animals are kept, from FAO's Gridded Livestock of the World (GLW4, 2020).

usage: python scripts/build_animals.py <raw-dir>      (run scripts/build_data.py first; same raw-dir and packages)
Writes public/data/animal-*.bin.gz, public/data/animals/ and src/map/animals.ts.
"""
import gzip, json, sys
from pathlib import Path
import numpy as np, rasterio

RAW, ROOT = Path(sys.argv[1]), Path(__file__).parent.parent
OUT = ROOT / 'public/data'
W, H, NONE = 4320, 1728, 255
# id: FAO code, tropical livestock units per animal (Jahnke 1982), so a cow and a chicken can be compared by size
ANIMALS = {'cattle': ('CTL', .7), 'buffalo': ('BFL', .7), 'sheep': ('SHP', .1), 'goats': ('GTS', .1), 'pigs': ('PGS', .2), 'chickens': ('CHK', .01)}
SCALE = 20  # densities run from 1 to over 100,000 per km2, so one byte stores 20 x ln(1 + density), within about 3%

def around(a, n=2):  # 5 x 5 cells, about 25 km out, as in build_grown.py
    a = sum(np.pad(a, ((n, n), (0, 0)))[i:i + H] for i in range(2 * n + 1))
    return sum(np.roll(a, i, 1) for i in range(-n, n + 1))
def save(path, a):
    path.write_bytes(gzip.compress(a.astype(np.uint8).tobytes(), 9, mtime=0))
def seaward(a):
    for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)): a = np.where(a == NONE, np.roll(a, step, axis), a)
    return a
pack = lambda d: np.clip(np.rint(np.log1p(d) * SCALE), 0, 250)

land = rasterio.open(RAW / 'WHE.y.now.tif').read(1)[72:72 + H] >= 0
km2 = (np.cos(np.radians(84 - (np.arange(H) + .5) / 12)) * (111.32 / 12) ** 2)[:, None] * np.ones((1, W))
ground = km2 * land
heads, density = [], []
for code, _ in ANIMALS.values():
    a = rasterio.open(RAW / f'{code}.live.tif').read(1).astype(np.float64)
    a = np.where(np.isfinite(a) & (a > 0), a, 0)
    heads.append(float((a * (np.cos(np.radians(90 - (np.arange(2160) + .5) / 12)) * (111.32 / 12) ** 2)[:, None]).sum()))
    density.append(a[72:72 + H] * land)
units = np.array([u for _, u in ANIMALS.values()])
size = np.stack([d * u for d, u in zip(density, units)])
every = size.sum(0)
save(OUT / 'animal-main.bin.gz', seaward(np.where(land & (every >= 1), size.argmax(0), np.where(land, 254, NONE))))
save(OUT / 'animal-all.bin.gz', seaward(np.where(land, pack(every), NONE)))
for name, d in zip(ANIMALS, density): save(OUT / f'animal-{name}.bin.gz', seaward(np.where(land, pack(d), NONE)))

under = np.maximum(around(ground), 1e-6)
near = [np.where(land, around(d * ground) / under, 0) for d in density]
(OUT / 'animals').mkdir(exist_ok=True)
planes = np.stack([pack(n) for n in near]).astype(np.uint8)
for f in (OUT / 'cells').glob('*.bin.gz'):
    c, r = map(int, f.name.split('.')[0].split('-'))
    save(OUT / 'animals' / f.name, planes[:, r * 120:r * 120 + 120, c * 120:c * 120 + 120])

def level(d, share):  # density exceeded on this share of the world's land
    o = np.argsort(-d[land]); a = np.cumsum(ground[land][o])
    return float(d[land][o][np.searchsorted(a, share * a[-1])])
average = float((every * ground).sum() / ground.sum())
rows = '\n'.join(f"  {{ id: '{n}', name: '{n.capitalize()}', size: {u}, heads: {float(f'{h:.3g}'):.0f}, top5: {level(d, .05):.3g}, top1: {level(d, .01):.3g} }}," for (n, (_, u)), h, d in zip(ANIMALS.items(), heads, near))
(ROOT / 'src/map/animals.ts').write_text(f'''// Written by scripts/build_animals.py. Order matches the numbers in public/data/animals and animal-main.
/** size: livestock units per animal. heads: world total. top5, top1: animals per km² exceeded on only 5% and 1% of the world's land. */
export const ANIMALS = [
{rows}
] as const
/** Average livestock units per km² of land worldwide. */
export const AVERAGE = {average:.1f}
/** Grids store this times ln(1 + density). */
export const SCALE = {SCALE}
''')
print((ROOT / 'src/map/animals.ts').read_text())
m = np.where(land & (every >= 1), size.argmax(0), 9); print('main animal, share of land', {n: round(float(ground[m == i].sum() / ground.sum()), 3) for i, n in enumerate(ANIMALS)}, 'pct of units/km2', np.percentile(every[land], [50, 75, 90, 95, 99]).round(1))
