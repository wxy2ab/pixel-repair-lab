"""League learner for the recurrent Mistvale policy. NumPy only.

Reads the binary rollouts of mistvale-rl-league-worker.mjs. Policy frames get
GAE advantages and a clipped PPO update, with a Bernoulli loss on the win
forecast. A frame that carries the command of v13.12 for the same position
(every teacher frame, and a policy frame with a hint) adds an imitation loss.
The network is the one in mistvale_rl_numpy.py, so every checkpoint still
loads in the browser actor. A run with a mentor adds one head, T: on a learner
frame with a hint, TRUST_LIMIT * tanh([1, h] @ T / TRUST_LIMIT) is added to
the score of the hinted command. The browser actor does not know that head.

The widths of the inputs come from the rollouts. A network whose inputs carry
the columns of a feature set (scripts/mistvale-rl-league-features.mjs) names
that set in its file, and only the league worker can load it.

This module never imports mistvale_rl_worker, which pins BLAS to one thread.
"""
from concurrent.futures import ThreadPoolExecutor
import gzip
import json
import math
import os
from pathlib import Path
import struct
import time

import numpy as np

MAGIC = b'MVLG'
FORMAT = 'mistvale-rl-league-rollout'
POLICY, TEACHER = 0, 1
NONE = 65535  # a frame without a hint
TRUST_LIMIT = 3.  # bound of the score a network adds to the adviser's command

DEFAULTS = dict(
    lam=.9,               # GAE lambda per round, no discount
    clip=.2, entropy=.01, vf=.5,
    bc=0.,                # weight of the imitation loss on frames with the command of v13.12
    teacher_value=False,  # also fit the win forecast on teacher frames
    policy=True,          # False keeps only the value and imitation terms
    trust=True,           # stop and verify the update by its KL divergence
    epochs=3, steps=16, batch=64, lr=3e-4, max_norm=.65,
    kl_stop=.03, kl_window=4, kl_max=.06, retries=2,
    adv_floor=.05, drift_max=1e-3, memory=4e9, threads=4, probe=256,
    rows=262144)          # option rows of one padded batch: a batch with more takes its options in parts


def init(seed, s=671, a=171, hidden=128, action=64):
    """Same draws as mistvale_rl_numpy.init."""
    rng = np.random.default_rng(seed)
    def normal(m, n, scale=1.0):
        return (rng.normal(size=(m, n)) * (scale / np.sqrt(m))).astype(np.float32)
    return dict(W=normal(s, hidden, 1.7), R=normal(hidden, hidden, .46),
                K=normal(hidden + 1, action, .08), F=normal(a, action, 1.6),
                V=normal(hidden + 1, 1, .2))


def export(w, features='base'):
    """The policy file of these weights. A sealed network (`base`) carries no name of a feature set."""
    model = dict(format=1, s=w['W'].shape[0], a=w['F'].shape[0],
                 hidden=w['R'].shape[0], action=w['F'].shape[1],
                 weights={k: v.ravel().tolist() for k, v in w.items()})
    if features != 'base':
        model['features'] = features
    return model


def unpack(model):
    s, a, h, d = map(model.get, ('s', 'a', 'hidden', 'action'))
    shapes = dict(W=(s, h), R=(h, h), K=(h + 1, d), F=(a, d), V=(h + 1, 1))
    if 'T' in model['weights']:
        shapes['T'] = (h + 1, 1)
    return {k: np.asarray(model['weights'][k], np.float32).reshape(shape) for k, shape in shapes.items()}


def with_trust(w):
    """Add the head that weighs the adviser's command. It starts at zero and changes nothing until trained."""
    w.setdefault('T', np.zeros((w['R'].shape[0] + 1, 1), w['R'].dtype))
    return w


def wilson(k, n, z=1.96):
    """Wilson score interval for k successes in n games."""
    if n <= 0:
        return 0., 1.
    p = k / n
    centre = p + z * z / (2 * n)
    spread = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return max(0., (centre - spread) / (1 + z * z / n)), min(1., (centre + spread) / (1 + z * z / n))


