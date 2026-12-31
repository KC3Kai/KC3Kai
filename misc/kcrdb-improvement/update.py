#!/usr/bin/env python3
"""
Update improvement (Akashi Arsenal) data of Strategy Room from KCRDB,
the crowd-sourced database of raw game API responses: https://kcrdb.hitomaru.dev/docs

Usage:
  python3 misc/kcrdb-improvement/update.py [--refresh] [--dry-run] [--akashi-list <api_start2 json>]

Sources:
  /remodel_slotlist         recipes listed for a helper ship on a weekday (always 3 per record,
                            so all records of the same helper and day are united)
  /remodel_slotlist_detail  costs of a recipe on a star level
  /remodel_slot             results, used to know which gear a recipe upgrades to

Outputs:
  src/data/akashi.json                  weekday -> gear id -> helper ship ids
  src/data/WhoCallsTheFleet_items.nedb  `improvement` of items: costs, consumed items, upgrades

Helper ships and weekdays are only taken from KCRDB.
For costs and upgrades, only things players have submitted are known, and a recipe never seen at max level
can not be told from a recipe without upgrade. So wherever KCRDB has no observation, gaps are filled from:
  1. https://akashi-list.me (manually maintained), if `--akashi-list` given with path of game master data
     (response of /kcsapi/api_start2/getData), which is needed to resolve its ship names, see akashilist/
  2. existing data of the same gear and helper ship
Costs still unknown are written as -1 (shown as `?`). All these are counted in the report.
Gears without any record keep their existing data.
"""
import collections, json, os, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(HERE, '.cache')
API = 'https://kcrdb.hitomaru.dev/'
PAGE = 1000
DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
# ids of Akashi, used by akashi.json for recipes requiring no specific helper ship
NO_HELPER = [182, 187]
UNKNOWN_ROW = [-1, -1, -1, -1, [[None, 0]]]
NO_UPGRADE_ROW = [0, 0, 0, 0, [[None, 0]]]

def fetch(name, refresh):
    """All records of an endpoint, cached by pages"""
    os.makedirs(CACHE, exist_ok=True)
    records = {}; page = 0
    while True:
        path = os.path.join(CACHE, '%s_%d.json' % (name, page))
        if refresh or not os.path.exists(path):
            url = '%s%s?limit=%d&offset=%d&sort=id' % (API, name, PAGE, page * PAGE)
            req = urllib.request.Request(url, headers={'User-Agent': 'KC3Kai-improvement-updater'})
            with urllib.request.urlopen(req, timeout=120) as r: data = r.read()
            with open(path, 'wb') as f: f.write(data)
            time.sleep(1)
        d = json.load(open(path, encoding='utf8'))
        for it in d['items']: records[it['id']] = it
        page += 1
        if page * PAGE >= d['total'] or not d['items']: break
    return sorted(records.values(), key=lambda x: x['createdAt'])

def band_of(level): return 0 if level < 6 else 1 if level < 10 else 2

def cost_row(d):
    items = []
    for id_key, num_key, fmt in (('api_req_slot_id', 'api_req_slot_num', None), ('api_req_slot_id2', 'api_req_slot_num2', None),
            ('api_req_useitem_id', 'api_req_useitem_num', 'consumable_%d'), ('api_req_useitem_id2', 'api_req_useitem_num2', 'consumable_%d')):
        if d.get(id_key) and d.get(num_key):
            items.append([fmt % d[id_key] if fmt else d[id_key], d[num_key]])
    return [d['api_req_buildkit'], d['api_certain_buildkit'], d['api_req_remodelkit'], d['api_certain_remodelkit'], items or [[None, 0]]]

