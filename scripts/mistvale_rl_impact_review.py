"""Freeze, then score paired SEARCH attacks. Only the original 36 feed pages are used."""
from pathlib import Path
from collections import defaultdict
import hashlib
import json
import re
import subprocess

from mistvale_rl_impact import HOME, SCRIPTS, D, raw, sha, np, read, save, vector
from mistvale_rl_impact_center import folder, N, LABELS

FEED = HOME.parent / 'inlet' / 'selfplay-attack-feed' / '25a19e8fcb5634c49439c915890051465ee4f57e9571f7e1a91fb0856d219433'
TIP = 'da02f451af3bef6ca300fecb2fdc12b127101c3863e5ac41926802731aa0a8a5'
PLAYER = SCRIPTS / 'mistvale-rl-impact-play.mjs'
RULES = ('terminal', 'margin', 'exchange', 'joint')
STYLES = ('trade', 'protect')
FIELDS = 'lord commander healer hero ranged role pressure threat ownLord dealt kill taken loss'.split()
SEED = 50281
DRAWS = 10000


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def models():
    d = folder()
    base = d.parent
    p, q = read(base / 'plan.json'), read(d / 'plan.json')
    require(p['split'] == q['split'] == 'search' and p['through'] == N == 180, 'Training split')
    require(p['teacher'] == sha(SCRIPTS / 'mistvale_rl_impact.py') and
            p['source'] == D.name and p['chain'] == raw(D / f'through-{N}.json') and
            p['boards'] == sha(base / 'terrain.json'), 'Training archive')
    require(q['code'] == sha(SCRIPTS / 'mistvale_rl_impact_center.py') and
            q['source'] == sha(base / 'plan.json') and
            q['label'] == raw(LABELS / f'through-{N}.json'), 'Correction archive')
    terrain = set(read(base / 'terrain.json'))
    require(len(terrain) == N, 'Duplicate training terrain')
    weights, stamps = {}, {}
    for name, path, plan in [('public', base, p), ('centered', d, q)]:
        require(sha(path / 'model.json') == plan['model'], 'Changed model')
        w = read(path / 'model.json')
        require(set(w) == {'terminal', 'exchange'} and
                all(len(a) == 26 and np.isfinite(a).all() for a in w.values()), 'Invalid weights')
        weights[name] = w
        stamps[name] = dict(plan=sha(path / 'plan.json'), model=plan['model'])
    return weights, stamps, terrain


def projection(first, n):
    opts = [{k: t[k] for k in FIELDS} for t in first['options']]
    return dict(n=n, event=dict(round=first['round'], index=first['index'], options=opts,
                                picks={k: first['picks'][k] for k in STYLES}))


# The sealed files are compact canonical JSON. Decode only the public first
# event and bookkeeping IDs before the commit. Never decode results, links,
# the parent result or the per-page scorecard in the inference pass.
HEADER = re.compile(r'\{"i":(\d+),"seat":(\d+),"terrain":"([0-9a-f]{64})","players":([234]),'
                    r'"arm":"[a-zA-Z0-9-]+","empty":(?:true|false),"remnant":(?:true|false),"first":')
RECEIPT = re.compile(r'\{"b":(\d+),"chain":"([0-9a-f]{64})","input":"[0-9a-f]{64}","rows":"([0-9a-f]{64})"')


def public_page(text):
    decoder = json.JSONDecoder()
    for match in HEADER.finditer(text):
        i, seat, terrain, n = match.groups()
        first, end = decoder.raw_decode(text, match.end())
        require(text.startswith(',"prefix":', end), 'Unknown feed format')
        yield dict(i=int(i), seat=int(seat), terrain=terrain, n=int(n)), first