def read_rollout(path, full=True):
    """Return (header, arrays). With full=False decode only the per-frame scalars."""
    if full:
        raw = gzip.decompress(Path(path).read_bytes())
    else:
        with gzip.open(path, 'rb') as stream:
            raw = stream.read(8)
            raw += stream.read(struct.unpack_from('<I', raw, 4)[0] if len(raw) == 8 else 0)
            header = json.loads(raw[8:].decode('utf8'))
            raw += stream.read((-len(raw)) % 8 + header['arrays']['state']['offset'])
    if raw[:4] != MAGIC:
        raise ValueError(f'Not a league rollout: {path}')
    size = struct.unpack_from('<I', raw, 4)[0]
    header = json.loads(raw[8:8 + size].decode('utf8'))
    if header.get('format') != FORMAT or header.get('version') != 1:
        raise ValueError(f'Unknown rollout version: {path}')
    start = 8 + size + (-(8 + size)) % 8
    arrays = {}
    for name, spec in header['arrays'].items():
        first = start + spec['offset']
        if first + spec['bytes'] > len(raw):
            continue
        count = int(np.prod(spec['shape'], dtype=np.int64))
        arrays[name] = np.frombuffer(raw, np.dtype(spec['dtype']), count, first).reshape(spec['shape'])
    return header, arrays


def gae(values, outcome, lam, cut=None):
    """Undiscounted GAE of one seat. The only reward is the outcome after its last decision.

    cut[t] says that the seat's next decision after t belongs to a later round. The trace decays by lam only
    there, so the reach of a command is counted in rounds, however many commands a turn has. Without cut
    every decision decays the trace.
    """
    adv = np.empty(len(values), np.float64)
    following, carry = float(outcome), 0.
    for t in range(len(values) - 1, -1, -1):
        carry = following - values[t] + (lam if cut is None or cut[t] else 1.) * carry
        adv[t] = carry
        following = values[t]
    return adv


def survey(paths, lam):
    """Read the scalars of every rollout. Attach outcomes, advantages and seat tracks."""
    games = []
    for path in paths:
        header, a = read_rollout(path, full=False)
        meta, n = header['meta'], header['n']
        seat, kind, rounds = a['seat'].astype(np.int64), a['kind'], a['round'].astype(np.int64)
        z = np.zeros(n, np.float32)
        if meta.get('winner') is not None:
            z[seat == meta['winner']] = 1
        value = a['value'].astype(np.float64)
        adv, tracks, phase = np.zeros(n), [], np.zeros(n, np.float32)
        for k in np.unique(seat):
            idx = np.flatnonzero(seat == k)
            modes = np.unique(kind[idx])
            if len(modes) != 1:
                raise ValueError(f'A seat changed its role in {path}')
            tracks.append(idx)
            phase[idx] = np.arange(len(idx)) / max(1, len(idx) - 1)
            if modes[0] == POLICY:
                adv[idx] = gae(value[idx], float(z[idx[0]]), lam, np.append(np.diff(rounds[idx]) > 0, True))
        count = a['count'].astype(np.int64)
        offset = np.concatenate(([0], np.cumsum(count)[:-1]))
        if int(count.sum()) != header['m']:
            raise ValueError(f'Damaged rollout {path}')
        games.append(dict(
            path=path, meta=meta, n=n, m=header['m'], S=header['S'], A=header['A'], H=header['H'],
            seat=seat, kind=kind, z=z, value=a['value'], logp=a['logp'], raw=a['raw'], count=count,
            chosen=a['chosen'], hint=a['hint'],
            offset=offset, adv=adv, tracks=tracks, phase=phase, norm=np.zeros(n, np.float32),
            bytes=4 * (n * (header['S'] + header['H']) + header['m'] * (header['A'] + 1))))
    return games


def shards(games, budget):
    """Consecutive groups of games whose decoded arrays fit the memory budget."""
    out, used = [[]], 0
    for i, g in enumerate(games):
        if out[-1] and used + g['bytes'] > budget:
            out.append([])
            used = 0
        out[-1].append(i)
        used += g['bytes']
    return out


def load(games, ids, threads=4):
    def one(i):
        return i, read_rollout(games[i]['path'])[1]
    with ThreadPoolExecutor(max(1, threads)) as pool:
        return dict(pool.map(one, ids))


def windows(games, ids, steps, teacher=True):
    out = []
    for i in ids:
        for idx in games[i]['tracks']:
            if teacher or games[i]['kind'][idx[0]] == POLICY:
                out.extend((i, idx[p:p + steps]) for p in range(0, len(idx), steps))
    return out


