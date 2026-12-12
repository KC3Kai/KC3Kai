# Build KC3 improvement data (akashi.json + WhoCallsTheFleet item improvements) from parsed akashi-list pages
import json, sys, re, collections, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import resolve as R
DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
use_by_name = {u['api_name']: u['api_id'] for u in R.m['api_mst_useitem'] if u['api_name']}
def item_key(k):
    if isinstance(k, int): return k
    name = k[4:]
    if name not in use_by_name: raise ValueError('unknown useitem ' + name)
    return 'consumable_%d' % use_by_name[name]
def res_row(row):
    if row is None: return [0, 0, 0, 0, [[None, 0]]]
    items = [[item_key(k), c] for k, c in row['items']] or [[None, 0]]
    return [row['dev'][0], row['dev'][1], row['screw'][0], row['screw'][1], items]
UNKNOWN = {'dev': [-1, -1], 'screw': [-1, -1], 'items': []}
def build_gear(gid, routes, warn):
    entries = []
    for r in routes:
        names = [s['name'] for s in r['ships']]
        ids = R.expand_rows(names)
        kinds = r['kinds']
        # site markup quirks: kind of ship rows not matching any kind section
        for s in r['ships']:
            if s['kind'] and s['kind'] not in kinds: s['kind'] = None
        for k, kd in kinds.items():
            if not any(s['kind'] == k for s in r['ships']):
                cand = [s for s in r['ships'] if not s['kind'] and re.sub(r'\(.*\)$', '', s['name']) in kd['label']]
                if not cand: warn.append((gid, 'kind without ships', kd['label']))
                for s in cand: s['kind'] = k
        groups = collections.OrderedDict()
        for s, sid in zip(r['ships'], ids): groups.setdefault(s['kind'], []).append((s, sid))
        if not r['ships']: groups[None] = []
        com = r['common']
        r0, r6 = com.get('r0'), com.get('r6') or UNKNOWN
        for kind, members in groups.items():
            src = kinds[kind] if kind else com
            rmax = src.get('rmax'); up = src.get('upgrade')
            if kind is None and kinds and 'rmax' not in com: rmax = up = None
            if members:
                req = [[s['days'], (sid if s['name'] not in ('-', '') else False)] for s, sid in members]
            else:
                req = [[[True] * 7, False]]
            entry = {
                'upgrade': [up, src.get('upgrade_star', 0)] if up else False,
                'req': req,
                'resource': [r['res'], res_row(r0), res_row(r6), res_row(rmax if up else None)],
            }
            # extra items consumed on some levels of +6 ~ +9
            if r6.get('extra'):
                entry['levels'] = collections.OrderedDict((level, res_row({
                    'dev': r6['dev'], 'screw': r6['screw'], 'items': r6['items'] + extra,
                })) for level, extra in sorted(r6['extra'].items(), key=lambda kv: int(kv[0])))
            entries.append(entry)
    return entries
def main(raw_path, out_path):
    raw = json.load(open(raw_path, encoding='utf8'))
    warn = []; imp = {}
    for g in sorted(raw, key=int):
        imp[int(g)] = build_gear(int(g), raw[g], warn)
    days = {d: {} for d in DAYS}
    for g, entries in imp.items():
        for e in entries:
            for dow, sid in e['req']:
                for i, on in enumerate(dow):
                    if not on: continue
                    cur = days[DAYS[i]].setdefault(g, [])
                    for x in (sid or [182, 187]):
                        if x not in cur: cur.append(x)
    json.dump({'improvement': imp, 'days': days, 'warn': warn}, open(out_path, 'w', encoding='utf8'), ensure_ascii=False)
    return imp, days, warn
if __name__ == '__main__':
    imp, days, warn = main(sys.argv[1], sys.argv[2])
    print(len(imp), 'gears;', {d: len(v) for d, v in days.items()}); print('warnings', warn)