unknown_extras = set()
def normalize_costs(gear_recipes, b):
    """
    Decides costs of range `b` (0: +0~+5, 1: +6~+9, 2: max) for all recipes of a gear:
      - Devmats and screws never differ by level in a range. They were changed by game updates though, and
        records before and after the change are mixed. A change is recognized if a recipe was seen with new
        amounts after old ones, and old ones were never seen again for the gear; then all recipes of the gear
        follow it, even those without recent records.
      - Some levels (+7 ~ +9 in fact) consume extra items besides those of the range.
    Sets `bands[b]` to the row of the range: the most seen amounts with items shared by all its levels,
    and `overrides[b]` to {"<level>": row} of levels consuming extra items, row is null if items unknown.
    Records fitting neither are ignored and counted.
    """
    nums = lambda row: tuple(row[:4])
    items = lambda row: [i for i in row[4] if i[0] is not None]
    first = {}; last = {}; ignored = 0
    for rp in gear_recipes:
        for time, level, row in rp['recs'].get(b, ()):
            first.setdefault(nums(row), time); last[nums(row)] = max(last.get(nums(row), ''), time)
    changes = {}
    for rp in gear_recipes:
        seen = {}
        for time, level, row in rp['recs'].get(b, ()):
            seen.setdefault(nums(row), [time, time])[1] = time
        for old in seen:
            for new in seen:
                if old != new and seen[old][1] < seen[new][0] and last[old] <= first[new]: changes[old] = new
    def current(n):
        for _ in range(len(changes) + 1):
            if n not in changes: break
            n = changes[n]
        return n
    evidence = collections.defaultdict(lambda: collections.defaultdict(set))
    for rp in gear_recipes:
        latest = collections.OrderedDict(); fresh = set()
        for time, level, row in sorted(rp['recs'].get(b, ()), key=lambda r: (r[1], r[0])):
            latest[level] = list(current(nums(row))) + [items(row)]
            # extra items might be changed together with amounts, so only records after the change tell them
            if nums(row) in changes: fresh.discard(level)
            else: fresh.add(level)
        if not latest: continue
        count = collections.Counter(nums(row) for row in latest.values())
        amounts = max(count, key=lambda n: (count[n], last.get(n, '')))
        rows = [row for row in latest.values() if nums(row) == amounts]
        base = [i for i in rows[0][4] if all(i in row[4] for row in rows)]
        rp['bands'][b] = list(amounts) + [base or [[None, 0]]]
        rp['overrides'][b] = collections.OrderedDict()
        for level, row in latest.items():
            if nums(row) == amounts and all(i in row[4] for i in base):
                extra = len(row[4]) > len(base)
                if extra: rp['overrides'][b][str(level)] = list(amounts) + [row[4]]
                if level in fresh:
                    evidence[json.dumps(rp['bands'][b])][level].add(json.dumps(rp['overrides'][b].get(str(level))))
            else: ignored += 1
        rp['fresh'] = rp.get('fresh') or {}; rp['fresh'][b] = fresh
    # recipes of the same costs share extra items of levels, which they have no record after the change of
    for rp in gear_recipes:
        if b not in rp['bands']: continue
        known = evidence[json.dumps(rp['bands'][b])]
        for level, rows in known.items():
            if level in rp['fresh'][b] or len(rows) != 1: continue
            row = json.loads(next(iter(rows)))
            if row: rp['overrides'][b][str(level)] = row
            else: rp['overrides'][b].pop(str(level), None)
        # Higher levels consume extra items too once a level does, they are just not submitted by anyone yet
        # (since the cost change). Marked by null to be shown as unknown, instead of nothing extra.
        if b == 1 and rp['overrides'][b]:
            for level in range(min(map(int, rp['overrides'][b])) + 1, 10):
                if str(level) not in rp['overrides'][b] and level not in rp['fresh'][b] and level not in known:
                    rp['overrides'][b][str(level)] = None; unknown_extras.add((rp['gear'], level))
        rp['overrides'][b] = collections.OrderedDict(sorted(rp['overrides'][b].items(), key=lambda kv: int(kv[0])))
        rp['known'] = rp.get('known') or {}
        rp['known'][b] = rp['fresh'][b] | {level for level, rows in known.items() if len(rows) == 1}
    return len(changes), ignored

def load_existing(path):
    existing = {}
    for l in open(path, encoding='utf8'):
        if l.strip():
            d = json.loads(l)
            if d.get('improvement'): existing[d['id']] = d['improvement']
    return existing

def find_existing(entries, rp):
    """Existing entry of the same gear which is for the same helper ships of the recipe"""
    if not entries: return None
    if len(entries) == 1: return entries[0]
    for e in entries:
        for req in e.get('req') or []:
            ships = req[1] if len(req) > 1 else False
            if (not ships and rp['generic']) or (ships and any(h in ships for h in rp['helpers'])): return e
    return None

def is_known(row): return isinstance(row, list) and len(row) == 5 and min(row[:4]) >= 0

def normalize(row):
    """Old style rows of existing data: [dev, devGS, screw, screwGS, itemId, itemCount]"""
    if isinstance(row, list) and len(row) == 6 and not isinstance(row[4], list):
        return row[:4] + [[[row[4] or None, row[5] or 0]]]
    return row

