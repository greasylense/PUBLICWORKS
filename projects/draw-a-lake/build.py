"""Run python3 build.py DIR with pyshp 2.3 and shapely 2 installed.
DIR contains 27001.zip ... 27173.zip (odd numbers) from
https://www2.census.gov/geo/tiger/TIGER2024/AREAWATER/tl_2024_{code}_areawater.zip
and counties.zip from https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_county_500k.zip
"""
from base64 import b64encode
from collections import defaultdict
import json
import math
from pathlib import Path
import sys
import shapefile
from shapely import get_parts, make_valid, union_all
from shapely.geometry import shape
from shapely.ops import transform

src = Path(sys.argv[1])
def project(x,y):
    return (x+94)*76543, (46.5-y)*111195

def geometry(item):
    return make_valid(transform(project, shape(item.__geo_interface__)))

def rings(polygon):
    return [[round(x),round(y)] for x,y in polygon.exterior.coords[:-1]]

counties = {}
with shapefile.Reader(str(src/'counties.zip')) as reader:
    for row in reader.iterRecords():
        if row.STATEFP == '27':
            counties[row.NAME] = geometry(reader.shape(row.oid))
state = union_all(list(counties.values()))
interior = state.buffer(-300)
regions = {name:rings(max(get_parts(g),key=lambda p:p.area).simplify(550)) for name,g in counties.items()}

water = defaultdict(list)
for number in range(1,174,2):
    with shapefile.Reader(str(src/f'27{number:03}.zip')) as reader:
        for row in reader.iterRecords():
            if row.MTFCC!='H2030' or 'Lk' not in row.FULLNAME.split():
                continue
            name = ' '.join('Lake' if word=='Lk' else word for word in row.FULLNAME.split())
            water[name].append(geometry(reader.shape(row.oid)))

lakes = []
for name, pieces in sorted(water.items()):
    # County files split shorelines. Dissolve touching parts that share a name.
    for g in get_parts(union_all(pieces)):
        if g.geom_type!='Polygon' or g.area < 30000:
            continue
        xmin,ymin,xmax,ymax = g.bounds
        cy = (ymin+ymax)/2
        acres = g.area*math.cos(math.radians(46.5-cy/111195))*111195/76543/4046.856
        if acres < 10 or not interior.contains(g):
            continue
        center = g.representative_point()
        county = next((n for n,p in counties.items() if p.covers(center)),None)
        if not county:
            continue
        # One square scale per lake keeps its proportions. Quantize its exterior to bytes.
        size = max(xmax-xmin,ymax-ymin)
        points = g.simplify(size/480).exterior.coords[:-1]
        if len(points)<8:
            continue
        packed = bytes(round((v-lo)*255/size) for xy in points for v,lo in zip(xy,(xmin,ymin)))
        lakes.append([name,county,round(acres),round(xmin),round(ymin),round(size),b64encode(packed).decode()])
result = dict(lakes=lakes,counties=regions,border=rings(max(get_parts(state),key=lambda p:p.area).simplify(440)))
print(len(lakes),len(regions))
Path(__file__).with_name('lakes.json').write_text(json.dumps(result,separators=(',',':')))