def make_batch(games, arrays, wins, hidden, dtype=np.float32, options=True):
    """Padded arrays of a group of windows. Without `options` the offered commands are left out."""
    b, l = len(wins), max(len(idx) for _, idx in wins)
    c = max(int(games[i]['count'][idx].max()) for i, idx in wins) if options else 0
    first = games[wins[0][0]]
    z = lambda *shape: np.zeros(shape, dtype)
    d = dict(h=z(b, hidden), x=z(b, l, first['S']), f=z(b, l, c, first['A'] if options else 0),
             bias=np.full((b, l, c), -1e9, dtype), action=np.zeros((b, l), np.int64),
             active=z(b, l), old=z(b, l), v0=z(b, l), adv=z(b, l), target=z(b, l), ppo=z(b, l), bc=z(b, l),
             label=np.zeros((b, l), np.int64), shown=z(b, l))
    for row, (i, idx) in enumerate(wins):
        g, a, n = games[i], arrays[i], len(idx)
        d['h'][row] = a['h0'][idx[0]]
        d['x'][row, :n] = a['state'][idx]
        d['active'][row, :n] = 1
        d['action'][row, :n] = a['chosen'][idx]
        d['old'][row, :n] = a['logp'][idx]
        d['v0'][row, :n] = a['value'][idx]
        d['adv'][row, :n] = g['norm'][idx]
        d['target'][row, :n] = g['z'][idx]
        d['ppo'][row, :n] = g['kind'][idx] == POLICY
        d['bc'][row, :n] = g['kind'][idx] == TEACHER
        hint = g['hint'][idx]
        d['shown'][row, :n] = hint != NONE
        d['label'][row, :n] = np.where(hint != NONE, hint, 0)
        for col, t in enumerate(idx) if options else ():
            o, k = g['offset'][t], g['count'][t]
            d['f'][row, col, :k] = a['feat'][o:o + k]
            d['bias'][row, col, :k] = a['bias'][o:o + k]
    return d


def forward(w, batch):
    """mistvale_rl_numpy.forward in the precision of the batch."""
    x = batch['x']
    b, l, _ = x.shape
    h = batch['h']
    state = np.empty((b, l, 1 + h.shape[1]), x.dtype)
    state[:, :, 0] = 1
    wx = x @ w['W']
    for j in range(l):
        h = np.tanh(wx[:, j] + h @ w['R'])
        state[:, j, 1:] = h
    query = state @ w['K']
    f = batch['f']
    n, c, a = b * l, f.shape[2], f.shape[3]
    code = np.tanh(f.reshape(n * c, a) @ w['F']).reshape(n, c, -1)
    logits = (code @ query.reshape(n, -1, 1)).reshape(b, l, c) + batch['bias']
    if 'T' in w:
        # The network's own weight for the adviser's command, on learner frames that have one.
        raw = (state @ w['T']).reshape(b, l)
        logits[np.arange(b)[:, None], np.arange(l)[None, :], batch['label']] += \
            batch['shown'] * batch['ppo'] * TRUST_LIMIT * np.tanh(raw / TRUST_LIMIT)
    logits -= logits.max(axis=2, keepdims=True)
    logp = logits - np.log(np.exp(logits).sum(axis=2, keepdims=True))
    value = 1 / (1 + np.exp(-np.clip((state @ w['V']).reshape(b, l), -60, 60)))
    return state, query, code, logp, value


