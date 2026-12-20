"""Convert NPO's Top 2000 Excel into the app's JSON list.

Usage: python3 scripts/build-top2000.py NPORADIO2TOP2000-<jaar>.xlsx data/top2000-<jaar>.json
"""
import json
import sys

import openpyxl


def main(xlsx_path, out_path):
    ws = openpyxl.load_workbook(xlsx_path, read_only=True).worksheets[0]
    rows, header = [], None
    for r in ws.iter_rows(values_only=True):
        if header is None:
            if r and str(r[0]).strip().lower() == 'notering':
                header = [str(c).strip().lower() for c in r]
            continue
        if not r or r[0] is None:
            continue
        rec = dict(zip(header, r))
        rows.append({
            'position': int(rec['notering']),
            'title': str(rec['titel']).strip(),
            'artist': str(rec['artiest']).strip(),
            'year': int(rec['jaartal']),
        })
    rows.sort(key=lambda x: x['position'])
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in rows) + '\n]\n')
    print(f'{len(rows)} rows -> {out_path}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