def public_inputs(trained):
    spec = read(FEED / 'plan.json')
    require(spec['split'] == 'search' and spec['revision'] == FEED.name and spec['pages'] == 36,
            'Not the pinned SEARCH feed')
    chain = raw(FEED / 'plan.json')
    boards = {}
    cases, views, hashes = [], [], []
    for j in range(36):
        seal = FEED / f'closed-{j}.json'
        match = RECEIPT.match(seal.read_text(encoding='utf8'))
        require(match and int(match[1]) == j and match[2] == chain, 'Broken feed chain')
        chain = raw(seal)
        path = FEED / f'rows-{j}.json'
        require(raw(path) == match[3], 'Modified feed page')
        hashes.append(match[3])
        records = list(public_page(path.read_text(encoding='utf8')))
        require(len(records) == 18, 'Missing seat')
        for idx, (tag, first) in enumerate(records):
            h = tag['terrain']
            i, n, seats = boards.setdefault(h, (tag['i'], tag['n'], set()))
            require((i, n) == (tag['i'], tag['n']) and tag['seat'] not in seats, 'Mixed board')
            seats.add(tag['seat'])
            if first is None or h in trained:
                continue
            cases.append(dict(**tag, page=j, row=idx, offset=first['offset'], prior=first['prior']))
            views.append(projection(first, n))
    require(chain == TIP and len(boards) == 216 and
            all(seats == set(range(n)) for i, n, seats in boards.values()), 'Invalid feed seal')
    return cases, views, hashes, sorted(trained.intersection(boards))


def reference(net, view):
    e, n = view['event'], view['n']
    def score(t):
        x = vector(t, e['round'], n, bool(t['commander']))
        return {k: float(x @ w) for k, w in net.items()}
    options = e['options']
    base = score(options[e['index']])
    seen, deltas = set(), []
    for k in STYLES:
        i = e['picks'][k]
        if i == -1 or i in seen:
            continue
        require(0 <= i < len(options) and i != e['index'], 'Bad substitute')
        seen.add(i)
        d = {h: v - base[h] for h, v in score(options[i]).items()}
        deltas.append(dict(k=k, **d))
    def best(head, floor, joint=False):
        good = [d for d in deltas if d[head] > floor and (not joint or d['exchange'] > .15)]
        return max(good, key=lambda d: d[head])['k'] if good else 'shoal'
    routes = dict(terminal=best('terminal', 0.), margin=best('terminal', .01),
                  exchange=best('exchange', .15), joint=best('terminal', 0., True))
    return dict(routes=routes, deltas=deltas)


def infer(weights, views):
    payload = json.dumps(dict(models=weights, views=views), allow_nan=False, separators=(',', ':'))
    proc = subprocess.run(['node', '--max-old-space-size=128', str(PLAYER)], input=payload,
                          capture_output=True, text=True, encoding='utf8', check=True)
    scores = json.loads(proc.stdout)
    peak = 0.
    for t, view in zip(scores, views, strict=True):
        require(t.keys() == weights.keys(), 'Model set changed')
        for name, net in weights.items():
            expected = reference(net, view)
            require(expected['routes'] == t[name]['routes'], 'JS/Python policy mismatch')
            for a, b in zip(t[name]['deltas'], expected['deltas'], strict=True):
                require(a['k'] == b['k'], 'Option order mismatch')
                peak = max(peak, *(abs(a[k] - b[k]) for k in ('terminal', 'exchange')))
    require(peak < 1e-12, 'Value mismatch')
    return scores, peak


def reveal(root, views, hashes):
    commit = read(root / 'commit.json')
    for key in ('plan', 'views', 'routes'):
        require(commit[key] == sha(root / (key + '.json')), 'Changed commitment')
    plans = read(root / 'routes.json')
    require(read(root / 'views.json') == views, 'Changed public observations')
    receipts = []
    loaded, rows = -1, None
    for p, view in zip(plans, views, strict=True):
        if loaded != p['page']:
            loaded = p['page']
            path = FEED / f'rows-{loaded}.json'
            require(raw(path) == hashes[loaded], 'Changed results')
            rows = read(path)
        r = rows[p['row']]
        e = r['first']
        require((r['i'], r['seat'], r['terrain'], r['players'], e['offset'], e['prior']) ==
                (p['i'], p['seat'], p['terrain'], p['n'], p['offset'], p['prior']) and
                projection(e, r['players']) == view, 'Score attached to a different event')
        # Only actual canonical styles with verified receipts may be scored.
        bank = {'shoal': r['results']['shoal']}
        seen = {}
        for k in STYLES:
            idx = e['picks'][k]
            original = 'shoal' if idx == -1 else seen.setdefault(idx, k)
            require(r['from'][k] == original and r['links'][k] == r['links'][original] and
                    r['results'][k] == r['results'][original], 'Invalid alias')
            if original == k:
                require(r['links'][k] != r['links']['shoal'], 'No substitute receipt')
                bank[k] = r['results'][k]
        for t in bank.values():
            require(t['win'] == (t['winner'] == r['seat']) and not (t['win'] and t['timeout']),
                    'Invalid outcome')
        choices = {'shoal': 'shoal'}
        for name, policy in p['scores'].items():
            for rule in RULES:
                choices[name + '/' + rule] = policy['routes'][rule]
        require(set(choices.values()) <= set(bank), 'Unplayed route')
        receipts.append(dict(terrain=r['terrain'], n=r['players'], seat=r['seat'], i=r['i'],
                             choices=choices, bank=bank))
    return receipts