def gradient(w, batch, clip=.2, entropy=.01, vf=.5, bc=0., policy=True, teacher_value=False):
    """Loss and gradient of one padded batch. Each real frame has weight 1/frames.

    Learner frames: clipped PPO surrogate, entropy bonus, Bernoulli value loss.
    Frames with the command of v13.12 (`shown`): bc * its negative log likelihood.
    Teacher frames also take the value loss on request.
    """
    state, query, code, logp, value = forward(w, batch)
    b, l, c = logp.shape
    n = b * l
    active = batch['active']
    wt = active / max(1., float(active.sum()))
    learner, teacher, shown = batch['ppo'], batch['bc'], batch['shown']
    pick, label = batch['action'], batch['label']
    sel = np.take_along_axis(logp, pick[..., None], axis=2)[..., 0]
    ref = np.take_along_axis(logp, label[..., None], axis=2)[..., 0]
    p = np.exp(logp)
    ent = -(p * logp).sum(axis=2)
    adv = batch['adv']
    diff = np.where(learner > 0, sel - batch['old'], 0.)
    ratio = np.exp(np.clip(diff, -20, 20))
    surrogate = -np.minimum(adv * ratio, adv * np.clip(ratio, 1 - clip, 1 + clip))
    use = ((adv > 0) & (ratio <= 1 + clip)) | ((adv < 0) & (ratio >= 1 - clip))
    on = 1. if policy else 0.
    dsel = -wt * (on * learner * adv * ratio * use)   # d loss / d log p(chosen)
    dref = -wt * (bc * shown)                         # d loss / d log p(command of v13.12)
    bonus = wt * learner * (on * entropy)
    target = batch['target']
    fit = learner + teacher if teacher_value else learner
    bounded = np.clip(value, 1e-7, 1 - 1e-7)
    bce = -(target * np.log(bounded) + (1 - target) * np.log(1 - bounded))
    loss = wt * (on * learner * surrogate + bc * shown * -ref - on * entropy * learner * ent + vf * fit * bce)
    count = lambda mask: float(mask.sum())
    total = lambda mask, x: float((mask * x).sum())
    stats = dict(
        loss=float(loss.sum()), frames=count(active), learner=count(learner), teacher=count(teacher),
        shown=count(shown),
        fit=count(fit), surrogate=total(learner, surrogate), kl=total(learner, ratio - 1 - diff),
        clipped=total(learner, np.abs(ratio - 1) > clip), entropy=total(learner, ent),
        bce=total(fit, bce), brier=total(fit, (value - target) ** 2),
        nll=total(shown, -ref), agree=total(shown, logp.argmax(axis=2) == label))
    dz = -(dsel + dref)[..., None] * p + bonus[..., None] * p * (logp + ent[..., None])
    dz = dz.reshape(n, c)
    dz[np.arange(n), pick.reshape(n)] += dsel.reshape(n)
    dz[np.arange(n), label.reshape(n)] += dref.reshape(n)
    dc = dz[:, :, None] * query.reshape(n, 1, -1) * (1 - code ** 2)
    dq = (dz[:, None, :] @ code).reshape(n, -1)
    dv = (wt * vf * fit * (value - target)).reshape(n, 1)
    rows = state.reshape(n, -1)
    grads = {'K': rows.T @ dq, 'V': rows.T @ dv,
             'F': batch['f'].reshape(n * c, -1).T @ dc.reshape(n * c, -1)}
    dh = dq @ w['K'][1:].T + dv @ w['V'][1:].T
    if 'T' in w:
        slope = 1 - np.tanh((state @ w['T']).reshape(b, l) / TRUST_LIMIT) ** 2
        dt = (dz[np.arange(n), label.reshape(n)] * (shown * learner * slope).reshape(n)).reshape(n, 1)
        grads['T'] = rows.T @ dt
        dh = dh + dt @ w['T'][1:].T
    dh = dh.reshape(b, l, -1)
    ds = np.empty_like(dh)
    carry = np.zeros_like(batch['h'])
    for j in reversed(range(l)):
        ds[:, j] = (dh[:, j] + carry) * (1 - state[:, j, 1:] ** 2)
        carry = ds[:, j] @ w['R'].T
    prev = np.concatenate((batch['h'][:, None], state[:, :-1, 1:]), axis=1)
    grads.update(R=prev.reshape(n, -1).T @ ds.reshape(n, -1),
                 W=batch['x'].reshape(n, -1).T @ ds.reshape(n, -1))
    return stats, grads


