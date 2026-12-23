"""Value network for the playouts of rounds 5 and 6: every seat's chance to win, from the whole board of a playout.

The input is the record of scripts/mistvale-rl-league-ledger.mjs. One small network scores each living seat from its
own numbers, its share of the totals, its lead over the strongest rival and the setting of the match. A softmax over
the living seats and `nobody` (a game can run out of rounds) turns the scores into chances. The seats share the
network, so one position teaches it about each of them.

The chances that a reviewer sees are always out of sample: the maps are dealt into folds, and the positions of a map
are valued by networks that never saw a game of that map.
"""
import numpy as np

SEATS = 4
NOBODY = SEATS
# Amounts whose size matters less the larger they are.
LOGS = ('leaderHp', 'leaderMax', 'hp', 'maxHp', 'power', 'volley', 'gold', 'income', 'wood', 'stone', 'metal', 'gem',
        'crystal', 'danger', 'guard', 'strike', 'goalHp')
SHARES = ('units', 'hp', 'power', 'volley', 'gold', 'income', 'villages', 'sources', 'buildings', 'leaderHp', 'heroes')
FAR = 30.   # a distance beyond this says no more than "far away"


def design(board, seats, fields):
    """Network inputs of a batch: per seat (n, 4, D), who is alive (n, 4), and for `nobody` (n, C)."""
    b = {k: board[:, i] for i, k in enumerate(fields['board'])}
    s = {k: seats[:, :, i] for i, k in enumerate(fields['seat'])}
    alive = s['alive'] > 0
    wide = lambda x: np.repeat(x[:, None], SEATS, 1)
    cols, names = [], []
    def add(name, x):
        names.append(name)
        cols.append(np.where(alive, x, 0).astype(np.float32))
    for k in fields['seat']:
        if k in ('alive', 'race'):
            continue
        add(k, np.log1p(s[k]) if k in LOGS else np.minimum(s[k], FAR) if k.endswith('Near') else s[k])
    for k in SHARES:
        own = np.where(alive, s[k], 0)
        add('share/' + k, own / np.maximum(own.sum(1, keepdims=True), 1e-6))
        # The strongest other seat: the best of the row, or the second best for the best itself.
        rank = np.sort(own, 1)[:, ::-1]
        rival = np.where((own == rank[:, :1]) & (np.arange(SEATS) == own.argmax(1)[:, None]), rank[:, 1:2], rank[:, :1])
        add('lead/' + k, np.log1p(own) - np.log1p(rival))
    for r in range(6):
        add(f'race/{r}', s['race'] == r)
    setting = dict(left=np.minimum(b['left'], 40) / 40, late=b['round'] / np.maximum(b['limit'], 1),
                   living=b['living'] / SEATS, city=b['city'], eliminate=b['eliminate'], fogAll=b['fogAll'],
                   fogSome=b['fogSome'], size=b['size'] / 4, richness=b['richness'] / 3, actions=b['actions'] / 4)
    setting.update({f'players/{n}': b['players'] == n for n in (2, 3, 4)})
    setting.update({f'phase/{n}': b['phase'] == n for n in range(4)})
    for k, x in setting.items():
        add(k, wide(x))
    power = np.where(alive, s['power'], 0)
    nobody = np.stack([np.asarray(x, np.float32) for x in setting.values()] +
                      [power.max(1) / np.maximum(power.sum(1), 1e-6), 1. / np.maximum(b['left'], 1.)], 1)
    return np.stack(cols, 2), alive, nobody.astype(np.float32), names


def chances(p, x, alive, c):
    """The chance of each seat and of nobody (n, 5), and the hidden layer."""
    score, hidden = x @ p['u'], None
    if 'W' in p:
        hidden = np.tanh(x @ p['W'] + p['b'])
        score = score + hidden @ p['w']
    z = np.concatenate([np.where(alive, score, -1e9), (c @ p['c'] + p['d'])[:, None]], 1)
    z = z - z.max(1, keepdims=True)
    q = np.exp(z)
    return q / q.sum(1, keepdims=True), hidden