def load_akashi_list(start2, refresh):
    """Improvement data in the same format built from pages of akashi-list, only used to fill gaps"""
    import re, shutil
    cache = os.path.join(CACHE, 'akashi-list'); site = 'https://akashi-list.me/'
    if refresh: shutil.rmtree(cache, ignore_errors=True)
    os.makedirs(cache, exist_ok=True)
    def get(url, path):
        if os.path.exists(path) and os.path.getsize(path) > 0: return
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=30) as r: data = r.read()
        with open(path, 'wb') as f: f.write(data)
        time.sleep(0.6)
    index = os.path.join(cache, 'index.html'); get(site, index)
    ids = []
    for b in re.split(r'(?=<div class=(?:weapon|"weapon[^"]*") id=w\d+)', open(index, encoding='utf8').read()):
        m = re.match(r'<div class=(?:weapon|"weapon[^"]*") id=w(\d+)', b)
        if m and 'class=noremodel' not in b: ids.append(m.group(1))
    for i in ids: get(site + 'detail/w%s.html' % i, os.path.join(cache, 'w%s.html' % i))
    os.environ['KC3_START2'] = start2
    sys.path.insert(0, os.path.join(HERE, 'akashilist'))
    import parse, build as akashi_build
    raw, errors = parse.parse_all(cache)
    for e in errors: print('akashi-list page not parsed, ignored:', *e)
    raw_path = os.path.join(cache, 'raw.json')
    json.dump(raw, open(raw_path, 'w', encoding='utf8'), ensure_ascii=False)
    imp, _, warn = akashi_build.main(raw_path, os.path.join(cache, 'built.json'))
    for w in warn: print('akashi-list warning:', *w)
    return {int(g): v for g, v in imp.items()}

def own_levels(rp, b):
    """Rows of levels in range `b` consuming extra items besides those of the range, {"<level>": row}"""
    return collections.OrderedDict(rp['overrides'].get(b) or {})

def load_ship_series(start2=None):
    """ship id -> key of its series (all remodel forms), from the ship db of KC3,
    and from remodel chains of master data if given, for new ships not in the db yet"""
    series = {}
    with open(os.path.join(ROOT, 'src/data/WhoCallsTheFleet_ships.nedb'), encoding='utf8') as f:
        for line in f:
            if line.strip():
                ship = json.loads(line)
                if ship.get('series'): series[ship['id']] = ship['series']
    if start2:
        m = json.load(open(start2, encoding='utf8')); m = m.get('api_data', m)
        ships = {s['api_id']: s for s in m['api_mst_ship'] if s['api_id'] < 1500}
        for sid in sorted(ships):
            chain = []; cur = sid
            while cur in ships and cur not in chain:
                chain.append(cur); cur = int(ships[cur].get('api_aftershipid') or 0)
            known = [series[c] for c in chain if c in series]
            for c in chain: series.setdefault(c, known[0] if known else 'master%d' % sid)
    return series
def find_misattributed(slotlists, series):
    """A list is sometimes submitted with a stale helper ship, probably right after the 2nd ship swapped:
    the whole list equals the one of another ship on that day. Such record is found by:
      * the same list on the same day is submitted much more with helpers of another series,
      * and its recipes of specific helpers are never seen in any other list of its own series.
    Series of a ship not in the ship db yet is unknown, its remodels can not be told from other ships.
    So it is only judged by itself, and one more condition is needed:
      * the ship is submitted more with other lists on that day, which have none of these recipes.
    -> {id of record: [id of real helper ships]}"""
    menu = lambda rec: tuple(sorted((r['api_id'], r['api_slot_id'], r['api_sp_type']) for r in rec['data']))
    specials = lambda rec: {(r['api_id'], r['api_slot_id']) for r in rec['data'] if r['api_sp_type']}
    series_of = lambda ship: series.get(ship, ('unknown', ship))
    by_menu = collections.defaultdict(collections.Counter); support = collections.Counter()
    by_day = collections.defaultdict(list)
    for rec in slotlists:
        by_menu[(rec['day'], menu(rec))][rec['helper_ship_id']] += rec['hit']
        by_day[(rec['day'], rec['helper_ship_id'])].append(rec)
        for rid in specials(rec): support[(series_of(rec['helper_ship_id']),) + rid] += rec['hit']
    found = {}
    for rec in slotlists:
        ship = rec['helper_ship_id']; own = series_of(ship); special = specials(rec)
        if not special: continue
        peers = by_menu[(rec['day'], menu(rec))]
        mine = sum(n for h, n in peers.items() if series_of(h) == own)
        others = {h: n for h, n in peers.items() if series_of(h) != own}
        if not (mine <= 2 and sum(others.values()) >= 3 * mine + 2 and all(support[(own,) + rid] == mine for rid in special)):
            continue
        if ship not in series:
            usual = sum(o['hit'] for o in by_day[(rec['day'], ship)] if specials(o) and not specials(o) & special)
            if usual <= mine: continue
        found[rec['id']] = sorted(others)
    return found
