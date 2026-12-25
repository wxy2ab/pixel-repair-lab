"""Round 9 of the league: a network that says which openings are worth a playout, and a longer menu for it.

  python scripts/mistvale_rl_league_guide.py preflight
  python scripts/mistvale_rl_league_guide.py all

`all` runs these steps in order. Each can also be run alone, and those that play go on where they were stopped:

  races     how often every race wins, with the old and with the new numbers of the Duskborn
  collect   one seat on each of thousands of training maps plays 16 openings ahead
  train     the network that learns from these playouts what an opening is worth in which match
  think     every seat of 288 new maps chooses its opening in four ways
  games     the real games of these choices
  report    the three readings, in report.md
  bundle    one zip for the reviewer

The players of a seat. All of them meet v13.12 on the other seats, on the same maps under the same dice:

  base      v13.12
  net       takes what the network likes best, without a single playout
  quick     the network, then a few playouts
  lean      the strongest level of the web game: no network, the shorter menu, about 55 playouts
  deep      the network, then as many playouts as `lean` has

`net`, `quick` and `deep` choose from the longer menu. All matches of this round are even: the common troops and the
lord of the Duskborn are as strong as those of the Dawnfolk, as in the web game since the end of 2026.

The readings and their lines were fixed before the first game, see
training/mistvale/evolution/INLET-RL-LEAGUE-ROUND9.md.
"""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import platform
import sys
import time
import zipfile

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mistvale_rl_league as league
import mistvale_rl_league_cast as cast
import mistvale_rl_league_player as player
import mistvale_rl_league_replan as replan
import mistvale_rl_league_worth as worth
from mistvale_rl_league_player import AT, CHANCE, DICE, HASH, HOW, MS, OPTION
from mistvale_rl_league_playouts import alone, folder, interval, percent, say, show

WORKER = [*league.WORKER[:-1], 'scripts/mistvale-rl-league-guide-worker.mjs']
# Some playouts and games of even matches as the reviewer has seen them.
EVEN = league.ROOT / 'tests' / 'fixtures' / 'mistvale-even-matches.json'
# The plan of the round. A run keeps the one it started with.
#   source    the run of round 8 whose games the preflight repeats
#   maps      eight pages of new maps, every seat of which is studied, and the sum of their records, see cast.stamp()
#   lessons   the training maps, one seat of each, and the sum of their records
#   races     so many of the training maps are played by v13.12 alone
#   openings  how many openings a seat plays ahead in `collect`, and one seat in `twice` does so under two sets of dice
#   ways      how a seat chooses. Steps of [best openings that stay in the race, dice streams so far], 0 means all
#   score     dice of the real games
PLAN = dict(seed=20261226, source='r8', maps='33840-34127',
            stamp='7c69f3e9cb07ff9b33513903dc8795f99756de239d7669d8010d37b0d1a3999f', lessons='10800-15839',
            known='bb462b1f55156926b10866e89d633d8cc95f66a735acfd74da0f56772f775ef3', races=2880,
            look=16, openings=16, twice=16, streams=8,
            ways=dict(net=dict(steps=[]), quick=dict(steps=[[8, 1], [4, 2], [2, 4]]),
                      lean=dict(steps=[[0, 2], [6, 4], [3, 8]], bonus=.05),
                      deep=dict(steps=[[0, 1], [10, 2], [5, 4], [3, 8]])), score=6)
# The networks that `train` tries on matches they have not seen, before it makes the final one from the best of them.
TRIES = [dict(hidden=[n, n], decay=d) for n in (48, 96) for d in (.3, 1., 2.)]
MEMBERS = 4
PLAYERS = ('base', 'net', 'quick', 'lean', 'deep')
MARGIN = .03                # so much of the win rate of `lean` may `quick` give away
NOISE = .175                # of one playout, from rounds 6 and 7, should no seat have two sets of dice
CLOSE = 2e-6                # largest difference between the network in Python and in JavaScript
RACES = ('Dawnfolk', 'Duskborn', 'Moss Elves', 'Forge Dwarves', 'Tidekin', 'Skywings')
OUT, WINNER, ROUND, TRACE, SPENT = range(5)     # the columns of a real game


def settle(run, args):
    """The plan of the run: stored by the first command, then kept."""
    path, source = run / 'plan.json', getattr(args, 'source', None)
    plan = league.read_json(path) if path.exists() else {**PLAN, **(dict(source=source) if source else {})}
    if source and plan['source'] != source:
        raise ValueError(f'Run {run.name} was started with another source. Use a new --run.')
    if not path.exists():
        league.write_json(path, plan)
    return plan


def open_pool(run, args, workers=None):
    command = json.loads(os.environ.get('MISTVALE_GUIDE_WORKER', 'null')) or WORKER
    stored = run / 'preflight.json'
    advised = league.read_json(stored).get('workers') if stored.exists() else None
    pool = league.Pool(workers or args.workers or advised or max(1, min(4, (os.cpu_count() or 2) - 1)), run / 'logs',
                       args.game_timeout, command, recycle_mb=1500)
    if pool.info.get('guide') != 1:
        pool.close()
        raise RuntimeError(f'Not a worker of round 9: {pool.info}')
    return pool


# --- The maps -----------------------------------------------------------------------------------------------------