def loss_and_gradient(p, x, alive, c, target, weight, decay=0.):
    """Weighted cross entropy of the winner, with a quadratic penalty on the matrices."""
    q, hidden = chances(p, x, alive, c)
    rows, share = np.arange(len(q)), weight / weight.sum()
    loss = -float((share * np.log(np.maximum(q[rows, target], 1e-12))).sum())
    e = q.copy()
    e[rows, target] -= 1
    e *= share[:, None]
    seat, flat = np.where(alive, e[:, :SEATS], 0).reshape(-1), x.reshape(-1, x.shape[2])
    g = dict(u=seat @ flat, c=e[:, NOBODY] @ c, d=e[:, NOBODY].sum())
    if hidden is not None:
        h = hidden.reshape(-1, hidden.shape[2])
        back = seat[:, None] * p['w'] * (1 - h * h)
        g.update(w=seat @ h, W=flat.T @ back, b=back.sum(0))
    if decay:
        for k in g:
            if k not in ('b', 'd'):
                loss += .5 * decay * float((p[k] ** 2).sum())
                g[k] = g[k] + decay * p[k]
    return loss, g


def average_loss(p, d, rows, batch=16384):
    total = 0.
    for at in range(0, len(rows), batch):
        part = rows[at:at + batch]
        q, _ = chances(p, d['x'][part], d['alive'][part], d['c'][part])
        right = np.maximum(q[np.arange(len(part)), d['target'][part]], 1e-12)
        total -= float((d['weight'][part] * np.log(right)).sum())
    return total / float(d['weight'][rows].sum())


def fit(d, train, valid, hidden, seed, epochs=40, batch=2048, rate=2e-3, decay=1e-4, patience=5):
    """Adam on the rows `train`, stopped by the loss on the rows `valid`. d: arrays as made by prepare()."""
    rng = np.random.default_rng(seed)
    width, extra = d['x'].shape[2], d['c'].shape[1]
    p = dict(u=np.zeros(width, np.float32), c=np.zeros(extra, np.float32), d=np.float32(-3.))
    if hidden:
        p.update(W=rng.normal(size=(width, hidden)).astype(np.float32) / np.float32(np.sqrt(width)),
                 b=np.zeros(hidden, np.float32), w=np.zeros(hidden, np.float32))
    first, second = {k: np.zeros_like(v) for k, v in p.items()}, {k: np.zeros_like(v) for k, v in p.items()}
    best, kept, worse, step = average_loss(p, d, valid), {k: np.copy(v) for k, v in p.items()}, 0, 0
    for epoch in range(epochs):
        order = rng.permutation(train)
        for at in range(0, len(order), batch):
            part = np.sort(order[at:at + batch])
            _, g = loss_and_gradient(p, d['x'][part], d['alive'][part], d['c'][part], d['target'][part],
                                     d['weight'][part], decay)
            step += 1
            for k in p:
                first[k] = .9 * first[k] + .1 * g[k]
                second[k] = .999 * second[k] + .001 * g[k] ** 2
                p[k] = (p[k] - rate * (first[k] / (1 - .9 ** step)) /
                        (np.sqrt(second[k] / (1 - .999 ** step)) + 1e-8)).astype(np.float32)
        now = average_loss(p, d, valid)
        if now < best - 1e-5:
            best, kept, worse = now, {k: np.copy(v) for k, v in p.items()}, 0
        else:
            worse += 1
            if worse >= patience:
                break
    return kept, best, epoch + 1


def quality(d, chance, rows):
    """Log loss of the given chances on some rows, next to that of a reader who only counts the living seats."""
    target, weight, alive = d['target'][rows], d['weight'][rows], d['alive'][rows]
    nobody = np.clip(np.average(target == NOBODY, weights=weight), 1e-6, 1 - 1e-6)
    even = np.where(target == NOBODY, -np.log(nobody), np.log(np.maximum(alive.sum(1), 1)) - np.log(1 - nobody))
    mine = -np.log(np.maximum(chance[rows][np.arange(len(target)), target], 1e-12))
    return dict(n=len(target), even=float(np.average(even, weights=weight)),
                network=float(np.average(mine, weights=weight)))


def prepare(board, seats, winner, state, fields):
    """Everything fit() needs. Every decision weighs the same, however many positions its playouts left."""
    x, alive, c, names = design(board, seats, fields)
    counts = np.bincount(state)
    weight = (1. / counts[state]).astype(np.float32)
    target = np.where(winner < 0, NOBODY, winner).astype(np.int64)
    return dict(x=x, alive=alive, c=c, target=target, weight=weight / weight.mean(), names=names)


