"""Build with python3 catalog.py /path/to/hygdata_v41.csv (standard library only).

Source https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT
HYG Database v4.1, David Nash / Astronexus, CC BY-SA 4.0.
The adapted stars.json uses the same license, https://creativecommons.org/licenses/by-sa/4.0/
"""
import csv
import json
import sys
from pathlib import Path

stars = []
with open(sys.argv[1], encoding='utf-8') as source:
    for row in csv.DictReader(source):
        distance = float(row['dist']) * 3.26156
        if not 0 < distance <= 125:
            continue
        label = row['proper'] or row['gl'] or ('HIP ' + row['hip'] if row['hip'] else 'HYG ' + row['id'])
        # Millilight-years, equatorial axes. Keep radial distances independent of rounding.
        xyz = [round(float(row[k]) * 3261.56) for k in 'xyz']
        stars.append([round(distance * 1000), label.strip(), *xyz, round(float(row['mag']), 1)])
Path(__file__).with_name('stars.json').write_text(json.dumps(sorted(stars), separators=(',', ':')))
