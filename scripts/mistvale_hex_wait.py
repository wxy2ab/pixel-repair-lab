"""Compare opening commitments to the actual continuation available after waiting."""
from pathlib import Path
import sys
import mistvale_hex_learn as net
from mistvale_hex_learn import np, sha, load, write

revision = sha(Path(__file__).read_bytes().replace(b'\r\n', b'\n'))
root = net.HOME / 'hex-wait' / revision
MARGIN = .08

def route(pred):
    return 3 + int(pred[3] > pred[2]) if max(pred[2:4]) > MARGIN else 0

def targets(rows, choices):
    labels = np.asarray([net.labels(t) for t in rows], 'f')
    for j, t in enumerate(rows):
        a = choices[t['i'], t['seat']]
        assert a in (0, 3, 4)
        if a:
            labels[j, :2] -= labels[j, a-1]
    return labels

def run(verify=False):
    source = load(net.DATA/'summary.json')
    assert net.revision == '9b527ef8cd4e381c26a552080e5d4453c5ad1540f80d30f1e195547abaf9c10b'
    rows, edges = [], {}
    for i in range(184, 201):
        batch, adj, key = net.unpack(i, source['plan'])
        assert key == source['pages'][i-184]
        rows.extend(batch)
        for k, a in adj.items():
            if k in edges:
                assert np.array_equal(edges[k], a)
            edges[k] = a
    maps = sorted({t['i'] for t in rows})
    assert len(maps) == 408 and len(rows) == 1224
    # Assign all seats of a map to the same fold. Each fold contains
    # every player count, without a dependence on map ID arithmetic.
    index = {}
    for n in (2, 3, 4):
        group = sorted({t['i'] for t in rows if t['players']==n})
        assert len(group) == 136
        for j, i in enumerate(group):
            index[i] = j % 3
    spec = dict(source=source['plan'], pages=source['pages'][:17], parent=net.revision,
                revision=revision, seeds=net.SEEDS, epoch=12, margin=MARGIN,
                numpy=np.__version__, split='search', folds=sorted(index.items()),
                treatment='start gain vs out-of-fold draft policy', control='hex12')
    ticket = write(root, 'plan', spec, verify)
    print(root, flush=True)
    choices, hashes = {}, {}
    def save(name, value):
        hashes[name] = write(root, name, value, verify)
    def fit(rows, phase, fold, evaluate=None):
        data = net.batch(rows, phase, edges)
        assert len(data[0]) == len(rows)
        if phase == 'start':
            data = (*data[:2], targets(rows, choices), *data[3:])
        predictions = []
        probe = evaluate if evaluate is not None else data
        for seed in net.SEEDS:
            for ep, m in net.fit(data, phase, 'hex', seed):
                if ep != 12:
                    continue
                name = f'{phase}-{fold}-{seed}'
                save(name, {k:v.tolist() for k,v in m.items()})
                logits = net.predict(m,probe)
                assert np.isfinite(logits).all()
                save(name+'-sample', net.outputs(logits[:8],probe[0][:8]))
                predictions.append(logits)
        return np.mean(predictions, axis=0)
    for fold in range(3):
        train = [t for t in rows if index[t['i']] != fold]
        unseen = [t for t in rows if index[t['i']] == fold]
        assert not {t['terrain'] for t in train}.intersection(t['terrain'] for t in unseen)
        logits = fit(train, 'draft', fold, net.batch(unseen, 'draft', edges))
        save('fold-'+str(fold), net.outputs(logits,unseen))
        for t, pred in zip(unseen, logits, strict=True):
            choices[t['i'], t['seat']] = route(pred)
        print('fold', fold, len(unseen), flush=True)
    assert len(choices) == len(rows)
    save('choices', sorted([i, s, a] for (i,s),a in choices.items()))
    fit(rows, 'start', 'full')
    summary = dict(plan=ticket, hashes=hashes, n=len(choices),
                   deferred=[list(choices.values()).count(a) for a in (0,3,4)])
    write(root, 'summary', summary, verify)
    print(summary['deferred'], flush=True)

if __name__ == '__main__':
    if sys.argv[1:] not in (['--run'], ['--verify']):
        raise ValueError('Choose --run or --verify')
    run(sys.argv[1]=='--verify')