def wide(w, games, arrays, wins, hidden, rows, clip=.2, entropy=.01, vf=.5, bc=0., policy=True,
         teacher_value=False, dtype=np.float32):
    """The loss and gradient of gradient(), for windows whose options do not fit one padded batch.

    The recurrent pass runs once over all windows. The frames then go through the option tower in order of
    slate size, in parts of at most `rows` option rows, so each part is padded to its own widest slate only
    (a single frame with more options is a part of its own). Returns the statistics, the gradient, and how far
    the recorded log probabilities and forecasts are from those of `w`.
    """
    d = make_batch(games, arrays, wins, hidden, dtype, options=False)
    x, h = d['x'], d['h']
    b, l, _ = x.shape
    n = b * l
    state = np.empty((b, l, 1 + h.shape[1]), x.dtype)
    state[:, :, 0] = 1
    wx = x @ w['W']
    for j in range(l):
        h = np.tanh(wx[:, j] + h @ w['R'])
        state[:, j, 1:] = h
    flat = state.reshape(n, -1)
    query = flat @ w['K']
    value = 1 / (1 + np.exp(-np.clip((flat @ w['V']).reshape(n), -60, 60)))
    one = lambda key: d[key].reshape(n)
    active, learner, teacher, shown = one('active'), one('ppo'), one('bc'), one('shown')
    pick, label, adv, old = one('action'), one('label'), one('adv'), one('old')
    wt = active / max(1., float(active.sum()))
    on = 1. if policy else 0.
    if 'T' in w:
        raw = (flat @ w['T']).reshape(n)
        lift = shown * learner * TRUST_LIMIT * np.tanh(raw / TRUST_LIMIT)
    # (frame of the batch, game, frame of the game), the narrowest slate first.
    frames = sorted(((row * l + col, i, int(t)) for row, (i, idx) in enumerate(wins) for col, t in enumerate(idx)),
                    key=lambda item: games[item[1]]['count'][item[2]])
    width = lambda item: int(games[item[1]]['count'][item[2]])
    dq = np.zeros_like(query)
    marked = np.zeros(n, query.dtype)   # the gradient at the score of the command of v13.12
    grad_f = np.zeros(w['F'].shape, query.dtype)
    acc = dict.fromkeys(('loss', 'surrogate', 'kl', 'clipped', 'entropy', 'nll', 'agree'), 0.)
    far = 0.
    at = 0
    while at < len(frames):
        end = at + 1
        while end < len(frames) and (end + 1 - at) * width(frames[end]) <= rows:
            end += 1
        part, at = frames[at:end], end
        m, c = len(part), width(part[-1])
        ids = np.fromiter((item[0] for item in part), np.int64, m)
        f = np.zeros((m, c, w['F'].shape[0]), dtype)
        bias = np.full((m, c), -1e9, dtype)
        for r, (_, i, t) in enumerate(part):
            o, k = games[i]['offset'][t], games[i]['count'][t]
            f[r, :k] = arrays[i]['feat'][o:o + k]
            bias[r, :k] = arrays[i]['bias'][o:o + k]
        q, own = query[ids], np.arange(m)
        code = np.tanh(f.reshape(m * c, -1) @ w['F']).reshape(m, c, -1)
        logits = (code @ q[:, :, None])[:, :, 0] + bias
        if 'T' in w:
            logits[own, label[ids]] += lift[ids]
        logits -= logits.max(axis=1, keepdims=True)
        logp = logits - np.log(np.exp(logits).sum(axis=1, keepdims=True))
        p = np.exp(logp)
        ent = -(p * logp).sum(axis=1)
        sel, ref = logp[own, pick[ids]], logp[own, label[ids]]
        mine, known, weight, gain = learner[ids], shown[ids], wt[ids], adv[ids]
        diff = np.where(mine > 0, sel - old[ids], 0.)
        ratio = np.exp(np.clip(diff, -20, 20))
        surrogate = -np.minimum(gain * ratio, gain * np.clip(ratio, 1 - clip, 1 + clip))
        use = ((gain > 0) & (ratio <= 1 + clip)) | ((gain < 0) & (ratio >= 1 - clip))
        dsel = -weight * (on * mine * gain * ratio * use)
        dref = -weight * (bc * known)
        bonus = weight * mine * (on * entropy)
        dz = -(dsel + dref)[:, None] * p + bonus[:, None] * p * (logp + ent[:, None])
        dz[own, pick[ids]] += dsel
        dz[own, label[ids]] += dref
        dc = dz[:, :, None] * q[:, None, :] * (1 - code ** 2)
        dq[ids] = (dz[:, None, :] @ code)[:, 0, :]
        marked[ids] = dz[own, label[ids]]
        grad_f += f.reshape(m * c, -1).T @ dc.reshape(m * c, -1)
        acc['loss'] += float((weight * (on * mine * surrogate + bc * known * -ref - on * entropy * mine * ent)).sum())
        acc['surrogate'] += float((mine * surrogate).sum())
        acc['kl'] += float((mine * (ratio - 1 - diff)).sum())
        acc['clipped'] += float((mine * (np.abs(ratio - 1) > clip)).sum())
        acc['entropy'] += float((mine * ent).sum())
        acc['nll'] += float((known * -ref).sum())
        acc['agree'] += float((known * (logp.argmax(axis=1) == label[ids])).sum())
        far = max(far, float(np.abs(sel - old[ids]).max()))
    target = one('target')
    fit = learner + teacher if teacher_value else learner
    bounded = np.clip(value, 1e-7, 1 - 1e-7)
    bce = -(target * np.log(bounded) + (1 - target) * np.log(1 - bounded))
    count = lambda mask: float(mask.sum())
    stats = dict(acc, loss=acc['loss'] + float((wt * vf * fit * bce).sum()), frames=count(active),
                 learner=count(learner), teacher=count(teacher), shown=count(shown), fit=count(fit),
                 bce=float((fit * bce).sum()), brier=float((fit * (value - target) ** 2).sum()))
    dv = (wt * vf * fit * (value - target)).reshape(n, 1)
    grads = {'K': flat.T @ dq, 'V': flat.T @ dv, 'F': grad_f}
    dh = dq @ w['K'][1:].T + dv @ w['V'][1:].T
    if 'T' in w:
        dt = (marked * (shown * learner * (1 - np.tanh(raw / TRUST_LIMIT) ** 2))).reshape(n, 1)
        grads['T'] = flat.T @ dt
        dh = dh + dt @ w['T'][1:].T
    dh = dh.reshape(b, l, -1)
    ds = np.empty_like(dh)
    carry = np.zeros_like(d['h'])
    for j in reversed(range(l)):
        ds[:, j] = (dh[:, j] + carry) * (1 - state[:, j, 1:] ** 2)
        carry = ds[:, j] @ w['R'].T
    prev = np.concatenate((d['h'][:, None], state[:, :-1, 1:]), axis=1)
    grads.update(R=prev.reshape(n, -1).T @ ds.reshape(n, -1), W=x.reshape(n, -1).T @ ds.reshape(n, -1))
    real = active > 0
    return stats, grads, (far, float(np.abs(value - one('v0'))[real].max()))