def summary(rows, draws=DRAWS):
    # Resample physical maps with all their eligible seats together. Stratify
    # by player count. Recompute the eligible-seat denominator in every draw.
    names = list(rows[0]['choices'])
    index = {name: j for j, name in enumerate(names)}
    maps = defaultdict(lambda: np.zeros(len(names) + 1))
    wins, late, changed = [], [], []
    for r in rows:
        choices = [r['choices'][k] for k in names]
        g = [r['bank'][k] for k in choices]
        w = [int(t['win']) for t in g]
        maps[r['n'], r['terrain']] += np.array([1, *w])
        wins.append(w)
        late.append([int(t['timeout']) for t in g])
        changed.append([int(k != 'shoal') for k in choices])
    rng = np.random.default_rng(SEED)
    samples = np.zeros((draws, len(names) + 1))
    for n in (2, 3, 4):
        group = [a for (size, _), a in maps.items() if size == n]
        if group:
            freq = rng.multinomial(len(group), [1/len(group)] * len(group), size=draws)
            samples += freq @ np.stack(group)
    rates = samples[:, 1:] / samples[:, :1]
    w = np.asarray(wins)
    def compare(name, baseline):
        a, b = index[name], index[baseline]
        delta = w[:, a] - w[:, b]
        ci = np.quantile(rates[:, a] - rates[:, b], [.025, .975])
        return dict(net=int(delta.sum()), gained=int((delta > 0).sum()), lost=int((delta < 0).sum()),
                    pp=100*float(delta.mean()), ci95pp=(100*ci).tolist())
    table = {}
    for j, name in enumerate(names):
        table[name] = dict(wins=int(w[:, j].sum()), timeouts=sum(t[j] for t in late),
                           changed=sum(t[j] for t in changed), **compare(name, 'shoal'))
    diff = {k: compare('centered/' + k, 'public/' + k) for k in RULES}
    return dict(maps=len(maps), seats=len(rows), scores=table, centeredVsPublic=diff)


def run():
    weights, stamps, trained = models()
    cases, views, hashes, excluded = public_inputs(trained)
    scores, peak = infer(weights, views)
    code = {p.name: sha(p) for p in (Path(__file__), PLAYER, SCRIPTS / 'mistvale-rl-impact-value.mjs')}
    rev = hashlib.sha256(json.dumps([code, stamps, TIP], sort_keys=True).encode()).hexdigest()[:18]
    root = HOME / ('impact-review-' + rev)
    plan = dict(split='search', feed=FEED.name, tip=TIP, models=stamps, code=code, excluded=excluded,
                trainingMaps=len(trained), baseline='One Shoal seat versus V13.12 opponents',
                sample='First eligible public strike per seat. A timeout is a non-win. No other attack is imputed.',
                thresholds=dict(terminal=0., margin=.01, exchange=.15, joint=[0., .15]),
                order='Strict gains. Joint maximizes terminal among qualifying options. Ties follow trade, protect.',
                bootstrap=dict(seed=SEED, draws=DRAWS, unit='whole terrain by player count', interval='percentile 95%'))
    save(root / 'plan.json', plan)
    save(root / 'views.json', views)
    save(root / 'routes.json', [dict(**p, scores=s) for p, s in zip(cases, scores, strict=True)])
    save(root / 'commit.json', dict(peak=peak, **{k: sha(root / (k + '.json')) for k in ('plan', 'views', 'routes')}))
    rows = reveal(root, views, hashes)
    save(root / 'receipts.json', rows)
    result = dict(commit=sha(root / 'commit.json'), receipts=sha(root / 'receipts.json'),
                  overlap=len(excluded), peak=peak, **summary(rows))
    save(root / 'summary.json', result)
    print(root)
    print(json.dumps(result))


if __name__ == '__main__':
    run()