def build(slotlists, details, results, fallbacks=(), start2=None):
    """@param fallbacks - [(name, {gear: improvement})] to fill gaps of KCRDB, in order of priority"""
    report = collections.OrderedDict()
    # recipe id -> gear, base resources (the latest wins), helper -> days. sp_type 0 = no specific helper needed
    # ids are not stable: some were swapped between gears by a game update, so a recipe is told by id and gear
    recipes = {}
    misattributed = find_misattributed(slotlists, load_ship_series(start2))
    for rec in slotlists:
        for r in rec['data']:
            rp = recipes.setdefault((r['api_id'], r['api_slot_id']), {'helpers': collections.defaultdict(set), 'days': set(), 'bands': {}, 'levels': collections.defaultdict(dict), 'recs': collections.defaultdict(list), 'overrides': {}})
            rp['gear'] = r['api_slot_id']; rp['generic'] = r['api_sp_type'] == 0
            rp['res'] = [r['api_req_fuel'], r['api_req_bull'], r['api_req_steel'], r['api_req_bauxite']]
            rp['days'].add(rec['day'])
            if not rp['generic'] and rec['id'] not in misattributed: rp['helpers'][rec['helper_ship_id']].add(rec['day'])
    for rec in details:
        rp = recipes.get((rec['api_id'], rec['api_slot_id']))
        if not rp: continue
        level = rec['api_slot_level']
        # records are sorted by time
        rp['levels'][band_of(level)][level] = True
        rp['recs'][band_of(level)].append((rec['createdAt'], level, cost_row(rec['data'])))
        if level == 10: rp['change'] = rp.get('change') or bool(rec['data'].get('api_change_flag'))
    for rec in results:
        rp = recipes.get((rec['api_id'], rec['api_slot_id'])); d = rec['data']; after = d.get('api_after_slot') or {}
        if not rp or rec['api_slot_level'] != 10 or not d.get('api_remodel_flag') or not after.get('api_slotitem_id'): continue
        if after['api_slotitem_id'] != rp['gear']: rp['upgrade'] = [after['api_slotitem_id'], after.get('api_level', 0)]
    by_gear = collections.defaultdict(list)
    for rid in sorted(recipes):
        rp = recipes[rid]; rp['id'] = rid[0]

        by_gear[rp['gear']].append(rp)
    cost_changes = 0; ignored_records = 0
    for gear_recipes in by_gear.values():
        for b in (0, 1, 2):
            changed, ignored = normalize_costs(gear_recipes, b)
            cost_changes += changed; ignored_records += ignored
    improvement = {}; days = {d: {} for d in DAYS}
    capped = set(); level_rows = 0; inferred = 0; unknown_rows = []; unknown_target = []; unknown_max = 0
    kept_levels = collections.Counter(); kept_rows = collections.Counter(); kept_target = collections.Counter(); kept_upgrade = collections.Counter()
    for gear in sorted(by_gear):
        entries = collections.OrderedDict()
        for rp in by_gear[gear]:
            rows = []
            olds = [(name, e, [normalize(r) for r in e.get('resource') or []]) for name, e in
                ((name, find_existing(src.get(gear), rp)) for name, src in fallbacks) if e]
            def old_row(i):
                return next(((name, res[i]) for name, e, res in olds if len(res) > i and is_known(res[i])), (None, None))
            for b in (0, 1):
                row = rp['bands'].get(b)
                if row is None:
                    # costs below max level are shared by recipes of the same gear, if all those observed agree
                    siblings = {json.dumps(o['bands'][b], sort_keys=True) for o in by_gear[gear] if b in o['bands']}
                    if len(siblings) == 1: row = json.loads(next(iter(siblings))); inferred += 1
                    else:
                        name, row = old_row(b + 1)
                        if row: kept_rows[name] += 1
                        else: row = UNKNOWN_ROW; unknown_rows.append((gear, rp['id'], b))
                rows.append(row)
            upgrade = rp.get('upgrade') or False
            if upgrade: rows.append(rp['bands'].get(2) or UNKNOWN_ROW)
            elif rp.get('change'):
                # known to be upgradable, but nobody submitted the result
                name, old_upgrade = next(((name, e['upgrade']) for name, e, res in olds if e.get('upgrade')), (None, False))
                if old_upgrade: upgrade = old_upgrade; kept_target[name] += 1; rows.append(rp['bands'][2])
                else: unknown_target.append((gear, rp['id'])); rows.append(NO_UPGRADE_ROW)
            elif 2 not in rp['bands'] and olds:
                # never seen at max level, the first source knowing this recipe tells
                name, e, res = olds[0]
                if e.get('upgrade'):
                    upgrade = e['upgrade']; kept_upgrade[name] += 1
                    rows.append(res[3] if len(res) > 3 and is_known(res[3]) else old_row(3)[1] or UNKNOWN_ROW)
                else: rows.append(NO_UPGRADE_ROW); unknown_max += 1
            else:
                rows.append(NO_UPGRADE_ROW)
                if 2 not in rp['bands']: unknown_max += 1
            levels = collections.OrderedDict()
            for b in (0, 1):
                if rp['levels'].get(b): levels.update(own_levels(rp, b))
                else:
                    # range never seen for this recipe, its costs were taken from other recipes of the same gear,
                    # so are the levels different in that range, if all those observed agree
                    siblings = {json.dumps(own_levels(o, b)) for o in by_gear[gear] if o['levels'].get(b)}
                    if len(siblings) == 1 and rows[b] != UNKNOWN_ROW: levels.update(json.loads(next(iter(siblings)), object_pairs_hook=collections.OrderedDict))
            # extra items of levels nobody has submitted (since the cost change) are filled from other sources
            if rows[1] != UNKNOWN_ROW:
                known = (rp.get('known') or {}).get(1) or set()
                for name, e, res in olds:
                    if not e.get('levels') or len(res) < 3: continue
                    for level, row in e['levels'].items():
                        extra = [i for i in (row or [0] * 4 + [[]])[4] if i not in res[2][4]]
                        if int(level) in known or levels.get(level) or not extra: continue
                        levels[level] = rows[1][:4] + [[i for i in rows[1][4] if i[0] is not None] + extra]
                        kept_levels[name] += 1; unknown_extras.discard((gear, int(level)))
                    break
                levels = collections.OrderedDict(sorted(levels.items(), key=lambda kv: int(kv[0])))
            if levels: level_rows += len(levels)
            # Improvement of some gears is only opened for the first part by game: up to +4.
            # Known by no costs of +6~+9 from any source, and nobody has ever improved one of +4 or above.
            max_level = 0
            if rows[1] == UNKNOWN_ROW and max((lv for o in by_gear[gear] for b in o['levels'] for lv in o['levels'][b]), default=9) < 4:
                max_level = 4; capped.add(gear)
            key = json.dumps([upgrade, rp['res'], rows, levels])
            e = entries.setdefault(key, {'upgrade': upgrade, 'resource': [rp['res']] + rows, 'levels': levels, 'max_level': max_level, 'helpers': collections.defaultdict(set), 'generic': set()})
            for h, ds in rp['helpers'].items(): e['helpers'][h] |= ds
            if rp['generic']: e['generic'] |= rp['days']
        result = []
        for e in entries.values():
            req = []
            if e['generic']: req.append([[d in e['generic'] for d in range(7)], False])
            patterns = collections.OrderedDict()
            for h in sorted(e['helpers']): patterns.setdefault(tuple(sorted(e['helpers'][h])), []).append(h)
            for ds, ships in patterns.items(): req.append([[d in ds for d in range(7)], ships])
            imp = {'upgrade': e['upgrade'], 'req': req, 'resource': e['resource']}
            if e['levels']: imp['levels'] = e['levels']
            if e['max_level']: imp['max_level'] = e['max_level']
            result.append(imp)
            for di, d in enumerate(DAYS):
                ships = (NO_HELPER if di in e['generic'] else []) + [h for h in sorted(e['helpers']) if di in e['helpers'][h]]
                if ships:
                    cur = days[d].setdefault(str(gear), [])
                    cur.extend(s for s in ships if s not in cur)
        # entries with upgrade last, like existing data
        improvement[str(gear)] = sorted(result, key=lambda e: bool(e['upgrade']))
    report['records (list / detail / result)'] = '%d / %d / %d' % (len(slotlists), len(details), len(results))
    report['helper ships seen'] = len({r['helper_ship_id'] for r in slotlists})
    report['lists submitted with wrong helper ship, helper ignored (helper, day, real helpers)'] = sorted(
        (rec['helper_ship_id'], DAYS[rec['day']], misattributed[rec['id']]) for rec in slotlists if rec['id'] in misattributed)
    report['recipes'] = len(recipes)
    report['gears'] = len(improvement)
    report['cost rows taken from other recipes of the same gear'] = inferred
    report['cost changes by game updates recognized'] = cost_changes
    report['levels with costs fitting neither their range nor extra items, ignored'] = ignored_records
    report['rows of single levels written to `levels`'] = level_rows
    report['levels with extra items filled from'] = dict(kept_levels)
    report['levels with extra items unknown, written as null (gear, level)'] = sorted(unknown_extras)
    report['gears only improvable up to +4, written as `max_level`'] = sorted(capped)
    report['cost rows filled from'] = dict(kept_rows)
    report['cost rows unknown, written as -1 (gear, recipe, band)'] = unknown_rows
    report['upgrade targets (result never submitted) filled from'] = dict(kept_target)
    report['upgrades with unknown target, left out (gear, recipe)'] = unknown_target
    report['upgrades (recipe never seen at max level) filled from'] = dict(kept_upgrade)
    report['recipes never seen at max level and no upgrade known elsewhere, assumed no upgrade'] = unknown_max
    return improvement, days, report

