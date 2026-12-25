"""What an opening is worth to a seat, told from the setup of the match alone.

The thinking player asks this question anew for every seat and answers it with playouts. Here a small network learns the
answer from the playouts of thousands of other seats. It knows what everybody knows before the first round: the rules,
the races and who moves when. Its answer is a win rate, of which only the differences between the openings of one seat
mean anything.

A network is a dict of plain lists, so that it can be stored as JSON. `mistvale-rl-league-worth.mjs` reads it in the
language of the browser and gives the same numbers.
"""
import numpy as np

FORMAT = 'mistvale-opening-worth-1'
TOWN = ('actions', 'trade', 'train', 'craft', 'build', 'project')
SETUP = (*(f'players/{n}' for n in (2, 3, 4)), *(f'race/{r}' for r in range(6)), *(f'rival/{r}' for r in range(6)),
         'city', 'leaders', 'fog/off', 'fog/partial', 'fog/all', 'large', 'richness', 'turn', 'first', 'last',
         'limits', *(f'limit/{k}' for k in TOWN), 'buildings', 'project/either', 'project/trade', 'project/beacon')
SCALE = .1          # the network counts in tenths of a win rate, so that its outputs are of size 1


def setup(config, seat):
    """What the seat knows about the match, in the order of SETUP."""
    races, limits, city = config['races'], config.get('townLimits') or {}, config['mode'] == 'city'
    others = [r for k, r in enumerate(races) if k != seat]
    # A town without a limit on something counts as 0, a limit of one action per round as 1, of two as a half.
    town = [1 / limits[k] if limits.get(k) else 0 for k in TOWN]
    return [float(x) for x in (
        *(len(races) == n for n in (2, 3, 4)), *(races[seat] == r for r in range(6)), *(r in others for r in range(6)),
        city, config['victory'] == 'leaders', *(config['fog'] == f for f in ('off', 'partial', 'all')),
        config['size'] == 4, config['richness'] / 3, seat / (len(races) - 1), seat == 0, seat == len(races) - 1,
        bool(limits), *town, config.get('buildings', 0) / 6 if city else 0,
        *(city and config.get('project') == p for p in ('either', 'trade', 'beacon')))]


def parts(option):
    """The names that an opening is joined from. v13.12 without an opening has none."""
    return [] if option == 'base' else option.split('+')


def coded(names, option, usual):
    """The opening as the network sees it: which parts it has, and whether the player of the archive would take it."""
    own = parts(option)
    unknown = set(own) - set(names)
    if unknown:
        raise ValueError(f'The network has never seen {sorted(unknown)}')
    return [*(float(p in own) for p in names), float(option == usual)]


# --- Learning -----------------------------------------------------------------------------------------------------

def table(rows, configs):
    """The playouts of many seats as arrays. All openings that a seat has played under the same dice are one unit.

    rows: dicts with j, seat, options, usual and plays, of which the first four columns are option, dice, how, chance.
    configs: the setup of every map by its number.
    """
    names = sorted({p for r in rows for o in r['options'] for p in parts(o)})
    x, code, y, unit, seats, maps = [], [], [], [], [], []
    for n, r in enumerate(rows):
        own = [coded(names, o, r['usual']) for o in r['options']]
        for d in sorted({p[1] for p in r['plays']}):
            plays = [p for p in r['plays'] if p[1] == d]
            if len(plays) < 2:
                continue        # nothing to compare
            x.append(setup(configs[r['j']], r['seat']))
            seats.append(n)
            maps.append(r['j'])
            for p in plays:
                code.append(own[p[0]])
                y.append(p[3])
                unit.append(len(x) - 1)
    return dict(names=names, x=np.array(x), code=np.array(code), y=np.array(y, float), unit=np.array(unit),
                seats=np.array(seats), maps=np.array(maps))


def centred(values, unit, units):
    """The values of every unit without their mean: what the seat gains or loses by its choice."""
    n = np.bincount(unit, minlength=units)
    return values - (np.bincount(unit, values, units) / np.maximum(n, 1))[unit]