def adam(weights, opt, grads, lr, norm=.65):
    """Same rule as mistvale_rl_numpy.update, so its optimizer files stay usable."""
    magnitude = float(np.sqrt(sum(float(np.square(g).sum()) for g in grads.values())))
    if not np.isfinite(magnitude):
        raise ValueError('non-finite gradient')
    scale = min(1., norm / max(1e-10, magnitude))
    opt['t'] = t = int(opt.get('t', 0)) + 1
    for key, p in weights.items():
        g = grads[key] * scale
        m = opt.setdefault('m' + key, np.zeros_like(p))
        v = opt.setdefault('v' + key, np.zeros_like(p))
        m *= .9
        m += .1 * g
        v *= .999
        v += .001 * g * g
        p -= lr * (m / (1 - .9 ** t)) / (np.sqrt(v / (1 - .999 ** t)) + 1e-8)
        if not np.isfinite(p).all():
            raise ValueError('non-finite parameters')
    return magnitude


def swap(tmp, path, tries=40):
    """Rename a finished file over its target. On Windows a scanner may hold a new file for a moment."""
    for attempt in range(tries):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            if attempt == tries - 1:
                raise
            time.sleep(.25)


def save_optimizer(path, opt):
    path = Path(path)
    tmp = path.with_name(path.stem + f'.{os.getpid()}.tmp.npz')
    np.savez(tmp, **opt)
    swap(tmp, path)


def load_optimizer(path):
    with np.load(path) as old:
        return {k: (int(old[k]) if k == 't' else old[k].copy()) for k in old}


def _copy(x):
    return {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in x.items()}


def _rate(total, count):
    return total / count if count else None