def lessons(run, plan):
    """The training maps by number. The run computes them once, a few pages at a time, and keeps the records."""
    path, numbers = run / 'lessons.json', league.ranges(plan['lessons'])
    if max(numbers) >= league.CONFIRM_FROM:
        raise ValueError(f'Maps from {league.CONFIRM_FROM} on are not for training')
    if not path.exists():
        pages, maps = sorted({j // 36 for j in numbers}), {}
        chunks = [pages[i:i + 12] for i in range(0, len(pages), 12)]
        with ThreadPoolExecutor(max(1, min(4, (os.cpu_count() or 2) // 2))) as pool:
            for some in pool.map(cast.compute, chunks):
                maps.update(some)
                say(run, f'lessons: {len(maps)} training maps computed')
        league.write_json(path, {j: maps[j] for j in numbers})
    maps = {int(j): m for j, m in league.read_json(path).items()}
    if sorted(maps) != numbers or cast.stamp(maps) != plan['known']:
        raise RuntimeError(f'{path} holds other maps than the reviewer has computed. Their sum is {cast.stamp(maps)}.')
    return maps


def even(m):
    """The record of a map with the word to the engine that this is an even match."""
    return {**m, 'config': {**m['config'], 'even': True}}


# --- The steps that play ------------------------------------------------------------------------------------------

def matches(plan, maps):
    """The requests of `races`. Without the Duskborn both kinds of match are the same, so such a map is played once."""
    return [dict(name=f'{j}-{kind}', j=j, seat=0, target=kind) for j in cast.order(plan, maps)[:plan['races']]
            for kind in (('even', 'old') if 1 in maps[j]['config']['races'] else ('even',))]


def races(args):
    """v13.12 against itself: how often does every race win, before and after the change?"""
    run = folder(args)
    plan = settle(run, args)
    maps = lessons(run, plan)
    def request(s):
        m = maps[s['j']]
        return dict(op='games', j=s['j'], target=s['target'], salt=0, map=even(m) if s['target'] == 'even' else m,
                    tables=[[-1, *['base'] * m['players']]])
    return player.work(run, args, 'races', matches(plan, maps), request, pool=open_pool)


def lesson(plan, maps, j):
    """The seat of a training map that is studied."""
    return dict(name=str(j), j=j, seat=player.words(plan, str(j), 'seat', 1)[0] % maps[j]['players'])


def probing(plan, s, value, m, **more):
    """What a worker has to know. All openings of the seat have the same dice, so that these make no difference."""
    use = lambda what, n: player.words(plan, s['name'], what, n)
    return dict(op='probe', j=s['j'], seat=s['seat'], map=even(m), value=value, look=plan['look'],
                words=use('menu', plan['openings']),
                streams=use('stream', 1 if use('twice', 1)[0] % plan['twice'] else 2), **more)


def collect(args):
    """The playouts that the network learns from."""
    run = folder(args)
    plan = settle(run, args)
    maps, value = lessons(run, plan), replan.network(run)
    states = [lesson(plan, maps, j) for j in cast.order(plan, maps)]
    return player.work(run, args, 'collect', states, lambda s: probing(plan, s, value, maps[s['j']]), pool=open_pool)


# --- The network --------------------------------------------------------------------------------------------------

def study(rows, maps, tries, say=print):
    """The network from the rows of `collect`, and what is known about it.

    Every number about the network comes from matches of other maps than those it had learned from at that moment.
    """
    configs = {r['j']: even(maps[r['j']])['config'] for r in rows}
    data = worth.table(rows, configs)
    found = []
    for options in tries:
        began, told = time.time(), worth.crossed(data, **options)
        found.append((worth.spread(data, told, NOISE), options, told))
        say(f"train: {options} explains {100 * found[-1][0]['told']:.0f}% of the differences between the openings, "
            f'{time.time() - began:.0f} s')
    best, options, told = max(found, key=lambda f: f[0]['told'])
    # The same with every second seat in a random order: is it worth while to collect more?
    some = np.random.default_rng(7).permutation(len(rows))[::2]
    half = worth.table([rows[i] for i in sorted(some)], configs)
    fewer = worth.spread(half, worth.crossed(half, **options), NOISE)
    network = worth.fit(data, seed=9, **{**options, 'members': MEMBERS})
    return network, dict(seats=len(rows), playouts=len(data['y']), tries=[dict(o, **s) for s, o, _ in found],
                         chosen=options, half=dict(seats=len(some), told=fewer['told']),
                         ratio=round(best['ratio'], 4), **{k: best[k] for k in ('noise', 'openings', 'left', 'told')},
                         gain=advice(rows, data, told))


def advice(rows, data, told):
    """What a seat wins when it follows the network blindly, in playouts that the network has not seen."""
    out = []
    first = np.searchsorted(data['unit'], np.arange(len(data['x']) + 1))
    for u, s in enumerate(data['seats'].tolist()):
        some = slice(first[u], first[u + 1])
        base = np.flatnonzero(data['code'][some, :-1].sum(1) == 0)
        if len(base):
            y = data['y'][some]
            out.append((rows[s]['j'], float(y[told[some].argmax()] - y[base[0]])))
    return interval(out)


def train(args):
    """The network. Once a seat has been thought through with it, it stays as it is."""
    run = folder(args)
    plan, path = settle(run, args), run / 'worth.json'
    maps, rows = lessons(run, plan), list(player.rows_of(run, 'collect').values())
    if len(rows) < .9 * len(maps):
        say(run, f'train: {len(rows)} of {len(maps)} seats have been collected, the network has to wait')
        return 1
    if path.exists() and (league.read_json(path)['seats'] == len(rows) or player.rows_of(run, 'think')):
        say(run, 'train: the network is there')
        return 0
    network, known = study(sorted(rows, key=lambda r: r['j']), maps, TRIES, lambda text: say(run, text))
    target = run / 'networks' / 'worth.json'
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(network, separators=(',', ':')), encoding='utf8')
    league.write_json(path, dict(known, file=target.relative_to(run).as_posix(),
                                 sha256=hashlib.sha256(target.read_bytes()).hexdigest()))
    say(run, f"train: done with {known['seats']} seats, {target}")
    return 0


def learned(run):
    """The network of the run for the workers, for this driver, and the weight of a playout next to it."""
    path = run / 'worth.json'
    if not path.exists():
        raise ValueError('Run `train` first')
    known = league.read_json(path)
    file = run / known['file']
    if hashlib.sha256(file.read_bytes()).hexdigest() != known['sha256']:
        raise ValueError(f'{file} is not the network that this run has trained')
    return dict(path=str(file), sha256=known['sha256']), league.read_json(file), known['ratio']


# --- The choice and its games -------------------------------------------------------------------------------------

def seats(maps, numbers):
    """The requests of `think`: every seat of these maps."""
    return [dict(name=f'{j}-{k}', j=j, seat=k) for j in numbers for k in range(maps[j]['players'])]


def thinking(plan, s, value, judge, ratio, m):
    return dict(op='guide', j=s['j'], seat=s['seat'], map=even(m), value=value, worth=judge, ratio=ratio,
                look=plan['look'], ways=plan['ways'], streams=player.words(plan, s['name'], 'stream', plan['streams']))


def think(args):
    """Every seat of the new maps chooses its opening in all ways."""
    run = folder(args)
    plan = settle(run, args)
    maps, value, ledger = cast.new_maps(run, plan), replan.network(run), league.HOME / 'confirm.jsonl'
    judge, network, ratio = learned(run)
    # The bank does not know that these maps are taken. The ledger has to say so from the first playout on.
    if not any((row.get('run'), row.get('maps')) == (run.name, plan['maps']) for row in league.read_rows(ledger)):
        league.append_json(ledger, dict(time=datetime.now().isoformat(), run=run.name, maps=plan['maps'],
                                        policy='round 9 has begun', sha256=judge['sha256'], dice=plan['score'],
                                        v1312=dict(n=0, wins=0, base=0, gains=0, drops=0, diff=None, diffCi=None)))
    code = player.work(run, args, 'think', seats(maps, cast.order(plan, maps)),
                       lambda s: thinking(plan, s, value, judge, ratio, maps[s['j']]), pool=open_pool)
    wrong = [r['name'] for r in player.rows_of(run, 'think').values() if not sound(plan, network, ratio, maps, r)]
    if wrong:
        say(run, f'think: {len(wrong)} rows hold other picks than their playouts say, the first is {wrong[0]}')
    return 1 if wrong else code


def choices(plan, ratio, row):
    """How the seat chose in every way, from its stored playouts: way -> (pick, the playouts that this way needs)."""
    out, short = {}, row['short']
    for way, rule in plan['ways'].items():
        if 'bonus' in rule:
            mine = [p for p in row['plays'] if p[OPTION] < short]
            out[way] = replan.narrow(row['options'][:short], row['usual'], rule['steps'], rule['bonus'], mine)
        else:
            out[way] = worth.guided(row['options'], row['prior'], rule['steps'], ratio, row['plays'])[:2]
    return out


def sound(plan, network, ratio, maps, row):
    """Do the playouts of a seat lead to its picks, and was it told what the network says?"""
    told = worth.worth(network, even(maps[row['j']])['config'], row['seat'], row['options'], row['usual'])
    if len(row['prior']) != len(told) or np.abs(told - row['prior']).max() > CLOSE:
        return False
    try:
        found = choices(plan, ratio, row)
    except KeyError:
        return False        # a playout is missing that a rule asks for
    return {way: pick for way, (pick, _) in found.items()} == row['picks'] and \
        {way: len(used) for way, (_, used) in found.items()} == row['used'] and \
        len({(p[OPTION], p[DICE]) for _, used in found.values() for p in used}) == len(row['plays'])


def tables(thought, j, players):
    """The games of a map under one set of dice: the opening of every seat -> seat -> the players that ask for it."""
    asked = {}
    for k in range(players):
        for who in PLAYERS:
            pick = 'base' if who == 'base' else thought[f'{j}-{k}']['picks'][who]
            opening = tuple(pick if i == k else 'base' for i in range(players))
            asked.setdefault(opening, {}).setdefault(k, []).append(who)
    return asked


def complete(maps, thought, numbers):
    """The maps of which every seat has chosen."""
    return [j for j in numbers if all(s['name'] in thought for s in seats(maps, [j]))]


def deals(plan, numbers):
    """The requests of `games`: these maps under every set of dice."""
    return [dict(name=f'{j}-dice-{d}', j=j, seat=0, target=d) for j in numbers for d in range(plan['score'])]


def playing(plan, s, thought, m):
    return dict(op='games', j=s['j'], target=s['target'], map=even(m),
                tables=cast.seating(tables(thought, s['j'], m['players'])),
                salt=player.words(plan, str(s['j']), 'score', plan['score'])[s['target']])


def games(args):
    """The real games of every map whose seats have chosen."""
    run = folder(args)
    plan = settle(run, args)
    maps, thought, ledger = cast.new_maps(run, plan), player.rows_of(run, 'think'), league.HOME / 'confirm.jsonl'
    numbers = cast.order(plan, maps)
    ready = complete(maps, thought, numbers)
    if len(ready) < len(numbers):
        say(run, f'games: on {len(ready)} of {len(numbers)} maps all seats have chosen, the others have to wait')
    code = player.work(run, args, 'games', deals(plan, ready), lambda s: playing(plan, s, thought, maps[s['j']]),
                       pool=open_pool) if ready else 1
    played = player.rows_of(run, 'games')
    wrong = [r['name'] for r in played.values() if not seated(maps, thought, r)]
    if wrong:
        say(run, f'games: {len(wrong)} rows hold other games than the picks ask for, the first is {wrong[0]}')
        return 1
    # Every look at the confirmation maps is kept. A step that was stopped adds a row again once it has more games.
    won = [(r['j'], a, b) for r in results(plan, maps, thought, played)
           for a, b in zip(r['won']['deep'], r['won']['base'])]
    if len(won) > max((row['v1312']['n'] for row in league.read_rows(ledger)
                       if (row.get('run'), row.get('maps')) == (run.name, plan['maps'])), default=0):
        stat = league.paired(won)
        league.append_json(ledger, dict(
            time=datetime.now().isoformat(), run=run.name, policy='playouts over the openings that a network prefers',
            sha256=learned(run)[0]['sha256'], maps=plan['maps'], dice=plan['score'],
            v1312=dict(n=len(won), wins=sum(a for _, a, _ in won), base=sum(b for *_, b in won),
                       gains=sum(a > b for _, a, b in won), drops=sum(a < b for _, a, b in won),
                       diff=stat['diff'], diffCi=stat['ci'])))
    return code


# --- What the rows say --------------------------------------------------------------------------------------------

def seated(maps, thought, row):
    """Were the games of a row played that the picks of its map ask for?"""
    return bool(complete(maps, thought, [row['j']])) and len(row['rows']) == len(row['tables']) and \
        row['tables'] == cast.seating(tables(thought, row['j'], maps[row['j']]['players']))


def results(plan, maps, thought, played):
    """One row per seat of the maps that have all their games: player -> [won, one per set of dice].

    A map whose games do not belong to the picks of its seats is left out. `checks` counts them.
    """
    out = []
    for j in cast.order(plan, maps):
        deal = [played.get(f'{j}-dice-{d}') for d in range(plan['score'])]
        if None in deal or not all(seated(maps, thought, r) for r in deal):
            continue
        players = maps[j]['players']
        won = [{} for _ in range(players)]
        for (_, asked), *rows in zip(tables(thought, j, players).items(), *(r['rows'] for r in deal)):
            for k, whos in asked.items():
                for who in whos:
                    won[k][who] = [int(r[WINNER] == k) for r in rows]
        for k in range(players):
            r = thought[f'{j}-{k}']
            out.append(dict(name=r['name'], won=won[k], race=maps[j]['config']['races'][k],
                            **{key: r[key] for key in ('j', 'seat', 'players', 'group', 'mode', 'fog', 'usual', 'picks')}))
    return out


def rate(row, who):
    return float(np.mean(row['won'][who]))


def level(stat):
    """A win rate with its interval, for the report."""
    return percent(stat['diff'], False) + (f" [{percent(stat['ci'][0], False)}, {percent(stat['ci'][1], False)}]"
                                           if stat['ci'] else '')


def line(rows):
    gap = lambda a, b: interval([(r['j'], rate(r, a) - rate(r, b)) for r in rows])
    return dict(seats=len(rows), rates={who: float(np.mean([rate(r, who) for r in rows])) for who in PLAYERS},
                over={who: gap(who, 'base') for who in PLAYERS[1:]},
                beside={who: gap(who, 'lean') for who in ('net', 'quick', 'deep')})


def race_table(maps, played):
    """Win rates of the races in games of v13.12 alone, before and after the change."""
    kinds, out = {}, []
    for r in played.values():
        kinds.setdefault(r['j'], {})[r['target']] = r['rows'][0][WINNER]
    ready = {j: k for j, k in kinds.items() if 'even' in k and ('old' in k or 1 not in maps[j]['config']['races'])}
    for race in range(len(RACES)):
        rows = []
        for j, won in ready.items():
            order = maps[j]['config']['races']
            if race in order:
                k = order.index(race)
                rows.append((j, len(order), int(won.get('old', won['even']) == k), int(won['even'] == k)))
        if rows:
            share = lambda col, n: float(np.mean([r[col] for r in rows if n in (0, r[1])] or [np.nan]))
            out.append(dict(race=RACES[race], seats=len(rows), before=[share(2, n) for n in (0, 2, 3, 4)],
                            after=[share(3, n) for n in (0, 2, 3, 4)],
                            change=interval([(r[0], float(r[3] - r[2])) for r in rows])))
    return dict(maps=len(ready), games=len(played), rows=out)


def openings(rows):
    """What the openings are worth next to v13.12 in the playouts of `collect`, by the kind of match."""
    kinds = dict(all=lambda r: True, two=lambda r: r['players'] == 2, more=lambda r: r['players'] > 2,
                 limited=lambda r: '/limited/' in r['group'], open=lambda r: '/open/' in r['group'])
    gaps = {}
    for r in rows:
        mean = lambda i: np.mean([p[CHANCE] for p in r['plays'] if p[OPTION] == i])
        base = mean(r['options'].index('base'))
        for i, o in enumerate(r['options']):
            if o != 'base':
                gaps.setdefault(o, []).append((r, float(mean(i) - base)))
    return {o: {k: interval([(r['j'], x) for r, x in some if test(r)]) for k, test in kinds.items()}
            for o, some in gaps.items()}


def summarize(run):
    """All tables and readings of a run, from its files alone."""
    rows_of, stored = lambda kind: player.rows_of(run, kind), lambda name: (
        {int(j): m for j, m in league.read_json(run / name).items()} if (run / name).exists() else {})
    plan, maps, known = league.read_json(run / 'plan.json'), stored('maps.json'), stored('lessons.json')
    collected, thought, played, alone_ = (rows_of(k) for k in ('collect', 'think', 'games', 'races'))
    out = dict(run=run.name, time=datetime.now().isoformat(), errors=len(league.read_rows(run / 'errors.jsonl')))
    if alone_:
        out['races'] = race_table(known, alone_)
    if collected:
        out['collected'] = dict(seats=len(collected), playouts=sum(len(r['plays']) for r in collected.values()),
                                openings=openings(list(collected.values())))
    if (run / 'worth.json').exists():
        out['network'] = league.read_json(run / 'worth.json')
    rows = results(plan, maps, thought, played) if maps else []
    out['counts'] = dict(seats=len(thought), maps=len({r['j'] for r in rows}), wanted=len(league.ranges(plan['maps'])))
    if rows:
        out['parts'] = {name: line(part) for name, part in player.parts(rows) if part}
        out['folk'] = {name: line(part) for k, name in enumerate(RACES) if (part := [r for r in rows if r['race'] == k])}
        out['kinds'] = {who: dict(Counter(kind(r['picks'][who]) for r in rows).most_common()) for who in plan['ways']}
        out['same'] = {who: float(np.mean([r['picks'][who] == r['picks']['lean'] for r in rows]))
                       for who in ('net', 'quick', 'deep')}
    if thought:
        judge, network, ratio = learned(run)
        found = {r['name']: choices(plan, ratio, r) for r in thought.values()}
        out['cost'] = {who: dict(playouts=float(np.mean([len(f[who][1]) for f in found.values()])),
                                 seconds=float(np.mean([sum(p[MS] for p in f[who][1]) / 1000 for f in found.values()])))
                       for who in plan['ways']}
        # What the pick was worth in the head of the seat, next to its real games.
        claim = lambda f, r, who: [p[CHANCE] for p in f[who][1] if r['options'][p[OPTION]] == f[who][0]]
        out['claims'] = {who: dict(chance=float(np.mean([np.mean(claim(found[r['name']], thought[r['name']], who))
                                                         for r in own])),
                                   won=float(np.mean([rate(r, who) for r in own])), seats=len(own))
                         for who in plan['ways'] if (own := [r for r in rows if claim(found[r['name']],
                                                                                      thought[r['name']], who)])}
        # The network that judges the boards has never seen an even match. Does it still judge every race fairly?
        out['fair'] = {name: dict(chance=float(np.mean([np.mean([p[CHANCE] for p in thought[r['name']]['plays']
                                                                 if thought[r['name']]['options'][p[OPTION]] == 'base'])
                                                        for r in own])),
                                  won=interval([(r['j'], rate(r, 'base')) for r in own]), seats=len(own))
                       for k, name in enumerate(RACES) if (own := [r for r in rows if r['race'] == k])}
        out['checks'] = dict(seats=len(thought),
                             picks=sum(not sound(plan, network, ratio, maps, r) for r in thought.values()),
                             deals=len(played), tables=sum(not seated(maps, thought, r) for r in played.values()))
    if played:
        ms = [g[SPENT] for r in played.values() for g in r['rows']]
        out['games'] = dict(games=len(ms), seconds=float(np.mean(ms)) / 1000)
    out['readings'] = readings(out)
    return out


def kind(option):
    """What sort of opening it is, for the tables."""
    if option == 'base':
        return 'v13.12 as it is'
    if option.startswith('old/'):
        return f"{'an older AI' if option[4] == 'v' else 'a style of version 12'} until round 11"
    return replan.kind(option)


def readings(out):
    """The three readings of the run sheet. Their lines were fixed before the first game."""
    if 'parts' not in out:
        return {}
    wait, rows = out['counts']['maps'] < .9 * out['counts']['wanted'], out['parts']['all']
    above = lambda stat, line: stat['ci'] is not None and stat['ci'][0] > line
    return {k: 'WAIT' if wait else 'PASS' if ok else 'FAIL' for k, ok in (
        ('deep', above(rows['beside']['deep'], 0)), ('quick', above(rows['beside']['quick'], -MARGIN)),
        ('net', above(rows['over']['net'], 0)))}


MEANING = dict(
    deep=dict(PASS='the network and the longer menu make the strongest level of the web game stronger',
              FAIL='no gain over the strongest level of the web game is certain',
              WAIT='too few maps have all their games: run `all` again'),
    quick=dict(PASS=f'a few playouts are as good as today\'s fifty-five, or less than {100 * MARGIN:.0f} points worse: '
                    'the web game can stop waiting so long',
               FAIL=f'a few playouts may cost more than {100 * MARGIN:.0f} points: see the table',
               WAIT='run `all` again'),
    net=dict(PASS='the network alone beats v13.12: the level of the web game that never waits can have it',
             FAIL='the network alone is not certain to beat v13.12', WAIT='run `all` again'))


def write_report(run, out):
    rates = lambda row: ' | '.join(percent(row['rates'][who], False) for who in PLAYERS)
    lines = [f'# Round 9, run {run.name}', '', f"{out['time'][:19]}. All numbers are points of win rate per seat, with "
             '95% intervals over maps. Lines and readings: INLET-RL-LEAGUE-ROUND9.md.', '', '## Readings', '',
             '| what | reading | meaning |', '|---|---|---|']
    lines += [f'| {k} | **{r}** | {MEANING[k][r]} |' for k, r in out['readings'].items()]
    lines += ['', f"Seats that have chosen: {out['counts']['seats']}. Maps with all their games: "
              f"{out['counts']['maps']} of {out['counts']['wanted']}. {out['errors']} failed requests."]
    if 'parts' in out:
        head = '| v13.12 | net | quick | lean | deep | net over v13.12 | lean over v13.12 | quick over lean | ' \
               'deep over lean |'
        gaps = lambda row: ' | '.join(show(x) for x in (row['over']['net'], row['over']['lean'],
                                                        row['beside']['quick'], row['beside']['deep']))
        lines += ['', '## Real games on new maps', '', '`lean` is the strongest level of the web game today. `net`, '
                  '`quick` and `deep` ask the network first.', '', f'| seats {head}', '|---|' + '---|' * 9]
        lines += [f"| {name}, {row['seats']} | {rates(row)} | {gaps(row)} |"
                  for name, row in (*out['parts'].items(), *out['folk'].items())]
        lines += ['', '| way | playouts | seconds on one core | chance of its pick in its playouts | won in real games | '
                  'same pick as lean |', '|---|---|---|---|---|---|']
        for who, c in out['cost'].items():
            x = out['claims'].get(who)
            lines.append(f"| {who} | {c['playouts']:.0f} | {c['seconds']:.0f} | "
                         f"{percent(x['chance'], False) if x else ''} | {percent(x['won'], False) if x else ''} | "
                         f"{percent(out['same'].get(who, 1), False)}% |")
        lines += ['', '`Fair` is what the playouts of v13.12 promise, next to what it wins with this race.', '',
                  '| race | seats | promised | won |', '|---|---|---|---|']
        lines += [f"| {name} | {x['seats']} | {percent(x['chance'], False)} | {level(x['won'])} |"
                  for name, x in out['fair'].items()]
        kinds = sorted({k for x in out['kinds'].values() for k in x})
        lines += ['', '## What they take', '', '| opening | ' + ' | '.join(out['kinds']) + ' |',
                  '|---|' + '---|' * len(out['kinds'])]
        lines += [f'| {k} | ' + ' | '.join(str(x.get(k, 0)) for x in out['kinds'].values()) + ' |' for k in kinds]
    if 'network' in out:
        n = out['network']
        lines += ['', '## The network', '', f"Learned from {n['seats']} seats and {n['playouts']} playouts. All of this "
                  'is about matches that it had not seen.', '',
                  f"The openings of a seat differ by {percent(n['openings'], False)} points in truth. One playout is off "
                  f"by {percent(n['noise'], False)}. The network explains {percent(n['told'], False)}% of the "
                  f"differences, with half of the seats {percent(n['half']['told'], False)}%. Who follows it blindly "
                  f"gains {show(n['gain'])} over v13.12 in playouts.", '', '| tried | explains |', '|---|---|']
        lines += [f"| {', '.join(f'{k} {v}' for k, v in t.items() if k in ('hidden', 'decay', 'epochs'))} | "
                  f"{percent(t['told'], False)}% |" for t in n['tries']]
    if 'collected' in out:
        c = out['collected']
        lines += ['', '## The openings in the playouts', '', f"{c['seats']} seats, {c['playouts']} playouts. Points over "
                  'v13.12 on the same seats.', '',
                  '| opening | all | 2 players | 3 and 4 players | limited town | free town |', '|---|' + '---|' * 5]
        lines += [f'| {o} | ' + ' | '.join(show(x[k]) for k in ('all', 'two', 'more', 'limited', 'open')) + ' |'
                  for o, x in sorted(c['openings'].items(), key=lambda t: -(t[1]['all']['diff'] or 0))]
    if 'races' in out:
        r = out['races']
        lines += ['', '## The races', '', f"v13.12 on every seat, {r['maps']} maps. Before and after the common troops "
                  'and the lord of the Duskborn got the numbers of the Dawnfolk.', '',
                  '| race | seats | before: all | 2 players | 3 | 4 | after: all | 2 players | 3 | 4 | change |',
                  '|---|' + '---|' * 10]
        lines += [f"| {x['race']} | {x['seats']} | " + ' | '.join(percent(v, False) for v in (*x['before'], *x['after']))
                  + f" | {show(x['change'])} |" for x in r['rows']]
    if 'checks' in out:
        c = out['checks']
        lines += ['', '## Checks', '', f"{c['seats']} seats, {c['picks']} with other picks than their playouts say. "
                  f"{c['deals']} deals, {c['tables']} with other games than the picks ask for."]
    if 'games' in out:
        lines += ['', f"{out['games']['games']} real games, {out['games']['seconds']:.1f} seconds each."]
    text = '\n'.join(lines) + '\n'
    (run / 'report.md').write_text(text, encoding='utf8')
    return text


def report(args):
    """Tables and readings from whatever has been played."""
    run = folder(args)
    if not (run / 'plan.json').exists():
        raise ValueError(f'No run {args.run}')
    out = summarize(run)
    league.write_json(run / 'summary.json', out)
    print(write_report(run, out), flush=True)
    print(run / 'report.md')
    return 0


# --- Before and after ---------------------------------------------------------------------------------------------

def blank(options, seed=5):
    """A network that has learned nothing. It gives every opening of these another worth in every match."""
    rng = np.random.default_rng(seed)
    names = sorted({p for o in options for p in worth.parts(o)})
    sizes = [len(worth.SETUP) + len(names) + 1, 8, 1]
    return dict(format=worth.FORMAT, inputs=list(worth.SETUP), parts=names, mean=[.5] * len(worth.SETUP),
                sd=[.5] * len(worth.SETUP), members=[dict(
                    weights=[rng.normal(size=(a, b)).tolist() for a, b in zip(sizes[:-1], sizes[1:])],
                    bias=[rng.normal(size=b).tolist() for b in sizes[1:]]) for _ in range(2)])


def keep(run, network, name):
    """Write a network for the workers."""
    target = run / 'networks' / f'{name}.json'
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(network), encoding='utf8')
    return dict(path=str(target), sha256=hashlib.sha256(target.read_bytes()).hexdigest())


def alike(mine, theirs):
    """Are these the same playouts? Two machines may differ a little in what the network says."""
    mine, theirs = ({(p[OPTION], p[DICE]): (p[HASH], p[HOW], p[AT], round(p[CHANCE] / player.PORT)) for p in plays}
                    for plays in (mine, theirs))
    return mine.keys() == theirs.keys() and all(cast.near(x, theirs[k]) for k, x in mine.items())


def preflight(args):
    """Are the maps the right ones, does the new worker play as the one of round 8, and does a small round run?"""
    run = folder(args)
    plan, began = settle(run, args), time.time()
    source = league.HOME / plan['source']
    out = dict(time=datetime.now().isoformat(), python=sys.version.split()[0], numpy=np.__version__,
               platform=platform.platform(), cpus=os.cpu_count(), memoryGb=league.memory_gb(), checks=[])
    def check(name, ok, **more):
        out['checks'].append(dict(name=name, ok=bool(ok), **more))
        say(run, f"{'ok  ' if ok else 'FAIL'} {name} {json.dumps(more, default=league.plain)}")
    # 1. The records of round 8, its network, and the maps.
    stored = lambda name: league.read_json(source / name) if (source / name).exists() else {}
    theirs, old = {k: list(player.rows_of(source, k).values()) for k in ('think', 'games')}, stored('plan.json')
    lean = sorted((r for r in theirs['think'] if r['target'] == 'lean'), key=lambda r: r['total'])
    value, network = replan.network(run), source / 'networks' / 'all.json'
    # A checkout may change the line ends of the file, so its content is compared.
    check('the records and the network of round 8 are there', lean and theirs['games'] and network.exists() and
          league.read_json(network) == league.read_json(replan.NETWORK), seats=len(lean), run=str(source))
    spent = {int(j): m for j, m in stored('maps.json').items()}
    try:
        maps, known, error = cast.new_maps(run, plan), lessons(run, plan), None
    except Exception as problem:
        maps, known, error = {}, {}, f'{type(problem).__name__}: {problem}'[:600]
    check('the maps are those of the reviewer, and nobody has used the new ones', maps and known, new=len(maps),
          lessons=len(known), **(dict(error=error) if error else {}))
    out['workers'] = args.workers or stored('preflight.json').get('workers') or max(1, min(4, (os.cpu_count() or 2) - 1))
    pool = open_pool(run, args, out['workers'])
    ask = lambda label, tasks: [(r or {}, e) for r, e in pool.run([dict(request=t) for t in tasks], label)]
    errors = lambda results: [str(e)[:600] for _, e in results if e][:2]
    try:
        out['node'] = pool.info.get('node')
        # 2. The quickest seat of every kind of match from round 8, the longest first, so that no worker waits for the
        # others: its choice, and the real game that this led to. Nothing of this knows even matches.
        quick = {}
        for r in lean:
            if r['j'] in spent:
                quick.setdefault(r['group'], r)
        quick = sorted(quick.values(), key=lambda r: -r['total'])
        tasks, meant = [], []
        for r in quick:
            tasks.append(dict(op='think', j=r['j'], seat=r['seat'], target='lean', map=spent[r['j']], value=value,
                              look=old['look'], steps=old['steps'], bonus=old['bonus'], streams=r['streams']))
            deal = next((g for g in theirs['games'] if g['j'] == r['j'] and g['target'] == 0), None)
            table = [r['seat'], *(r['pick'] if k == r['seat'] else 'base' for k in range(r['players']))]
            at = deal['tables'].index(table) if deal and table in deal['tables'] else None
            meant.append(deal['rows'][at] if at is not None else None)
            if at is not None:
                tasks.append(dict(op='games', j=r['j'], target=0, salt=deal['salt'], tables=[table], map=spent[r['j']]))
        found = ask('round 8', tasks)
        replies, fine, ms = iter(found), [], []
        for r, game in zip(quick, meant):
            own = next(replies)[0]
            fine.append(own.get('pick') == r['pick'] and alike(own.get('plays', []), r['plays']))
            ms.append((sum(p[MS] for p in own.get('plays', [])), sum(p[MS] for p in r['plays'])))
            if game:
                mine = (next(replies)[0].get('rows') or [[None] * 5])[0]
                fine.append(mine[:SPENT] == game[:SPENT])
        check('the worker thinks and plays as in round 8', fine and all(fine), seats=len(quick), requests=len(fine),
              errors=errors(found))
        out['pace'] = float(sum(a for a, _ in ms) / max(1, sum(b for _, b in ms))) if ms else None
        # 3. Even matches, and the openings that no round had before: the same games as on the machine of the reviewer?
        marks = league.read_json(EVEN)
        found = ask('even', [dict(op='probe', value=value, **{k: m[k] for k in (
            'j', 'seat', 'map', 'look', 'words', 'streams')}) for m in marks['probes']] + [
            dict(op='games', **{k: m[k] for k in ('j', 'target', 'map', 'salt', 'tables')}) for m in marks['games']])
        seen = [r for r, _ in found]
        fine = [r.get('options') == m['options'] and alike(r.get('plays', []), m['plays'])
                for r, m in zip(seen, marks['probes'])]
        fine += [[x[:SPENT] for x in r.get('rows', [])] == [x[:SPENT] for x in m['rows']]
                 for r, m in zip(seen[len(fine):], marks['games'])]
        check('even matches and the older openings are played as on the machine of the reviewer', all(fine),
              requests=len(fine), wrong=[i for i, x in enumerate(fine) if not x], errors=errors(found))
        # 4. Everything in small on the quickest maps of round 8. Its dice are no records of anything.
        tiny = {**plan, 'look': 6, 'streams': 2, 'openings': 5, 'twice': 2, 'score': 1, 'races': 3, 'ways': dict(
            net=dict(steps=[]), quick=dict(steps=[[2, 1]]), lean=dict(steps=[[0, 1]], bonus=.05),
            deep=dict(steps=[[4, 1], [2, 2]]))}
        chosen = list({r['players']: r['j'] for r in reversed(lean) if r['j'] in spent}.values())
        some = {j: spent[j] for j in chosen}
        found = ask('small', [probing(tiny, lesson(tiny, some, j), value, some[j]) for j in chosen] +
                    [dict(op='games', j=j, target=kind, salt=0, tables=[[-1, *['base'] * some[j]['players']]],
                          map=even(some[j]) if kind == 'even' else some[j]) for j in chosen for kind in ('even', 'old')])
        lost, taught = errors(found), [r for r, _ in found[:len(chosen)] if r]
        table = race_table(some, {f"{r['j']}-{r['target']}": r for r, _ in found[len(chosen):] if r})
        judge = learnt = None
        if chosen and len(taught) == len(chosen):
            # Nothing can be learned from three seats, but every part of `train` has to run.
            learnt, facts = study(taught, some, [dict(hidden=[4], epochs=2)], lambda text: None)
            # A network that knows every opening, also those that these seats have not played.
            network = blank([o for r in taught for o in r['menu']])
            judge = keep(run, network, 'blank')
        check('a small network learns, and the races are counted', learnt and len(learnt['members']) == MEMBERS and
              table['maps'] == len(chosen) and table['rows'], seats=len(taught), errors=lost)
        thought, sat = {}, []
        if judge:
            states = seats(some, chosen)
            found = ask('small', [thinking(tiny, s, value, judge, .6, some[s['j']]) for s in states])
            thought = {s['name']: dict(r, name=s['name']) for s, (r, _) in zip(states, found) if r}
            lost = errors(found)
            ready = complete(some, thought, chosen)
            if len(ready) == len(chosen) and all(sound(tiny, network, .6, some, r) for r in thought.values()):
                states = deals(tiny, ready)
                found = ask('small', [playing(tiny, s, thought, some[s['j']]) for s in states])
                sat = [dict(r, name=s['name']) for s, (r, _) in zip(states, found) if r]
                lost += errors(found)
        won = results(tiny, some, thought, {r['name']: r for r in sat})
        check('a small round runs, and its picks lead to its games', chosen and len(sat) == len(chosen) and
              all(seated(some, thought, r) for r in sat) and len(won) == sum(m['players'] for m in some.values()) and
              line(won)['seats'], maps=len(sat), games=sum(len(r['rows']) for r in sat), errors=lost)
    finally:
        pool.close()
    out['ok'] = all(c['ok'] for c in out['checks'])
    out['seconds'] = time.time() - began
    league.write_json(run / 'preflight.json', out)
    say(run, f"preflight {'passed' if out['ok'] else 'FAILED'}: {run / 'preflight.json'}")
    if out['ok'] and out['pace']:
        say(run, f"use {out['workers']} workers. A playout takes {out['pace']:.2f} times as long as in round 8.")
    return 0 if out['ok'] else 1


def everything(args):
    """All steps in order, after a preflight that passed. A step that fails does not stop the later ones."""
    run, wrong = folder(args), []
    checked = run / 'preflight.json'
    if not checked.exists() or not league.read_json(checked).get('ok'):
        say(run, f"all: {'the preflight FAILED' if checked.exists() else 'no preflight yet'}. Nothing was started. "
                 f'Run `preflight --run {run.name}` first.')
        return 1
    late = lambda: args.deadline is not None and time.time() > args.deadline
    for step in (races, collect, train, think, games, report, bundle):
        # Every step needs the ones before it. When the time is up, only what has been done is told.
        if late() and step not in (report, bundle):
            say(run, f'{step.__name__}: not started, the time is up. Run `all` again to go on.')
            continue
        try:
            if step(args):
                wrong.append(step.__name__)
        except KeyboardInterrupt:
            raise
        except Exception as error:
            wrong.append(step.__name__)
            say(run, f'{step.__name__} FAILED: {type(error).__name__}: {error}')
    say(run, 'all steps done' if not wrong else f"finished with problems in: {', '.join(wrong)}")
    return 1 if wrong else 0


def bundle(args):
    """One zip with everything a reviewer needs."""
    run = folder(args)
    target = run / f"round9-{run.name}-{datetime.now().strftime('%Y%m%d-%H%M%S')}.zip"
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('environment.json', league.dumps(league.environment([run.name])))
        z.writestr('code.diff', league.shell('git', 'diff', 'HEAD', '--', 'scripts', 'tests', 'games/mistvale'))
        for file in ('plan.json', 'maps.json', 'lessons.json', 'preflight.json', 'value.json', 'worth.json',
                     'networks/all.json', 'networks/worth.json', 'races.jsonl', 'collect.jsonl', 'think.jsonl',
                     'games.jsonl', 'summary.json', 'report.md', 'errors.jsonl', 'log.txt'):
            if (run / file).exists():
                z.write(run / file, file)
        if (league.HOME / 'confirm.jsonl').exists():
            z.write(league.HOME / 'confirm.jsonl', 'confirm-ledger.jsonl')
        for log in sorted((run / 'logs').rglob('worker-*.log')):
            if log.stat().st_size:
                z.writestr(log.relative_to(run).as_posix(), league.tail(log, 120))
    say(run, f'bundle: {target} ({target.stat().st_size / 1e6:.1f} MB)')
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter,
                                     allow_abbrev=False)
    sub = parser.add_subparsers(dest='command', required=True)
    steps = dict(preflight=preflight, races=races, collect=collect, train=train, think=think, games=games,
                 report=report, bundle=bundle, all=everything)
    for name, call in steps.items():
        p = sub.add_parser(name, help=(call.__doc__ or name).splitlines()[0], allow_abbrev=False)
        p.add_argument('--run', default='r9', help=f'folder of the results under {league.HOME}')
        p.add_argument('--workers', type=int, default=0, help='Node processes, default the advice of the preflight')
        p.add_argument('--game_timeout', type=float, default=10800, help='seconds before a request is abandoned')
        p.set_defaults(deadline=None, hours=0.)
        if name not in ('report', 'bundle', 'train'):
            p.add_argument('--source', default=None, help=f"run of round 8, default {PLAN['source']}")
        if name in ('races', 'collect', 'think', 'games', 'all'):
            p.add_argument('--hours', type=float, default=0., help='start nothing new after this many hours')
        p.set_defaults(call=call)
    args = parser.parse_args(argv)
    if args.hours:
        args.deadline = time.time() + args.hours * 3600
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(errors='replace')    # a letter that the console does not know must not end a long run
    if args.command in ('report', 'bundle'):
        return args.call(args)          # these only read the results, also while another command adds to them
    with alone(folder(args)):
        return args.call(args)


if __name__ == '__main__':
    sys.exit(main())
