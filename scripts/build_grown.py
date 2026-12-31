"""What farmers harvest today, from CROPGRIDS v1.08 (Tang et al. 2024).

usage: python scripts/build_grown.py <raw-dir>      (run scripts/build_data.py first; same raw-dir and packages)
Writes public/data/best-grown.bin.gz, public/data/grown/ and src/map/grown.ts.
"""
import gzip, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np, rasterio

RAW, ROOT = Path(sys.argv[1]), Path(__file__).parent.parent
OUT = ROOT / 'public/data'
W, H, NONE, TOP = 4320, 1728, 255, 6
# map color group (GROWN_GROUPS in src/map/themes.ts): 'Name=file+file' or just the file name
GROUPS = [
    'wheat barley oats rye+ryefor triticale buckwheat Mixed_grain=mixedgrain Other_cereals=cerealnes+canaryseed+quinoa+fonio',
    'Maize=maize+maizefor+greencorn+popcorn', 'rice', 'Sorghum=sorghum+sorghumfor millet', 'Potatoes=potato',
    'cassava Sweet_potatoes=sweetpotato yam taro+yautia Other_roots=rootnes',
    'Soybeans=soybean Peanuts=groundnut Beans=bean+greenbean+stringbean Chickpeas=chickpea Lentils=lentil Peas=pea+greenpea Cowpeas=cowpea Pigeon_peas=pigeonpea Broad_beans=broadbean+greenbroadbean lupin Bambara_bean=bambara Other_pulses=pulsenes+legumenes+vetch',
    'sunflower rapeseed cotton sugarcane Sugar_beet=sugarbeet sesame linseed safflower mustard Castor=castor hemp+hempseed flax jute+jutelikefiber sisal+agave abaca ramie Poppy=poppy tobacco Other_oilseeds=oilseednes+melonseed+tung+kapokseed Other_fibers=fibrenes+kapokfiber Other_sugar_crops=sugarnes',
    'Oil_palm=oilpalm coconut coffee cocoa tea mate rubber Bananas=banana+plantain Citrus=orange+tangetc+lemonlime+grapefruitetc+citrusnes Olives=olive Grapes=grape Apples=apple Pears=pear+quince '
    'Peaches=peachetc Cherries=cherry+sourcherry Apricots=apricot Plums=plum Mangoes=mango Avocados=avocado Pineapple=pineapple Papaya=papaya Dates=date Figs=fig Kiwi=kiwi Persimmons=persimmon '
    'Berries=strawberry+blueberry+rasberry+gooseberry+currant+cranberry+berrynes Almonds=almond Walnuts=walnut Pistachios=pistachio Cashews=cashew+cashewapple Hazelnuts=hazelnut Chestnuts=chestnut Brazil_nuts=brazil '
    'Areca_nuts=areca Kola_nuts=kolanut Shea_nuts=karite Carob=carob Other_nuts=nutnes Other_fruit=fruitnes+tropicalnes+stonefruitnes',
    'alfalfa Hay_and_fodder=clover+mixedgrass+grassnes+fornes+vegfor+beetfor+cabbagefor+carrotfor+oilseedfor+swedefor+turnipfor',
    'Tomatoes=tomato Onions=onion+greenonion garlic Cabbages=cabbage+cauliflower Carrots=carrot Lettuce=lettuce+chicory+spinach Cucumbers=cucumberetc Melons=melonetc+watermelon Pumpkins=pumpkinetc '
    'eggplant okra asparagus artichoke mushroom Other_vegetables=vegetablenes Peppers=chilleetc+pimento Black_pepper=pepper Spices=aniseetc+cinnamon+clove+ginger+nutmeg+spicenes+vanilla hop peppermint pyrethrum',
]
CROPS = []  # name, group, files
for g, text in enumerate(GROUPS):
    for item in text.split():
        name, _, files = item.rpartition('=')
        CROPS.append(((name or files.split('+')[0].capitalize()).replace('_', ' '), g, files.split('+')))

