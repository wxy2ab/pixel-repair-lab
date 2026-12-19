"""Read sealed SEARCH rollouts only. Compare complete game traces and sampled
RL decisions separately, never attribute the engine's remnant actions to PPO.

Run python -B scripts/mistvale_rl_stall_report.py [--save]. No game runtime.
"""
from base64 import b64decode, b64encode
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import argparse
import gzip
import json
import struct


ROOT = Path(__file__).resolve().parents[1] / 'training/mistvale/evolution'
RL = ROOT / 'rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc'
LOOP = RL / 'loop-a401f5979415a44487af9cb3'
CONTROL = ROOT / 'inlet/lance-control/42e5261893ea81b5d99c5f571e2218cdfb11cf3679c895cc48438a98841dee1b'


def read(path):
    return json.loads(path.read_bytes())


def encode(x):
    return json.dumps(x, separators=(',', ':'), ensure_ascii=False)


def digest(x):
    return sha256(encode(x).encode()).hexdigest()


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def actual(data, leaders):
    """All actual turns, including last, partial and remnant turns."""
    result = data['result']
    trace = data['trace']
    fingerprint = sha256(''.join(encode(t) + '\n' for t in trace).encode()).hexdigest()
    check(fingerprint == data['hash'], 'Trace digest mismatch')
    turns = defaultdict(Counter)
    stats = Counter(games=1, decisive=int(result['winner'] is not None),
                    remnantTurns=sum(result['remnantTurns']), losses=sum(result['losses']))
    movements = defaultdict(list)
    trades = {}
    gear = {}
    for k, r, a in trace:
        kind = a['kind']
        stats[kind] += 1
        turns[k, r][kind] += 1
        unit = k, a.get('id')
        if kind == 'move':
            path = movements[unit]
            dest = a['x'], a['y'], a.get('z', 0)
            if len(path) >= 2:
                stats['triples'] += 1
                stats['aba'] += int(path[-2] == dest and path[-1] != dest)
            path.append(dest)
        if kind == 'attack' and a['target'] in leaders:
            stats['leaderAttacks'] += 1
        if kind == 'economy':
            op = a['op']
            stats['eco.' + op] += 1
            if op in ('buy', 'sell'):
                key = k, a['type']
                if key in trades and trades[key][0] != op and r - trades[key][1] <= 1:
                    stats['reverseTrade'] += 1
                trades[key] = op, r
        if kind in ('equip', 'unequip'):
            if unit in gear and gear[unit][0] != kind and r - gear[unit][1] <= 1:
                stats['reverseGear'] += 1
            gear[unit] = kind, r
    stats.update(turns=len(turns), commands=len(trace)-stats['end'],
                 noAttackGame=int(not stats['attack']), noLeaderGame=int(not stats['leaderAttacks']))
    for t in turns.values():
        stats['attackTurns'] += int(t['attack'] > 0)
        stats['noMove'] += int(not t['move'])
        stats['endOnly'] += int(t.total() == t['end'])
        stats['noMoveOrAttack'] += int(not (t['move'] or t['attack']))
    return stats


def decisions(folder, item, leaders):
    """For a non-teacher menu, sample() guarantees at least one entry per
    action kind. The same guarantee does not apply to individual targets."""
    payload = (folder / 'observations.gz').read_bytes()
    check(sha256(b'"' + b64encode(payload) + b'"').hexdigest() == item['digest'], 'Observation digest')
    del payload
    stats = Counter(forced=len(item['stats']['forced']))
    turns = defaultdict(set)
    movers = defaultdict(set)
    seen = set()
    previous = -1
    with gzip.open(folder / 'observations.gz') as source:
        for line in source:
            row = json.loads(line)
            i, k, r, options = (row[t] for t in ('i', 'k', 'r', 'options'))
            pos = row['chosen']
            chosen = options[pos]
            check(i > previous and item['data']['trace'][i] == [k, r, chosen], 'Decision mismatch')
            check((row['h0'] is not None) == (k in seen), 'Unexpected hidden reset')
            seen.add(k)
            previous = i
            stats['frames'] += 1
            check(len(options) == min(row['raw'], 48) and len(row['f']) == 912 * len(options), 'Menu schema')
            stats['truncated'] += int(row['raw'] > 48)
            offered = {a['kind'] for a in options}
            flags = turns[k, r]
            kind = chosen['kind']
            flags.add(kind)
            stats[kind] += 1
            if 'attack' in offered:
                flags.add('canAttack')
                stats['attackFrames'] += 1
                if any(a['kind'] == 'attack' and a['target'] in leaders for a in options):
                    flags.add('canTargetLeader')
                    stats['leaderFrames'] += 1
            if kind == 'end':
                # State begins with intercept followed by observe.global.
                ready = round(40 * struct.unpack_from('<f', b64decode(row['s'][:128]), 22 * 4)[0])
                stats['readyAtEnd'] += ready
                stats['endWithMove'] += int('move' in offered)
                stats['endWithAttack'] += int('attack' in offered)
                stats['endWithManyReady'] += int(ready >= 5)
                if 'attack' in offered and 'attack' not in flags:
                    stats['endWithUnusedAttack'] += 1
            if kind in ('move', 'attack', 'bond', 'levelHero'):
                # 171 float32s = 684 bytes = exactly 912 base64 characters.
                # Offsets in menu.encode: actor descriptor 103, target 121.
                f = struct.unpack('<171f', b64decode(row['f'][912*pos:912*(pos+1)]))
                check(bool(f[106]) == (chosen['id'] in leaders), 'Actor id and descriptor disagree')
                if kind == 'attack':
                    check(bool(f[124]) == (chosen['target'] in leaders), 'Target descriptor mismatch')
                    stats['leaderAttacks'] += int(f[124])
                    if f[124]:
                        flags.add('hitLeader')
                    stats['lowHpAttacks'] += int(f[125] <= .25)
                if kind == 'move':
                    movers[k, r].add(chosen['id'])
                    # Compare nearest-foe distance for the same unit's
                    # shortlisted moves. A larger gap can also reflect cover.
                    if f[100] < 1:
                        best = min(struct.unpack_from('<f', b64decode(row['f'][912*n:912*(n+1)]), 100*4)[0]
                                   for n, a in enumerate(options)
                                   if a['kind'] == 'move' and a['id'] == chosen['id'])
                        stats['movesWithFoe'] += 1
                        stats['nearestMove'] += int(best == f[100])
                        stats['gapInTiles'] += round((f[100] - best) * 40)
    check(stats['frames'] == item['stats']['n'], 'Missing decisions')
    stats['turns'] = len(turns)
    for flags in turns.values():
        stats['attackTurns'] += int('attack' in flags)
        stats['attackOffered'] += int('canAttack' in flags)
        stats['leaderOffered'] += int('canTargetLeader' in flags)
        stats['leaderHit'] += int('hitLeader' in flags)
        stats['endOnly'] += int(flags - {'canAttack', 'canTargetLeader'} == {'end'})
    stats['distinctMovers'] = sum(map(len, movers.values()))
    stats['noAttackOfferedGame'] = int(not stats['attackOffered'])
    return stats