def write_akashi_json(days, path):
    old = json.load(open(path, encoding='utf-8-sig'))
    known = {g for d in DAYS for g in days[d]}
    lines = ['{']
    for di, d in enumerate(DAYS):
        merged = {g: v for g, v in old.get(d, {}).items() if g not in known}
        merged.update(days[d])
        lines.append('\t"%s" : {' % d)
        keys = sorted(merged, key=int)
        for ki, g in enumerate(keys):
            lines.append('\t\t"%s" : [ %s ]%s' % (g, ', '.join(map(str, merged[g])), ',' if ki < len(keys) - 1 else ''))
        lines.append('\t}' + (',' if di < len(DAYS) - 1 else ''))
    lines.append('}')
    open(path, 'w', encoding='utf8', newline='\n').write('\n'.join(lines) + '\n')

def write_nedb(imp, path):
    dump = lambda o: json.dumps(o, separators=(',', ':'), ensure_ascii=False)
    lines = [l for l in open(path, encoding='utf8').read().split('\n') if l]
    seen = set(); out = []
    for l in lines:
        d = json.loads(l)
        if str(d['id']) in imp:
            d['improvement'] = imp[str(d['id'])]; d['improvable'] = True
            l = dump(d)
        seen.add(str(d['id'])); out.append(l)
    for g in sorted(set(imp) - seen, key=int):
        out.append(dump({'id': int(g), 'improvable': True, 'improvement': imp[g]}))
    open(path, 'w', encoding='utf8', newline='\n').write('\n'.join(out) + '\n')
    return len(out)

def main():
    refresh = '--refresh' in sys.argv; dry = '--dry-run' in sys.argv
    data = [fetch(n, refresh) for n in ('remodel_slotlist', 'remodel_slotlist_detail', 'remodel_slot')]
    nedb = os.path.join(ROOT, 'src/data/WhoCallsTheFleet_items.nedb')
    fallbacks = [('existing data', load_existing(nedb))]
    start2 = sys.argv[sys.argv.index('--akashi-list') + 1] if '--akashi-list' in sys.argv else None
    if start2: fallbacks.insert(0, ('akashi-list', load_akashi_list(start2, refresh)))
    improvement, days, report = build(*data, fallbacks, start2)
    for k, v in report.items(): print('%s: %s' % (k, v))
    json.dump({'improvement': improvement, 'days': days}, open(os.path.join(CACHE, 'built.json'), 'w', encoding='utf8'))
    if dry: return
    write_akashi_json(days, os.path.join(ROOT, 'src/data/akashi.json'))
    count = write_nedb(improvement, nedb)
    print('item db has %d entries now, update `expectedItemCount` in src/library/modules/WhoCallsTheFleetDb.js if changed' % count)

if __name__ == '__main__': main()