def load(files):
    """Hectares per 1/12 degree cell. The source's 1/20 degree cells are split in 3 and regrouped by 5, which keeps every total."""
    total = np.zeros((2160, W), np.float32)
    for f in files:
        a = np.maximum(rasterio.open(f'NETCDF:"{RAW}/cropgrids/CROPGRIDSv1.08_{f}.nc":harvarea').read(1).astype(np.float32), 0)
        a = (np.repeat(a, 3, 0) / 3).reshape(2160, 5, -1).sum(1)
        total += (np.repeat(a, 3, 1) / 3).reshape(2160, W, 5).sum(2)
    return total[72:72 + H]

def around(a, n=2):
    """Sum over the 5 x 5 cells around each one, about 25 km out. The source places crops too loosely to trust a single cell."""
    a = sum(np.pad(a, ((n, n), (0, 0)))[i:i + H] for i in range(2 * n + 1))
    return sum(np.roll(a, i, 1) for i in range(-n, n + 1))

ratio = lambda a, b: np.divide(a, b, out=np.zeros_like(a), where=b > 1)
def save(path, a):
    path.write_bytes(gzip.compress(a.astype(np.uint8).tobytes(), 9, mtime=0))

if __name__ == '__main__':
    used = [f for c in CROPS for f in c[2]]
    have = {p.stem.split('_')[-1] for p in (RAW / 'cropgrids').glob('CROPGRIDS*.nc')}
    assert len(used) == len(set(used)) and set(used) == have, (set(used) ^ have, len(used))
    land = rasterio.open(RAW / 'WHE.y.now.tif').read(1)[72:72 + H] >= 0
    hectares = ((np.cos(np.radians(84 - (np.arange(H) + .5) / 12)) * (111.32 / 12) ** 2 * 100)[:, None] * land).astype(np.float32)
    with ProcessPoolExecutor(5) as pool:
        stack = np.stack(list(pool.map(load, [c[2] for c in CROPS])))
    print('million hectares', round(float(stack.sum(dtype=np.float64)) / 1e6))
    lead = np.where(land & (ratio(stack.sum(0), hectares) >= .02), stack.argmax(0), np.where(land, 254, NONE)).astype(np.uint8)
    for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):  # one cell seaward, as in build_data.py
        lead = np.where(lead == NONE, np.roll(lead, step, axis), lead)
    save(OUT / 'best-grown.bin.gz', lead)

    for i in range(len(stack)): stack[i] = around(stack[i])
    every = stack.sum(0)
    planes = [np.clip(np.rint(ratio(every, around(hectares)) * 100), 0, 250)]  # harvested area as % of land, then pairs of crop and share
    for _ in range(TOP):
        top = stack.argmax(0)
        planes += [top, np.rint(ratio(np.take_along_axis(stack, top[None], 0)[0], every) * 100)]
        np.put_along_axis(stack, top[None], -1, 0)
    planes = np.stack([p.astype(np.uint8) for p in planes])
    planes[1:, every < 1] = 0
    (OUT / 'grown').mkdir(exist_ok=True)
    for f in (OUT / 'cells').glob('*.bin.gz'):
        c, r = map(int, f.name.split('.')[0].split('-'))
        save(OUT / 'grown' / f.name, planes[:, r * 120:r * 120 + 120, c * 120:c * 120 + 120])
    rows = '\n'.join(f"  ['{n}', {g}]," for n, g, _ in CROPS)
    (ROOT / 'src/map/grown.ts').write_text(f'// Written by scripts/build_grown.py. Order matches the numbers in public/data/grown and best-grown.\nexport const GROWN: [name: string, group: number][] = [\n{rows}\n]\n')

    spots = dict(stuttgart_ar=(-91.55, 34.5), little_rock=(-92.29, 34.75), bentonville=(-94.21, 36.37), idaho_falls=(-112.03, 43.49), iowa=(-93.6, 42), fresno=(-119.8, 36.7), punjab=(75.8, 30.9), kumasi=(-1.62, 6.69), nile=(31, 30.9), mekong=(105.6, 10.3), bordeaux=(-.4, 44.9), sahara=(10, 24))
    for n, (lon, lat) in spots.items():
        g = planes[:, int((84 - lat) * 12), int((lon + 180) * 12)]
        print(n, f'{g[0]}%', [(CROPS[g[i]][0], int(g[i + 1])) for i in range(1, 2 * TOP, 2)])
