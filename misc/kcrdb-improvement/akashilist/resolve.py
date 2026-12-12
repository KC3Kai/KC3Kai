# Resolve akashi-list helper ship names to ship master ids
import json, re, sys, collections
import os
# Game master data (response of /kcsapi/api_start2/getData), path given by environment variable
START2 = os.environ.get('KC3_START2') or 'api_start2.json'
m = json.load(open(START2, encoding='utf8'))
m = m.get('api_data', m)
ships = {s['api_id']: s for s in m['api_mst_ship'] if s['api_id'] < 1500}
byname = collections.defaultdict(list)
for s in ships.values(): byname[s['api_name']].append(s['api_id'])
prev = collections.defaultdict(list)
for s in ships.values():
    a = int(s.get('api_aftershipid') or 0)
    if a: prev[a].append(s['api_id'])
def chain(sid):
    """ordered remodel chain of the family containing sid, from base form"""
    base = sid; seen = {sid}
    while True:
        ps = [p for p in prev[base] if p not in seen]
        # choose predecessor which is not part of a cycle from base
        if not ps: break
        base = min(ps, key=lambda p: ships[p]['api_sortno'] or 9999) if len(ps) > 1 else ps[0]
        seen.add(base)
    # base might be within a convertible loop start; walk to real base by lowest sortno w/o predecessor outside
    out = []; cur = base
    while cur and cur not in out:
        out.append(cur); cur = int(ships[cur].get('api_aftershipid') or 0)
    if cur in out:
        k = out.index(cur); loop = out[k:]
        loop.sort(key=lambda i: (len(ships[i]['api_name']), out.index(i)))
        out = out[:k] + loop
    return out
def norm(n): return re.sub(r'[\s　.]', '', n).lower()
nname = collections.defaultdict(list)
for s in ships.values(): nname[norm(s['api_name'])].append(s['api_id'])
ALIAS = {
  'C.d.C nuovo': 'Conte di Cavour nuovo', 'Gambier BayMk.II': 'Gambier Bay Mk.II',
}
def find(name):
    name = ALIAS.get(name, name)
    ids = byname.get(name) or nname.get(norm(name))
    if not ids: return None
    return ids[0] if len(ids) == 1 else ids

SOYA = [699, 645, 650]
def token_form(fam, base_id, first_id, tok):
    """resolve a shorthand form token (改二 / 特 / 航 / Deux ...) within family -> ship id"""
    names = {i: ships[i]['api_name'] for i in fam}
    bn, fn = names[fam[0]], names[first_id]
    root = re.sub(r'(改.*|航.*|甲|乙.*| Mk\.II.*| due| Deux| andra| nuovo| zwei| drei)$', '', fn)
    cands = []
    for cand in (root + tok, fn + tok, bn + tok, root + ' ' + tok, root + tok + '改二', root + '改二' + tok):
        cands += [i for i in fam if names[i] == cand and i not in cands]
    if not cands and tok in ('航', '護'): cands = [i for i in fam if tok in names[i]][:1]
    if not cands: cands = [i for i in fam if names[i].endswith(tok)]
    if len(cands) < 1: raise ValueError('token %s in %s' % (tok, list(names.values())))
    return cands[0]
def parse_name(name):
    """-> (explicit ids or None, first id, family chain, excluded ids, flags)"""
    if name == '吹雪改三護(六式)': name = '吹雪改三護'
    m = re.match(r'^(.*?)\((.*)\)$', name)
    main, paren = (m.group(1), m.group(2)) if m else (name, '')
    if main == '吹雪改三護': main = '吹雪改三護(六式)'
    parts = re.split(r'[/・]', main) if not main.startswith('吹雪改三護') else [main]
    if main.startswith('宗谷'):
        return {'ids': [699] if 'のみ' in paren else list(SOYA), 'exact': True}
    first = find(parts[0])
    if first is None or isinstance(first, list): raise ValueError('unresolved ' + name)
    fam = chain(first)
    ids = [first]
    for tok in parts[1:]:
        f = find(tok)
        ids.append(f if isinstance(f, int) and f in fam else token_form(fam, fam[0], first, tok))
    excl = []; extra = []
    if paren.endswith('不可'):
        for tok in paren[:-2].split('/'):
            rng = tok.endswith('～'); tok = tok.rstrip('～')
            e = token_form(fam, fam[0], first, tok)
            excl += fam[fam.index(e):] if rng else [e]
    elif paren.endswith('可'):
        f = find(paren[:-1]); extra = [f] if f in fam else []
        return {'ids': ids, 'exact': True, 'fam': fam, 'excl': [], 'extra': extra, 'only': True}
    elif paren and paren not in ('更新先注意',): raise ValueError('paren ' + name)
    return {'ids': ids, 'exact': False, 'fam': fam, 'excl': excl, 'extra': extra}
def expand_rows(names):
    """names: helper names of one table (rows may refer to different forms of the same family)
    -> list of id lists aligned with names; Akashi herself for no specific helper.
    A name covers that form and all later remodels, except forms excluded by `(X不可)`
    and forms named by another row of the same table (which then follow that row's weekdays).
    Extra forms after `/` or `・` are added back explicitly."""
    parsed = [None if n in ('-', '') else parse_name(n) for n in names]
    out = []
    for i, p in enumerate(parsed):
        if p is None: out.append([182, 187]); continue
        if 'fam' not in p: out.append(list(p['ids'])); continue
        fam = p['fam']; first = p['ids'][0]
        if p.get('only'): out.append([first] + p['extra']); continue
        ids = fam[fam.index(first):]
        for j, q in enumerate(parsed):
            if j == i or not q or q.get('fam') != fam: continue
            o = q['ids'][0]
            if fam.index(o) > fam.index(first):
                ids = [x for x in ids if fam.index(x) < fam.index(o)]
            for o in q['ids'][1:] + q.get('extra', []):
                if o != first: ids = [x for x in ids if x != o]
        ids = [x for x in ids if x not in p['excl']]
        ids += [x for x in p['ids'][1:] if x not in ids]
        out.append(ids)
    return out