def fit(data, chosen=None, hidden=(48, 48), epochs=25, rate=3e-3, decay=1., drop=.1, batch=16, members=2, seed=1):
    """A network from the units `chosen`. Several members start from other weights, and their mean is the answer."""
    units = np.arange(len(data['x'])) if chosen is None else np.flatnonzero(chosen)
    mean = data['x'][units].mean(0)
    sd = data['x'][units].std(0)
    sd[sd < 1e-6] = 0       # an input that never changes says nothing
    inner = np.where(sd > 0, (data['x'] - mean) / np.where(sd > 0, sd, 1), 0)
    # The rows of a unit stand together: where they begin and how many they are.
    first, count = np.searchsorted(data['unit'], np.arange(len(data['x']))), np.bincount(data['unit'])
    trained = []
    for m in range(members):
        rng = np.random.default_rng([seed, m])
        sizes = [data['x'].shape[1] + data['code'].shape[1], *hidden, 1]
        weights = [rng.normal(0, np.sqrt(2 / a) if i < len(hidden) else .01 / np.sqrt(a), (a, b))
                   for i, (a, b) in enumerate(zip(sizes[:-1], sizes[1:]))]
        bias = [np.zeros(b) for b in sizes[1:]]
        both = [*weights, *bias]
        first_moment, second_moment = [np.zeros_like(p) for p in both], [np.zeros_like(p) for p in both]
        steps, t = epochs * max(1, len(units) // batch), 0
        for _ in range(epochs):
            order = rng.permutation(units)
            for at in range(0, max(1, len(units) - batch + 1), batch):
                some = order[at:at + batch]
                rows = np.concatenate([np.arange(first[u], first[u] + count[u]) for u in some])
                own = np.repeat(np.arange(len(some)), count[some])
                layers = [np.hstack([inner[some][own], data['code'][rows]])]
                for w, b in zip(weights[:-1], bias[:-1]):
                    h = np.maximum(0, layers[-1] @ w + b)
                    layers.append(h * (rng.random(h.shape) >= drop) / (1 - drop))
                out = (layers[-1] @ weights[-1] + bias[-1])[:, 0]
                # Only differences within a unit count, so the level of a seat costs the network nothing.
                g = (centred(out - data['y'][rows] / SCALE, own, len(some)) / len(rows))[:, None]
                slopes, shifts = [None] * len(weights), [None] * len(weights)
                for i in reversed(range(len(weights))):
                    slopes[i], shifts[i] = layers[i].T @ g, g.sum(0)
                    if i:
                        g = (g @ weights[i].T) * (layers[i] > 0)
                t += 1
                pace = rate * .5 * (1 + np.cos(np.pi * t / steps))
                for k, (p, slope) in enumerate(zip(both, [*slopes, *shifts])):
                    first_moment[k] += .1 * (slope - first_moment[k])
                    second_moment[k] += .001 * (slope * slope - second_moment[k])
                    p -= pace * (first_moment[k] / (1 - .9 ** t) / (np.sqrt(second_moment[k] / (1 - .999 ** t)) + 1e-8)
                                 + (decay * p if k < len(weights) else 0))
        trained.append(dict(weights=[w.tolist() for w in weights], bias=[b.tolist() for b in bias]))
    return dict(format=FORMAT, inputs=list(SETUP), parts=list(data['names']), mean=mean.tolist(), sd=sd.tolist(),
                members=trained)


# --- Reading ------------------------------------------------------------------------------------------------------

def answers(network, x, code):
    """The output of the network for rows of setups and coded openings."""
    mean, sd = np.array(network['mean']), np.array(network['sd'])
    inner = np.hstack([np.where(sd > 0, (x - mean) / np.where(sd > 0, sd, 1), 0), code])
    total = np.zeros(len(inner))
    for member in network['members']:
        h = inner
        for w, b in zip(member['weights'][:-1], member['bias'][:-1]):
            h = np.maximum(0, h @ np.array(w) + np.array(b))
        total += (h @ np.array(member['weights'][-1]) + np.array(member['bias'][-1]))[:, 0]
    return SCALE * total / len(network['members'])


def worth(network, config, seat, options, usual):
    """What the network expects of every opening of this seat, next to the mean of them all."""
    if network.get('format') != FORMAT or tuple(network['inputs']) != SETUP:
        raise ValueError('This network was made for other inputs')
    x = np.repeat([setup(config, seat)], len(options), 0)
    out = answers(network, x, np.array([coded(network['parts'], o, usual) for o in options]))
    return out - out.mean()


def folds(maps, count, seed=1):
    """A number below `count` for every unit. All units of a map have the same one."""
    known = np.unique(maps)
    part = dict(zip(known.tolist(), np.random.default_rng(seed).permutation(len(known)) % count))
    return np.array([part[j] for j in maps.tolist()])


def crossed(data, count=5, **options):
    """What networks say about seats of maps that they have not learned from, one number per row of the table."""
    part, out = folds(data['maps'], count), np.zeros(len(data['y']))
    for k in range(count):
        network = fit(data, part != k, seed=100 + k, **options)
        rows = part[data['unit']] == k
        out[rows] = answers(network, data['x'][data['unit'][rows]], data['code'][rows])
    return centred(out, data['unit'], len(data['x']))


def spread(data, told, noise=None):
    """How much the openings of a seat differ in truth, and how much of that `told` leaves open. All in win rate.

    The noise of one playout comes from the seats that have played their openings under two sets of dice: whatever the
    two do not have in common is chance. Without such seats it has to be given.
    """
    units = len(data['x'])
    n = np.bincount(data['unit'], minlength=units)
    y = centred(data['y'], data['unit'], units)
    twice = {}
    for u, s in enumerate(data['seats'].tolist()):
        twice.setdefault(s, []).append(u)
    first = np.searchsorted(data['unit'], np.arange(units))
    apart, free = 0., 0
    for pair in (p[:2] for p in twice.values() if len(p) > 1):
        a, b = ({tuple(data['code'][r]): data['y'][r] for r in range(first[u], first[u] + n[u])} for u in pair)
        gaps = np.array([a[k] - b[k] for k in a if k in b])
        if len(gaps) > 1:
            apart += ((gaps - gaps.mean()) ** 2).sum() / 2
            free += len(gaps) - 1
    chance = apart / free if free else noise ** 2
    whole = (y ** 2).sum() / (n - 1).sum() - chance
    left = ((y - told) ** 2).sum() / (n - 1).sum() - chance
    return dict(noise=float(chance ** .5), openings=float(max(whole, 0) ** .5), left=float(max(left, 0) ** .5),
                told=float(1 - left / whole) if whole > 0 else 0., pairs=int(free),
                ratio=float(max(left, 1e-4) / max(chance, 1e-6)))


# --- The choice ---------------------------------------------------------------------------------------------------

def guided(options, prior, steps, ratio, plays):
    """The pick once more from stored playouts, and the playouts that it needs.

    The same rule as guided() in scripts/mistvale-rl-league-choice.mjs. The columns of a playout: option, dice, how,
    chance, at, hash, ms. Raises KeyError when a playout is missing that the rule asks for.
    """
    known = {(p[0], p[1]): p for p in plays}
    found, worth_now, used = [[] for _ in options], list(prior), []
    def twins(i, j):
        n = min(len(found[i]), len(found[j]))
        return n > 0 and all(found[i][d][5] == found[j][d][5] for d in range(n))
    def order():
        alone = [i for i, own in enumerate(found) if not any(len(x) > len(own) and twins(i, j)
                                                             for j, x in enumerate(found))]
        return sorted(alone, key=lambda i: (-worth_now[i], i))
    for keep, dice in steps:
        race = []
        for i in order():
            if len(race) < (keep or len(options)) and not any(twins(i, j) for j in race):
                race.append(i)
        for d in range(dice):
            for i in race:
                if len(found[i]) == d:
                    found[i].append(known[i, d])
                    used.append(known[i, d])
        shift = mass = 0.
        seen = [None] * len(options)
        for i, rows in enumerate(found):
            if rows:
                total = 0.      # not sum(): since Python 3.12 it rounds otherwise than a plain addition
                for p in rows:
                    total += p[3]
                trust, gap = len(rows) * ratio / (1 + len(rows) * ratio), total / len(rows) - prior[i]
                shift += trust * gap
                mass += trust
                seen[i] = trust, gap
        worth_now = [prior[i] if seen[i] is None else prior[i] + seen[i][0] * (seen[i][1] - shift / mass)
                     for i in range(len(options))]
    return options[order()[0]], used, worth_now