def episode(game):
    path = (RL / game['path']).resolve()
    check(path.is_relative_to(RL), 'Out of bounds')
    item = read(path / 'episode.json')
    meta, data, stats = item['meta'], item['data'], item['stats']
    j = game['j']
    check((meta['j'], meta['mode'], meta['seat'], meta['start'], meta['revision'], meta['cap'],
           stats['prefix'], stats['players'], data['hash'], stats['hash'], meta['seed']) ==
          (j, 'ppo', None, 1, RL.name, 48, 0, 2+j%3, game['hash'], game['hash'], game['seed']), 'Archive mismatch')
    # createFFA spawns the leader followed by five troops per player.
    leaders = {1+6*k for k in range(2+j%3)}
    return dict(j=j, terrain=meta['terrain'], combat=data['combat'], weights=meta['weights'],
                trace=data['hash'], actual=actual(data, leaders), policy=decisions(path, item, leaders))


def control(j):
    seal = read(CONTROL / f'closed-{j}.json')
    d = CONTROL / f'map-{j}'
    ticket = read(d / 'ticket.json')
    terrain = ticket['m']['terrain']
    with gzip.open(d / f'games/{468000+j}-all-control.json.gz') as f:
        record = json.load(f)
    data = record['one']['data']
    check((seal['j'], seal['ticket'], seal['control'], record['request'], record['link'], data['terrain'],
           data['repairs'], data['hash']) ==
          (j, digest(ticket), record['link'], digest([seal['ticket'], 468000+j, terrain, None, 'control']),
           digest([record[t] for t in ('request', 'one', 'receipt')]), terrain, [], record['receipt']['hash']),
          'Control mismatch')
    return dict(j=j, terrain=terrain, combat=data['combat'], trace=data['hash'],
                actual=actual(data, {1+6*k for k in range(2+j%3)}))


def summarize(rows):
    total = {}
    for key in ('actual', 'policy'):
        counts = Counter()
        for row in rows:
            if key in row:
                counts.update(row[key])
        if counts:
            total[key] = counts
            total[key + 'PerTurn'] = {k: round(v/counts['turns'], 5) for k, v in counts.items()
                                     if k in ('commands', 'move', 'attack', 'economy', 'leaderAttacks',
                                              'endOnly', 'attackTurns', 'attackOffered', 'noMove')}
    return total


def report():
    plan = read(LOOP / 'plan.json')
    check(plan['split'] == read(CONTROL / 'plan.json')['split'] == 'search'
          and plan['worker'] == RL.name and plan['variant'] == LOOP.name, 'Not the pinned SEARCH run')
    data = {a: {} for a in ('pure', 'warm', 'shoal')}
    for i in range(12):
        summary = read(LOOP / str(i) / 'summary.json')
        for a in ('pure', 'warm'):
            for g in summary[a]['games']:
                if g['start'] == 1:
                    j = g['j']
                    check(j not in data[a] and j not in plan['reserved'], 'Duplicate or reserved')
                    data[a][j] = episode(g)
    check(len(data['pure']) == 39 and len(data['warm']) == 14, 'Unexpected schedule')
    for j, row in data['pure'].items():
        # Freeze the control horizon at the first audit (map 187).
        if j <= 187:
            data['shoal'][j] = control(j)
        for a in ('warm', 'shoal'):
            other = data[a].get(j)
            if other:
                check((row['terrain'], row['combat']) == (other['terrain'], other['combat']), 'Different board')
    matched = sorted(set.intersection(*(set(games) for games in data.values())))
    return dict(split='search', loop=LOOP.name, control=CONTROL.name, source=sha256(Path(__file__).read_bytes()).hexdigest(),
                matched=matched, all={a:summarize(games.values()) for a,games in data.items()},
                common={a:summarize([games[j] for j in matched]) for a,games in data.items()}, games=data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--save', action='store_true')
    args = parser.parse_args()
    result = report()
    if args.save:
        path = RL / ('stall-' + digest(result)[:20] + '.json')
        if path.exists():
            check(digest(read(path)) == digest(result), 'Conflicting report')
        else:
            with path.open('x', encoding='utf-8') as f:
                f.write(encode(result))
        print(path)
    print(encode({k:v for k,v in result.items() if k != 'games'}))