def scales(d, rows):
    """Mean and spread of every input over the living seats of the given rows, then the same for `nobody`."""
    x, c = d['x'][rows][d['alive'][rows]], d['c'][rows]
    return dict(mean=x.mean(0, dtype=np.float64), sd=x.std(0, dtype=np.float64),
                cm=c.mean(0, dtype=np.float64), cs=c.std(0, dtype=np.float64))


def scaled(x, alive, c, by):
    """Inputs of mean 0 and spread 1. A column that never changed in the rows behind `by` stays at zero."""
    even = lambda sd: np.where(sd > 1e-6, sd, np.inf)
    return (np.where(alive[:, :, None], (x - by['mean']) / even(by['sd']), 0).astype(np.float32),
            ((c - by['cm']) / even(by['cs'])).astype(np.float32))


def standardized(d, rows):
    """d with columns of mean 0 and spread 1 over the living seats of the given rows."""
    x, c = scaled(d['x'], d['alive'], d['c'], scales(d, rows))
    return dict(d, x=x, c=c)


def committee(d, fold, f, folds=5, sizes=(0, 32, 96), seed=1, **options):
    """Networks for the positions of fold f, from all others. No position has the fold `folds`: that uses them all.

    Each network leaves out one more fold to decide when to stop. Their average loss there also picks the size of the
    network, without a look at fold f. The chances of a committee are the mean over its networks.
    """
    rows = np.flatnonzero(fold != f)
    by = scales(d, rows)
    x, c = scaled(d['x'], d['alive'], d['c'], by)
    data, trials = dict(d, x=x, c=c), []
    for size in sizes:
        members = [fit(data, np.flatnonzero((fold != f) & (fold != v)), np.flatnonzero(fold == v), size,
                       [seed, f, v, size], **options) for v in range(folds) if v != f and np.any(fold == v)]
        trials.append((float(np.mean([m[1] for m in members])), size, members))
    loss, size, members = min(trials, key=lambda t: t[0])
    return dict(members=[m[0] for m in members], by=by, data=data,
                chosen=dict(fold=f, hidden=size, inner=loss, tried={str(t[1]): t[0] for t in trials},
                            epochs=[m[2] for m in members]))


def out_of_sample(d, fold, folds=5, sizes=(0, 32, 96), seed=1, log=lambda text: None, keep=lambda f, team: None,
                  **options):
    """Chances of every row from networks that saw no row of its fold. `keep` gets the committee of each fold."""
    result, chosen = np.zeros((len(fold), SEATS + 1), np.float32), []
    for f in range(folds):
        test = np.flatnonzero(fold == f)
        if not len(test):
            continue
        team = committee(d, fold, f, folds, sizes, seed, **options)
        data = team.pop('data')
        result[test] = np.mean([chances(p, data['x'][test], data['alive'][test], data['c'][test])[0]
                                for p in team['members']], 0)
        row = team['chosen']
        chosen.append(dict(fold=f, rows=len(test), **{k: row[k] for k in ('hidden', 'inner', 'tried', 'epochs')}))
        keep(f, team)
        log(f"fold {f + 1} of {folds}: hidden {row['hidden']}, loss on the inner folds " +
            ', '.join(f'{k}: {v:.4f}' for k, v in row['tried'].items()))
    return result, chosen


# --- Networks in a file, for the game workers and the browser -----------------------------------------------------

def export(team, fields, names, **about):
    """A committee as plain numbers. scripts/mistvale-rl-league-chances.mjs reads the same file."""
    plain = lambda v: np.asarray(v, np.float64).tolist()
    return dict(about, board=list(fields['board']), seat=list(fields['seat']), names=list(names),
                nobody=[*names[names.index('race/5') + 1:], 'topPower', 'last'],
                **{k: plain(v) for k, v in team['by'].items()},
                members=[{k: plain(v) for k, v in p.items()} for p in team['members']])


def judge(file, board, seats):
    """Chances of every seat and of nobody (n, 5) from an exported committee."""
    x, alive, c, names = design(board, seats, file)
    if names != file['names']:
        raise ValueError('The network has other inputs than this version computes')
    x, c = scaled(x, alive, c, {k: np.array(file[k]) for k in ('mean', 'sd', 'cm', 'cs')})
    return np.mean([chances({k: np.asarray(v, np.float32) for k, v in p.items()}, x, alive, c)[0]
                    for p in file['members']], 0)
