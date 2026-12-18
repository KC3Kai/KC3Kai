# Parse akashi-list.me detail pages into raw structured improvement data
import re, glob, html, json, sys
def clean(t):
    t = re.sub(r'<script.*?</script>|<style.*?</style>|<svg.*?</svg>', '', t, flags=re.S)
    t = re.sub(r'src=data:image[^> ]*', '', t)
    return t
def txt(s): return html.unescape(re.sub(r'<[^>]+>', '', s)).replace('\xa0', ' ').strip()
def pair(s):
    s = txt(s)
    m = re.match(r'^(\d+|\?|-)\s*/\s*(\d+|\?|-)$', s)
    if not m: return None
    f = lambda x: int(x) if x.isdigit() else -1
    return [f(m.group(1)), f(m.group(2))]
def consumed(td):
    """-> list of [key, count]; key = int slotitem id or 'use:<jp name>'"""
    out = []
    if txt(td) in ('-', ''): return out
    # split into figure / anchor / plain chunks, each chunk has one image and a count
    chunks = re.findall(r'<figure.*?</figure>', td, flags=re.S)
    if not chunks: chunks = [td]
    for c in chunks:
        m = re.search(r'(?:data-)?src=\S*?(weapon(\d+)|[A-Za-z][\w\-]*)\.png(?:\s+alt=("[^"]*"|[^\s>]+))?', c)
        cnt = re.search(r'×\s*(\d+)', txt(c))
        if not m: raise ValueError('no img: ' + c[:200])
        key = int(m.group(2)) if m.group(2) else 'use:' + (m.group(3) or m.group(1)).strip('"')
        out.append([key, int(cnt.group(1)) if cnt else 1])
    return out
def extra_materials(tr):
    """Extra items consumed on some levels of +6 ~ +9 -> {level: [[key, count], ...]}"""
    out = {}
    parts = re.split(r'<span>\s*(?:★|&#9733;)\s*(\d+)\s*</span>', tr)
    for level, seg in zip(parts[1::2], parts[2::2]):
        items = []
        for a in re.findall(r'<a\b[^>]*>.*?</a>', seg, flags=re.S):
            wid = re.search(r'data-wid=w(\d+)', a)
            title = re.search(r'title=("[^"]*"|[^\s>]+)', a)
            cnt = re.search(r'×\s*(\d+)', txt(a))
            if wid: key = int(wid.group(1))
            elif title: key = 'use:' + html.unescape(title.group(1).strip('"'))
            else: raise ValueError('extra material: ' + a[:200])
            items.append([key, int(cnt.group(1)) if cnt else 1])
        if not items: raise ValueError('no extra material of level ' + level)
        out[level] = items
    return out
def parse_table(tb):
    rows = re.findall(r'<tr[^>]*>(.*?)</tr>', tb, flags=re.S)
    common = {}; kinds = {}; cur = None; res = None; order = []; last = None
    i = 0
    while i < len(rows):
        r = rows[i]; i += 1
        m = re.search(r'<th class="title (kind\d+)"[^>]*>(.*?)</th>', r, flags=re.S)
        if m:
            cur = m.group(1); kinds[cur] = {'label': txt(m.group(2))}; order.append(cur); continue
        if 'class=resource ' in r or 'class=resource>' in r:
            res = [int(x) for x in re.findall(r'ri-(?:fuel|ammo|steel|bauxite)">(\d+)<', r)]
            continue
        if 'add-material' in r:
            if last is None: raise ValueError('extra materials without row')
            last['extra'] = extra_materials(r); continue
        m = re.match(r'\s*<th class=border-right(?: rowspan=\d+)?>(.*?)</th>(.*)', r, flags=re.S)
        if not m: continue
        label = txt(m.group(1))
        tds = re.findall(r'<td[^>]*>.*?</td>', m.group(2), flags=re.S)
        if label == '★' or len(tds) < 3: continue
        key = {'0 ～ 5': 'r0', '6 ～ 9': 'r6', 'MAX': 'rmax'}.get(label)
        if not key: raise ValueError('label ' + label)
        row = {'dev': pair(tds[0]), 'screw': pair(tds[1]), 'items': consumed(tds[2])}
        tgt = kinds[cur] if cur else common
        if key == 'rmax' and row['dev'] is None:
            assert txt(tds[0]) in ('-', ''), txt(tds[0])
            continue
        if key == 'r6' and row['dev'] is None and txt(tds[0]) == '-':
            # costs not known yet, shown as question marks by KC3
            row = {'dev': [-1, -1], 'screw': [-1, -1], 'items': []}
        assert row['dev'] and row['screw'], (label, txt(tds[0]), txt(tds[1]))
        tgt[key] = row; last = row
        if key == 'rmax':
            # next row is upgrade target
            up = rows[i] if i < len(rows) else ''
            a = re.search(r'<a data-wid=w(\d+)[^>]*>(.*?)</a>', up, flags=re.S)
            if a:
                tgt['upgrade'] = int(a.group(1))
                st = re.search(r'★\s*(\d+|max|MAX)', txt(up))
                tgt['upgrade_star'] = 0 if not st else 10 if st.group(1).lower() == 'max' else int(st.group(1))
                i += 1
    return {'common': common, 'kinds': kinds, 'order': order, 'res': res}
def parse_ships(sb):
    out = []
    for m in re.finditer(r'<div class=support-ship>(?:<img (?:data-)?src=\S*?/s(\w+)\.png>)?<div class="?weeks ?(kind\d+)?"?>(.*?)</div>(.*?)</div>', sb, flags=re.S):
        days = [('class=enable' in s) for s in re.findall(r'<span[^>]*>', m.group(3))]
        assert len(days) == 7, m.group(0)[:300]
        out.append({'img': m.group(1), 'kind': m.group(2), 'days': days, 'name': txt(m.group(4))})
    return out
def parse_page(path):
    t = clean(open(path, encoding='utf8').read())
    i = t.find('<div class=resource-table'); j = t.find('<div class=update-table')
    body = t[i:j if j > 0 else None]
    routes = []
    for sec in re.split(r'(?=<div class=resource-table)', body):
        if not sec.startswith('<div class=resource-table'): continue
        tb = re.search(r'<table>(.*?)</table>', sec, flags=re.S).group(1)
        r = parse_table(tb)
        sm = re.search(r'<div class="?support-ship-table[^>]*>(.*?)</table>', sec, flags=re.S)
        r['ships'] = parse_ships(sm.group(1)) if sm else []
        r['has_ship_table'] = bool(sm)
        if sm: assert len(r['ships']) == sm.group(1).count('class=support-ship>'), path
        routes.append(r)
    return routes
def parse_all(page_dir):
    out = {}; errors = []
    for f in sorted(glob.glob(page_dir + '/w*.html')):
        gid = int(re.search(r'w(\d+)\.html$', f).group(1))
        try: out[gid] = parse_page(f)
        except Exception as e: errors.append((f, repr(e)[:300]))
    return out, errors
if __name__ == '__main__':
    out, errors = parse_all(sys.argv[1] if len(sys.argv) > 1 else 'd')
    for e in errors: print('ERR', *e)
    json.dump(out, open('raw.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(len(out))