def describe(games):
    """Collection-time statistics, before any update."""
    cat = lambda key, mode: np.concatenate([g[key][g['kind'] == mode] for g in games] or [np.zeros(0)])
    out = dict(games=len(games), frames=int(sum(g['n'] for g in games)))
    tracks = [(g, idx) for g in games for idx in g['tracks']]
    mine = [(g, idx) for g, idx in tracks if g['kind'][idx[0]] == POLICY]
    out.update(learnerFrames=int(sum(len(idx) for _, idx in mine)), learnerSeats=len(mine),
               learnerWins=int(sum(g['z'][idx[0]] for g, idx in mine)),
               teacherFrames=out['frames'] - int(sum(len(idx) for _, idx in mine)))
    z, v = cat('z', POLICY), cat('value', POLICY)
    if len(z):
        p = float(z.mean())
        brier, base = float(((v - z) ** 2).mean()), p * (1 - p)
        phase = cat('phase', POLICY)
        thirds = [phase < 1 / 3, (phase >= 1 / 3) & (phase < 2 / 3), phase >= 2 / 3]
        raw, slate = cat('raw', POLICY), cat('count', POLICY)
        out.update(winShare=p, brier=brier, brierBase=base,
                   explained=1 - brier / base if base > 0 else None,
                   brierThirds=[float(((v[m] - z[m]) ** 2).mean()) if m.any() else None for m in thirds],
                   valueMean=float(v.mean()), valueStd=float(v.std()),
                   logp=float(cat('logp', POLICY).mean()), menuMean=float(raw.mean()),
                   menuP90=float(np.percentile(raw, 90)), slateMean=float(slate.mean()),
                   framesPerSeat=out['learnerFrames'] / max(1, len(mine)))
        hint, chosen = cat('hint', POLICY), cat('chosen', POLICY)
        if (hint != NONE).any():
            # How often the learner had the command of v13.12 at hand, and how often it chose it.
            out.update(hinted=float((hint != NONE).mean()), followed=float((chosen == hint)[hint != NONE].mean()))
    teacher = cat('logp', TEACHER)
    if len(teacher):
        out['teacherNll'] = float(-teacher.mean())
    return out


def fit(weights, opt, paths, config=None, rng=None, log=None):
    """One update from a set of rollout files. Changes weights and opt in place.

    A rejected update restores both. Returns the statistics of the update.
    """
    cfg = {**DEFAULTS, **(config or {})}
    rng = rng or np.random.default_rng(0)
    say = log or (lambda text: None)
    hidden = weights['R'].shape[0]
    games = survey(paths, cfg['lam'])
    if not games:
        raise ValueError('No rollouts')
    # Shards are filled in this order, and the first one is the probe of the update. The files come sorted by
    # kind of game. In a random order every shard holds each kind.
    games = [games[i] for i in rng.permutation(len(games))]
    if any(g['H'] != hidden or g['S'] != weights['W'].shape[0] or g['A'] != weights['F'].shape[0] for g in games):
        raise ValueError('Rollout shape differs from the network')
    report = describe(games)
    # One scale for every learner frame of the batch. Without both a won and
    # a lost seat there is nothing to compare, so only the forecast is fitted.
    adv = np.concatenate([g['adv'][g['kind'] == POLICY] for g in games])
    signal = bool(cfg['policy'] and 0 < report['learnerWins'] < report['learnerSeats'])
    mean, std = (float(adv.mean()), float(adv.std())) if len(adv) else (0., 0.)
    for g in games:
        if signal:
            g['norm'] = np.where(g['kind'] == POLICY, (g['adv'] - mean) / max(cfg['adv_floor'], std), 0).astype(np.float32)
    report.update(advMean=mean, advStd=std, policySignal=signal)
    terms = dict(clip=cfg['clip'], entropy=cfg['entropy'], vf=cfg['vf'], bc=cfg['bc'],
                 policy=signal, teacher_value=cfg['teacher_value'])
    plan = shards(games, cfg['memory'])
    held = {}
    def arrays(ids):
        if len(plan) > 1:
            return load(games, ids, cfg['threads'])
        if not held:
            held.update(load(games, ids, cfg['threads']))
        return held
    # Teacher frames that carry no loss are left out of every batch.
    taught = cfg['bc'] > 0 or cfg['teacher_value']
    probe_ids = plan[0]
    probe = windows(games, probe_ids, cfg['steps'], taught)
    if not probe:
        raise ValueError('No frames to learn from')
    if len(probe) > cfg['probe']:
        probe = [probe[i] for i in np.linspace(0, len(probe) - 1, cfg['probe']).astype(int)]

    taken = dict(padded=0, parts=0)

    def step(w, data, group, check=False):
        """Statistics and gradient of a group of windows. check: also how far the recorded frames are from w."""
        frames = len(group) * max(len(idx) for _, idx in group)
        if frames * max(int(games[i]['count'][idx].max()) for i, idx in group) > cfg['rows']:
            taken['parts'] += not check
            return wide(w, games, data, group, hidden, cfg['rows'], **terms)
        taken['padded'] += not check
        batch = make_batch(games, data, group, hidden)
        stats, grads = gradient(w, batch, **terms)
        if not check:
            return stats, grads, None
        _, _, _, logp, value = forward(w, batch)
        sel = np.take_along_axis(logp, batch['action'][..., None], axis=2)[..., 0]
        real = batch['active'] > 0
        return stats, grads, (float(np.abs(sel - batch['old'])[real].max()),
                              float(np.abs(value - batch['v0'])[real].max()))

    def measure(w):
        data, acc, drift = arrays(probe_ids), {}, [0., 0.]
        for pos in range(0, len(probe), cfg['batch']):
            stats, _, far = step(w, data, probe[pos:pos + cfg['batch']], True)
            for k, v in stats.items():
                acc[k] = acc.get(k, 0.) + v
            drift = [max(a, b) for a, b in zip(drift, far)]
        return dict(kl=_rate(acc['kl'], acc['learner']), entropy=_rate(acc['entropy'], acc['learner']),
                    bce=_rate(acc['bce'], acc['fit']), brier=_rate(acc['brier'], acc['fit']),
                    nll=_rate(acc['nll'], acc['shown']), agree=_rate(acc['agree'], acc['shown']),
                    logpDrift=drift[0], valueDrift=drift[1], frames=int(acc['frames']))

    before = measure(weights)
    report['before'] = before
    if max(before['logpDrift'], before['valueDrift']) > cfg['drift_max']:
        raise ValueError(f'Actor / learner mismatch {before}')
    parent, parent_opt = _copy(weights), _copy(opt)

    def run(lr):
        history, recent, stopped = [], [], False
        for epoch in range(cfg['epochs']):
            acc, norms = {}, []
            for s in rng.permutation(len(plan)):
                data = None  # release one shard before the next is decoded
                data = arrays(plan[s])
                wins = windows(games, plan[s], cfg['steps'], taught)
                order = rng.permutation(len(wins))
                for pos in range(0, len(order), cfg['batch']):
                    stats, grads, _ = step(weights, data, [wins[k] for k in order[pos:pos + cfg['batch']]])
                    if stats['learner']:
                        recent.append(stats['kl'] / stats['learner'])
                    # Each estimate is taken on unseen frames, before its own step.
                    if cfg['trust'] and len(recent) >= cfg['kl_window'] and \
                            np.mean(recent[-cfg['kl_window']:]) > cfg['kl_stop']:
                        stopped = True
                        break
                    norms.append(adam(weights, opt, grads, lr, cfg['max_norm']))
                    for k, v in stats.items():
                        acc[k] = acc.get(k, 0.) + v
                if stopped:
                    break
            if norms:
                history.append(dict(
                    epoch=epoch, steps=len(norms), gradNorm=float(np.mean(norms)),
                    surrogate=_rate(acc['surrogate'], acc['learner']), kl=_rate(acc['kl'], acc['learner']),
                    clipFraction=_rate(acc['clipped'], acc['learner']), entropy=_rate(acc['entropy'], acc['learner']),
                    bce=_rate(acc['bce'], acc['fit']), brier=_rate(acc['brier'], acc['fit']),
                    nll=_rate(acc['nll'], acc['shown']), agree=_rate(acc['agree'], acc['shown'])))
            if stopped:
                break
        return history, stopped

    attempts = []
    accepted = False
    for attempt in range(cfg['retries'] + 1):
        lr = cfg['lr'] / 2 ** attempt
        history, stopped = run(lr)
        after = measure(weights)
        attempts.append(dict(lr=lr, stopped=stopped, kl=after['kl'], steps=sum(h['steps'] for h in history)))
        say(f"  update lr={lr:g} steps={attempts[-1]['steps']} kl={after['kl']} stopped={stopped}")
        if not cfg['trust'] or after['kl'] is None or after['kl'] <= cfg['kl_max']:
            accepted = True
            break
        for k in weights:
            weights[k][...] = parent[k]
        opt.clear()
        opt.update(_copy(parent_opt))
    # batches: how many took their options in one padded batch, and how many in parts.
    report.update(accepted=accepted, attempts=attempts, history=history if accepted else [],
                  after=after if accepted else before, shards=len(plan), batches=taken,
                  optimizerSteps=int(opt.get('t', 0)), lr=attempts[-1]['lr'] if accepted else None)
    return report
