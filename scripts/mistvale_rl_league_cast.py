"""Round 8 of the league: does the thinking player stay as strong against rivals that are not v13.12?

  python scripts/mistvale_rl_league_cast.py preflight
  python scripts/mistvale_rl_league_cast.py all

`all` runs these steps in order. Each can also be run alone, and `think` and `games` go on where they were stopped:

  think     every seat of 180 new maps chooses its opening, once in each of two ways
  games     the real games of these maps, against four kinds of rivals
  report    the two readings, in report.md
  bundle    one zip for the reviewer

The players of a seat:

  base      v13.12
  lean      the strongest level of the web game: it plays its openings ahead and expects v13.12 on the other seats
  mix       the same, but under every dice stream the rivals in its playouts have other openings, drawn from the menu

The rivals in the real games, of which the seat knows nothing:

  plain     v13.12, as in all rounds before
  thinkers  `lean`, each with the opening that it has chosen for its own seat
  strangers an opening from the menu for each of them, drawn at random
  outsiders a style that is on no menu: v13.12 with one plan for the whole game, or an older controller to the end

The readings and their lines were fixed before the first game, see
training/mistvale/evolution/INLET-RL-LEAGUE-ROUND8.md.
"""
import argparse
from collections import Counter
from datetime import datetime
import hashlib
from itertools import zip_longest
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import time
import zipfile

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mistvale_rl_league as league
import mistvale_rl_league_player as player
import mistvale_rl_league_playouts as playouts
import mistvale_rl_league_replan as replan
from mistvale_rl_league_player import AT, CHANCE, DICE, HASH, HOW, MS, OPTION
from mistvale_rl_league_playouts import alone, folder, interval, percent, say, show

WORKER = [*league.WORKER[:-1], 'scripts/mistvale-rl-league-cast-worker.mjs']
BOARDS = [league.WORKER[0], 'scripts/mistvale-rl-league-cast-maps.mjs']
# The plan of the round. A run keeps the one it started with.
#   source  the run of round 7 whose games the preflight repeats
#   maps    five pages of new maps, every seat of which is studied
#   stamp   the sum of their records as the reviewer has computed them, see stamp()
#   steps   how both ways split the dice streams, as in `lean` of round 7
#   score   dice of the real games
PLAN = dict(seed=20261225, source='r7', maps='33660-33839',
            stamp='7faaeca97a9cc751f85dc3b4aee9fe3e18a6cdbbede32eedcfaf84d4947d3e49',
            look=16, streams=8, steps=[[0, 2], [6, 4], [3, 8]], bonus=.05, score=3)
MAPS = 180
WAYS = ('lean', 'mix')
PLAYERS = ('base', *WAYS)
POOLS = ('plain', 'thinkers', 'strangers', 'outsiders')
OTHERS = POOLS[1:]          # the rivals that `lean` does not expect
# `keep/x`: v13.12 that takes the plan x whenever it chooses one. `ever/x`: the older controller x to the end.
OUTSIDERS = ('keep/levy', 'keep/guard', 'keep/battery', 'keep/finish', 'ever/v13', 'ever/v132', 'ever/v134')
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
    command = json.loads(os.environ.get('MISTVALE_CAST_WORKER', 'null')) or WORKER
    stored = run / 'preflight.json'
    advised = league.read_json(stored).get('workers') if stored.exists() else None
    pool = league.Pool(workers or args.workers or advised or max(1, min(4, (os.cpu_count() or 2) - 1)), run / 'logs',
                       args.game_timeout, command, recycle_mb=1500)
    if pool.info.get('cast') != 1:
        pool.close()
        raise RuntimeError(f'Not a worker of round 8: {pool.info}')
    return pool


# --- The maps -----------------------------------------------------------------------------------------------------

def compute(pages):
    """The records of whole pages of maps: number -> record. No game is played."""
    command = json.loads(os.environ.get('MISTVALE_CAST_MAPS', 'null')) or BOARDS
    done = subprocess.run([*command, *map(str, pages)], cwd=league.ROOT, capture_output=True, text=True,
                          encoding='utf-8', errors='replace')
    if done.returncode:
        raise RuntimeError('The maps could not be computed:\n' + done.stderr[-3000:])
    # The archive counts all of its training maps. The league counts from the first page of its bank.
    return {m['i'] - 468000: m for line in done.stdout.splitlines() if line.strip() for m in json.loads(line)}


def stamp(maps):
    """One sum over the rules and the terrain of these maps."""
    rows = [[j, maps[j]['config'], maps[j]['terrain']] for j in sorted(maps)]
    return hashlib.sha256(json.dumps(rows, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def new_maps(run, plan):
    """The maps of the round by number. The run computes them once and keeps the records.

    The bank of the archive cannot register new pages any more, since its checks include the files of the web game.
    So this driver has to see to it that everybody has the same maps and that nobody has used them.
    """
    path, numbers = run / 'maps.json', league.ranges(plan['maps'])
    if min(numbers) < league.CONFIRM_FROM:
        raise ValueError(f'The round needs maps that nothing was trained on, from {league.CONFIRM_FROM} on')
    if not path.exists():
        maps = compute(sorted({j // 36 for j in numbers}))
        league.write_json(path, {j: maps[j] for j in numbers})
    maps = {int(j): m for j, m in league.read_json(path).items()}
    if sorted(maps) != numbers or stamp(maps) != plan['stamp']:
        raise RuntimeError(f'{path} holds other maps than the reviewer has computed. Their sum is {stamp(maps)}.')
    unused(run, plan, maps)
    return maps


def unused(run, plan, maps):
    """Stop when another run, a page of the bank or one of the evaluation panels knows one of these maps."""
    for row in league.read_rows(league.HOME / 'confirm.jsonl'):
        if row.get('run') != run.name and set(maps) & set(league.ranges(row.get('maps') or '')):
            raise ValueError(f"Run {row.get('run')} has looked at some of the maps {plan['maps']} before")
    seeds, terrains = ({f(m): j for j, m in maps.items()} for f in (lambda m: m['config']['seed'],
                                                                   lambda m: m['terrain']))
    panels = [league.EVOLUTION / name / 'manifest.json'
              for name in ('inlet-ladder-arena-panel', 'inlet-lance-harbor-panel', 'rl/options-panel')]
    for path in [*sorted(league.BANK.glob('page-*.json')), *(p for p in panels if p.exists())]:
        data = league.read_json(path)
        for m in data.get('manifest', data)['maps']:
            j = seeds.get(m['config']['seed'], terrains.get(m['terrain']))
            # Somebody may have registered these very pages by other means.
            if j is not None and m.get('i') != maps[j]['i']:
                raise RuntimeError(f'{path} holds map {j} already')


def order(plan, maps):
    """The numbers of the maps in a random order in which maps for 2, 3 and 4 take turns.

    So any first part of the list is a fair sample, should the run be stopped early.
    """
    rng = np.random.default_rng([plan['seed'], 8])
    lists = [rng.permutation([j for j in sorted(maps) if maps[j]['players'] == p]).tolist() for p in (2, 3, 4)]
    return [j for turn in zip_longest(*lists) for j in turn if j is not None]


# --- The steps that play ------------------------------------------------------------------------------------------

def thinkers(maps, numbers):
    """The requests of `think`: every seat of these maps in both ways."""
    return [dict(name=f'{j}-{seat}-{way}', j=j, seat=seat, target=way)
            for j in numbers for seat in maps[j]['seats'] for way in WAYS]


def thinking(plan, s, value, **more):
    """What a worker has to know. Both ways of a seat have the same dice, so that only the rivals make a difference."""
    use = lambda what: player.words(plan, f"{s['j']}-{s['seat']}", what, plan['streams'])
    out = dict(op='think', j=s['j'], seat=s['seat'], target=s['target'], value=value,
               **{k: plan[k] for k in ('look', 'steps', 'bonus')}, streams=use('stream'), **more)
    if s['target'] == 'mix':
        out['words'] = [use(f'rival/{k}') for k in range(2 + s['j'] % 3)]
    return out


def think(args):
    """Every seat of the new maps chooses its opening in both ways."""
    run = folder(args)
    plan = settle(run, args)
    maps, value, ledger = new_maps(run, plan), replan.network(run), league.HOME / 'confirm.jsonl'
    # The bank does not know that these maps are taken. The ledger has to say so from the first playout on.
    if not any((row.get('run'), row.get('maps')) == (run.name, plan['maps']) for row in league.read_rows(ledger)):
        league.append_json(ledger, dict(time=datetime.now().isoformat(), run=run.name, maps=plan['maps'],
                                        policy='round 8 has begun', sha256=value['sha256'], dice=plan['score'],
                                        v1312=dict(n=0, wins=0, base=0, gains=0, drops=0, diff=None, diffCi=None)))
    states = thinkers(maps, order(plan, maps)[:args.count])
    code = player.work(run, args, 'think', states, lambda s: thinking(plan, s, value, map=maps[s['j']]),
                       pool=open_pool)
    wrong = [r['name'] for r in player.rows_of(run, 'think').values() if not sound(plan, r)]
    if wrong:
        say(run, f'think: {len(wrong)} rows hold other picks than their playouts say, the first is {wrong[0]}')
    return 1 if wrong else code


def rivals(plan, j, players, options):
    """The openings of the two kinds of rivals that nobody has chosen. The rivals of a map are the same for all seats."""
    one = lambda pool, k, menu: menu[player.words(plan, str(j), f'{pool}/{k}', 1)[0] * len(menu) >> 32]
    menu = [o for o in options if o != 'base']
    return dict(strangers=[one('strangers', k, menu) for k in range(players)],
                outsiders=[one('outsiders', k, OUTSIDERS) for k in range(players)])


def tables(plan, thought, j, players):
    """The games of a map under one set of dice: the opening of every seat -> seat -> [(rivals, player), ...]."""
    picks = {way: [thought[f'{j}-{k}-{way}']['pick'] for k in range(players)] for way in WAYS}
    picks['base'], asked = ['base'] * players, {}
    casts = dict(plain=picks['base'], thinkers=picks['lean'],
                 **rivals(plan, j, players, thought[f'{j}-0-lean']['options']))
    for pool in POOLS:
        for k in range(players):
            for who in PLAYERS:
                cast = (*casts[pool][:k], picks[who][k], *casts[pool][k + 1:])
                asked.setdefault(cast, {}).setdefault(k, []).append((pool, who))
    return asked


def seating(asked):
    """The same as a worker wants it. A game that only one seat asks for may stop when this seat is out."""
    return [[next(iter(seats)) if len(seats) == 1 else -1, *cast] for cast, seats in asked.items()]


def complete(maps, thought, numbers):
    """The maps of which every seat has chosen in both ways."""
    return [j for j in numbers if all(s['name'] in thought for s in thinkers(maps, [j]))]


def deals(plan, numbers):
    """The requests of `games`: these maps under every set of dice."""
    return [dict(name=f'{j}-dice-{d}', j=j, seat=0, target=d) for j in numbers for d in range(plan['score'])]


def playing(plan, s, thought, players, **more):
    return dict(op='games', j=s['j'], target=s['target'], tables=seating(tables(plan, thought, s['j'], players)),
                salt=player.words(plan, str(s['j']), 'score', plan['score'])[s['target']], **more)


def games(args):
    """The real games of every map whose seats have chosen."""
    run = folder(args)
    plan = settle(run, args)
    maps, thought, ledger = new_maps(run, plan), player.rows_of(run, 'think'), league.HOME / 'confirm.jsonl'
    numbers = order(plan, maps)[:args.count]
    ready = complete(maps, thought, numbers)
    if len(ready) < len(numbers):
        say(run, f'games: on {len(ready)} of {len(numbers)} maps all seats have chosen, the others have to wait')
    code = player.work(run, args, 'games', deals(plan, ready), lambda s: playing(
        plan, s, thought, maps[s['j']]['players'], map=maps[s['j']]), pool=open_pool) if ready else 1
    played = player.rows_of(run, 'games')
    wrong = [r['name'] for r in played.values() if not seated(plan, thought, maps, r)]
    if wrong:
        say(run, f'games: {len(wrong)} rows hold other games than the picks ask for, the first is {wrong[0]}')
        return 1
    # Every look at the confirmation maps is kept. A step that was stopped adds a row again once it has more games.
    rows = results(plan, maps, thought, played)
    won = [(r['j'], a, b) for r in rows for a, b in zip(r['won']['plain']['lean'], r['won']['plain']['base'])]
    if len(won) > max((row['v1312']['n'] for row in league.read_rows(ledger)
                       if (row.get('run'), row.get('maps')) == (run.name, plan['maps'])), default=0):
        stat = league.paired(won)
        league.append_json(ledger, dict(
            time=datetime.now().isoformat(), run=run.name, policy='playouts over the openings, against four kinds of '
            'rivals', sha256=replan.network(run)['sha256'], maps=plan['maps'], dice=plan['score'],
            v1312=dict(n=len(won), wins=sum(a for _, a, _ in won), base=sum(b for *_, b in won),
                       gains=sum(a > b for _, a, b in won), drops=sum(a < b for _, a, b in won),
                       diff=stat['diff'], diffCi=stat['ci'])))
    return code


# --- What the rows say --------------------------------------------------------------------------------------------

def draw(menu, words):
    """The same as draw() in scripts/mistvale-rl-league-choice.mjs."""
    left = list(menu)
    return [left.pop(int(w / 2 ** 32 * len(left))) for w in words]


def sound(plan, row):
    """Do the playouts of a seat lead to its pick, and had their rivals the openings that chance has given them?"""
    casts = None
    if row['target'] == 'mix':
        words = thinking(plan, row, None)['words']
        lines = [[None] * plan['streams'] if k == row['seat'] else draw(row['options'], w) for k, w in enumerate(words)]
        casts = [list(x) for x in zip(*lines)]
    try:
        pick, used = replan.narrow(row['options'], row['usual'], plan['steps'], plan['bonus'], row['plays'])
    except KeyError:
        return False        # a playout is missing that the rule asks for
    return (pick, len(used), casts) == (row['pick'], len(row['plays']), row['casts'])


def seated(plan, thought, maps, row):
    """Were the games of a row played that the picks of its map ask for?"""
    return bool(complete(maps, thought, [row['j']])) and len(row['rows']) == len(row['tables']) and \
        row['tables'] == seating(tables(plan, thought, row['j'], maps[row['j']]['players']))


def results(plan, maps, thought, played):
    """One row per seat of the maps that have all their games: rivals -> player -> [won, one per set of dice].

    A map whose games do not belong to the picks of its seats is left out. `checks` counts them.
    """
    out = []
    for j in order(plan, maps):
        deal = [played.get(f'{j}-dice-{d}') for d in range(plan['score'])]
        if None in deal or not all(seated(plan, thought, maps, r) for r in deal):
            continue
        players = maps[j]['players']
        won = [{pool: {who: [] for who in PLAYERS} for pool in POOLS} for _ in range(players)]
        for (_, seats), *rows in zip(tables(plan, thought, j, players).items(), *(r['rows'] for r in deal)):
            for k, asks in seats.items():
                for pool, who in asks:
                    won[k][pool][who] = [int(r[WINNER] == k) for r in rows]
        for k in range(players):
            r = thought[f'{j}-{k}-lean']
            out.append(dict(name=f'{j}-{k}', won=won[k], usual=r['usual'],
                            picks={way: thought[f'{j}-{k}-{way}']['pick'] for way in WAYS},
                            **{key: r[key] for key in ('j', 'seat', 'players', 'group', 'mode', 'fog')}))
    return out


def rate(row, who, pools):
    """The win rate of a player on a seat, the mean over these kinds of rivals."""
    return float(np.mean([np.mean(row['won'][pool][who]) for pool in pools]))


def line(rows, pools):
    gap = lambda a, b: interval([(r['j'], rate(r, a, pools) - rate(r, b, pools)) for r in rows])
    return dict(seats=len(rows), rates={who: float(np.mean([rate(r, who, pools) for r in rows])) for who in PLAYERS},
                lean=gap('lean', 'base'), mix=gap('mix', 'base'), main=gap('mix', 'lean'))


def summarize(run):
    """All tables and readings of a run, from its files alone."""
    plan, thought, played = league.read_json(run / 'plan.json'), player.rows_of(run, 'think'), \
        player.rows_of(run, 'games')
    maps = {int(j): m for j, m in league.read_json(run / 'maps.json').items()} if (run / 'maps.json').exists() else {}
    rows = results(plan, maps, thought, played)
    out = dict(run=run.name, time=datetime.now().isoformat(), errors=len(league.read_rows(run / 'errors.jsonl')),
               counts=dict(seats=len(thought) / len(WAYS), maps=len({r['j'] for r in rows})))
    if rows:
        expected = lambda r, who: rate(r, who, ['plain']) - rate(r, 'base', ['plain'])
        out['rivals'] = {name: dict(line(rows, pools), kept={who: playouts.kept(
            [(r['j'], expected(r, who), rate(r, who, pools) - rate(r, 'base', pools)) for r in rows]) for who in WAYS})
            for name, pools in (*((p, [p]) for p in POOLS), ('others', OTHERS))}
        out['parts'] = {name: line(part, OTHERS) for name, part in player.parts(rows) if part}
        out['same'] = float(np.mean([r['picks']['lean'] == r['picks']['mix'] for r in rows]))
        out['kinds'] = {who: dict(Counter(replan.kind(r['picks'][who]) for r in rows).most_common()) for who in WAYS}
        # What the pick was worth in the head of the seat, next to the real games against rivals of that sort.
        out['claims'] = {who: dict(chance=float(np.mean([claim(thought[f"{r['name']}-{who}"]) for r in rows])),
                                   won=float(np.mean([rate(r, who, [pool]) for r in rows])), rivals=pool)
                         for who, pool in (('lean', 'plain'), ('mix', 'strangers'))}
    if thought:
        own = {who: [r for r in thought.values() if r['target'] == who] for who in WAYS}
        spent = {who: [sum(p[MS] for p in r['plays']) / 1000 for r in part] for who, part in own.items() if part}
        out['cost'] = {who: dict(playouts=float(np.mean([len(r['plays']) for r in own[who]])),
                                 seconds=float(np.mean(x)), slow=float(np.percentile(x, 90)))
                       for who, x in spent.items()}
        out['checks'] = dict(seats=len(thought), picks=sum(not sound(plan, r) for r in thought.values()),
                             deals=len(played), tables=sum(not seated(plan, thought, maps, r)
                                                           for r in played.values()))
    if played:
        ms = [g[SPENT] for r in played.values() for g in r['rows']]
        out['games'] = dict(games=len(ms), seconds=float(np.mean(ms)) / 1000)
    out['readings'] = readings(out)
    return out


def claim(row):
    """The chance of the pick in the playouts of the seat."""
    own = row['options'].index(row['pick'])
    return float(np.mean([p[CHANCE] for p in row['plays'] if p[OPTION] == own]))


def readings(out):
    """The two readings of the run sheet. Their lines were fixed before the first game."""
    if 'rivals' not in out:
        return {}
    wait = out['counts']['maps'] < .9 * MAPS
    above = lambda stat: stat['ci'] is not None and stat['ci'][0] > 0
    return dict(mix='WAIT' if wait else 'PASS' if above(out['rivals']['others']['main']) else 'FAIL',
                holds='WAIT' if wait else 'PASS' if all(above(out['rivals'][p]['lean']) for p in OTHERS) else 'FAIL')


MEANING = dict(
    mix=dict(PASS='against rivals that it does not expect, a seat wins more if it has imagined rivals of many kinds: '
                  'the web game takes this way of thinking',
             FAIL='rivals of many kinds in the playouts have shown no gain: the web game goes on as it is',
             WAIT='too few maps have all their games: run `all` again'),
    holds=dict(PASS='the thinking player beats v13.12 against each of the three other kinds of rivals too',
               FAIL='against one kind of rivals at least, no advantage over v13.12 is certain: see the table',
               WAIT='run `all` again'))
RIVALS = dict(plain='v13.12', thinkers='thinkers', strangers='strangers', outsiders='outsiders',
              others='the last three together')


def write_report(run, out):
    lines = [f'# Round 8, run {run.name}', '', f"{out['time'][:19]}. All numbers are points of win rate per seat, with "
             '95% intervals over maps. Lines and readings: INLET-RL-LEAGUE-ROUND8.md.', '', '## Readings', '',
             '| what | reading | meaning |', '|---|---|---|']
    lines += [f'| {k} | **{r}** | {MEANING[k][r]} |' for k, r in out['readings'].items()]
    lines += ['', f"Seats that have chosen in both ways: {out['counts']['seats']:.0f}. Maps with all their games: "
              f"{out['counts']['maps']} of {MAPS}. {out['errors']} failed requests."]
    if 'rivals' in out:
        gaps = lambda row: ' | '.join(show(row[k]) for k in ('lean', 'mix', 'main'))
        rates = lambda row: ' | '.join(percent(row['rates'][who], False) for who in PLAYERS)
        share = lambda x: '' if x['ratio'] is None else f"{x['ratio']:.2f} [{x['ci'][0]:.2f}, {x['ci'][1]:.2f}]"
        head = '| v13.12 | lean | mix | lean over v13.12 | mix over v13.12 | mix over lean |'
        lines += ['', '## Real games on new maps', '', '`lean`: the strongest level of the web game, which expects '
                  'v13.12 on the other seats. `mix`: the same, but it imagines rivals with many openings.', '',
                  f'| rivals {head} share of the gain that lean keeps |', '|---|' + '---|' * 7]
        lines += [f"| {RIVALS[name]} | {rates(row)} | {gaps(row)} | {share(row['kept']['lean'])} |"
                  for name, row in out['rivals'].items()]
        lines += ['', 'Where all seats play alike, their win rates add up to one win per map: v13.12 against v13.12, '
                  'and lean against thinkers.', '', '## The last three kinds of rivals by match', '',
                  f'| seats {head}', '|---|' + '---|' * 6]
        lines += [f"| {name}, {row['seats']} | {rates(row)} | {gaps(row)} |" for name, row in out['parts'].items()]
        kinds = sorted({k for x in out['kinds'].values() for k in x})
        lines += ['', '## What they take', '', f"Both ways take the same opening on {percent(out['same'], False)}% of "
                  'the seats.', '', '| opening | lean | mix |', '|---|---|---|']
        lines += [f"| {k} | {out['kinds']['lean'].get(k, 0)} | {out['kinds']['mix'].get(k, 0)} |" for k in kinds]
        lines += ['', '| player | chance of its pick in the playouts | won against such rivals |', '|---|---|---|']
        lines += [f"| {who} | {percent(x['chance'], False)} | {percent(x['won'], False)} against {x['rivals']} |"
                  for who, x in out['claims'].items()]
    if 'cost' in out:
        c = out['checks']
        lines += ['', '## Costs and checks', '', '| thinking | playouts | seconds on one core | slowest tenth from |',
                  '|---|---|---|---|']
        lines += [f"| {who} | {x['playouts']:.0f} | {x['seconds']:.0f} | {x['slow']:.0f} |"
                  for who, x in out['cost'].items()]
        if 'games' in out:
            lines += ['', f"{out['games']['games']} real games, {out['games']['seconds']:.1f} seconds each."]
        lines += ['', f"Checked once more: {c['seats']} choices, {c['picks']} with other picks. {c['deals']} deals, "
                  f"{c['tables']} with other games than the picks ask for."]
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

def preflight(args):
    """Are the maps the right ones, and does the new worker play and think as the one of round 7?"""
    run = folder(args)
    plan, began = settle(run, args), time.time()
    source = league.HOME / plan['source']
    out = dict(time=datetime.now().isoformat(), python=sys.version.split()[0], numpy=np.__version__,
               platform=platform.platform(), cpus=os.cpu_count(), memoryGb=league.memory_gb(), checks=[])
    def check(name, ok, **more):
        out['checks'].append(dict(name=name, ok=bool(ok), **more))
        say(run, f"{'ok  ' if ok else 'FAIL'} {name} {json.dumps(more, default=league.plain)}")
    # 1. The records of round 7, the network, and the maps.
    rows = sorted(player.rows_of(source, 'trial').values(), key=lambda r: r['total'])
    old = {k: league.read_json(source / f'{k}.json') if (source / f'{k}.json').exists() else {}
           for k in ('plan', 'preflight')}
    value, theirs = replan.network(run), source / 'networks' / 'all.json'
    # A checkout may change the line ends of the file, so its content is compared.
    check('the records and the network of round 7 are there', rows and theirs.exists() and
          league.read_json(theirs) == league.read_json(replan.NETWORK), seats=len(rows), run=str(source))
    try:
        # Whole pages that the bank has registered for round 7, computed once more.
        pages = sorted({j // 36 for j in league.ranges(old['plan'].get('maps', ''))})
        pages = sorted({pages[0], pages[-1]}) if pages else []
        bank = [m for p in pages for m in league.read_json(league.BANK / f'page-{p}.json')['manifest']['maps']]
        mine, error = compute(pages) if pages else {}, None
        same = sum(mine[m['i'] - 468000] == {k: m[k] for k in mine[m['i'] - 468000]} for m in bank)
        maps = new_maps(run, plan)
    except Exception as problem:
        same, bank, maps, error = 0, [], {}, f'{type(problem).__name__}: {problem}'[:600]
    check('the maps are those of the reviewer, and nobody has used them', bank and same == len(bank) and maps,
          new=len(maps), compared=len(bank), equal=same, **(dict(error=error) if error else {}))
    out['workers'] = args.workers or old['preflight'].get('workers') or max(1, min(4, (os.cpu_count() or 2) - 1))
    pool = open_pool(run, args, out['workers'])
    ask = lambda label, tasks: [(r or {}, e) for r, e in pool.run([dict(request=t) for t in tasks], label)]
    errors = lambda results: [str(e)[:600] for _, e in results if e][:2]
    try:
        out['node'] = pool.info.get('node')
        # 2 to 4. The quickest seat of every kind of match, the longest first, so that no worker waits for the others:
        # the thinking and two real games of `lean`, as round 7 has them; the same thinking with rivals that draw their
        # openings, but find nothing except v13.12; and a real game of v13.12 against each kind of outsider.
        quick, tasks, ms = {}, [], []
        for r in rows:
            quick.setdefault(r['group'], r)
        quick = sorted(quick.values(), key=lambda r: -r['total'])
        for r in quick:
            real = [p for p in r['played'] if r['arms'][p[OPTION]] == r['opening']][:2]
            table = lambda mine, others: [r['seat'], *(mine if k == r['seat'] else others for k in range(r['players']))]
            deal = lambda d, asked: dict(op='games', j=r['j'], target=d, salt=r['score'][d], tables=[asked])
            own = dict(op='think', j=r['j'], seat=r['seat'], target='lean', value=value, look=r['look'],
                       steps=old['plan']['lean'], bonus=old['plan']['bonus'], streams=r['streams'])
            tasks.append([own, dict(own, target='mix', words=[r['streams']] * r['players'], **{'from': ['base'] * 8}),
                          *(deal(0, table('base', o)) for o in OUTSIDERS),
                          *(deal(p[DICE], table(r['opening'], 'base')) for p in real)])
            ms += [p[MS] for p in real]
        found = ask('round 7', [t for part in tasks for t in part])
        left, fine, same, spent, new, met = iter(found), [], [], [], {o: 0 for o in OUTSIDERS}, 0
        trace = lambda plays: {(p[OPTION], p[DICE]): (p[HASH], p[HOW], p[AT], round(p[CHANCE] / player.PORT))
                               for p in plays}
        brief = lambda row: [p[:MS] for p in row.get('plays', [])]
        game = lambda reply: (reply[0].get('rows') or [[None] * 5])[0]
        for r, part in zip(quick, tasks):
            (own, _), (drawn, _), *replies = [next(left) for _ in part]
            was, now = trace(r['thought']), trace(own.get('plays', []))
            fine.append(own.get('pick') == r['opening'] and now and
                        all(k in was and near(x, was[k]) for k, x in now.items()))
            same.append(bool(drawn.get('casts')) and brief(drawn) == brief(own))
            known = lambda d, arm: next(p for p in r['played'] if p[DICE] == d and r['arms'][p[OPTION]] == arm)
            for o, x in zip(OUTSIDERS, map(game, replies)):
                met += x[TRACE] is not None
                new[o] += x[TRACE] not in (None, known(0, 'base')[HASH])
            for x, t in zip(map(game, replies[len(OUTSIDERS):]), part[2 + len(OUTSIDERS):]):
                p = known(t['target'], r['opening'])
                fine.append((x[TRACE], x[OUT], x[ROUND], int(x[WINNER] == r['seat'])) ==
                            (p[HASH], p[HOW], p[AT], p[CHANCE]))
                spent.append(x[SPENT] or 0)
        check('the worker thinks and plays as in round 7', fine and all(fine), seats=len(quick), requests=len(fine),
              errors=errors(found))
        out['pace'] = float(sum(spent) / max(1, sum(ms))) if spent and all(spent) else None
        check('rivals that are cast as v13.12 change nothing', same and all(same), seats=len(same))
        check('every outsider can play, and not as v13.12 does', met == len(quick) * len(OUTSIDERS) and
              all(new.values()), games=met, others=new)
        # 5. Everything in small, on the quickest maps of round 7. Its dice are no records of anything.
        small = {**plan, 'look': 6, 'streams': 2, 'steps': [[0, 1], [2, 2]], 'score': 1}
        chosen = list({r['players']: r['j'] for r in reversed(rows)}.values())
        own = {j: dict(seats=list(range(2 + j % 3)), players=2 + j % 3) for j in chosen}
        states = thinkers(own, chosen)
        found = ask('small', [thinking(small, s, value) for s in states])
        seen = {s['name']: dict(r, name=s['name']) for s, (r, _) in zip(states, found) if r}
        lost, sat = errors(found), []
        ready = complete(own, seen, chosen)
        if ready and all(sound(small, r) for r in seen.values()):
            states = deals(small, ready)
            found = ask('small', [playing(small, s, seen, own[s['j']]['players']) for s in states])
            sat = [dict(r, name=s['name']) for s, (r, _) in zip(states, found) if r]
            lost += errors(found)
        won = results(small, own, seen, {r['name']: r for r in sat})
        check('a small round runs, and its picks lead to its games', chosen and len(ready) == len(chosen) and
              len(sat) == len(chosen) and all(seated(small, seen, own, r) for r in sat) and
              len(won) == sum(m['players'] for m in own.values()), maps=len(sat),
              games=sum(len(r['rows']) for r in sat), errors=lost)
    finally:
        pool.close()
    out['ok'] = all(c['ok'] for c in out['checks'])
    out['seconds'] = time.time() - began
    league.write_json(run / 'preflight.json', out)
    say(run, f"preflight {'passed' if out['ok'] else 'FAILED'}: {run / 'preflight.json'}")
    if out['ok'] and out['pace']:
        say(run, f"use {out['workers']} workers. A game takes {out['pace']:.2f} times as long as in round 7.")
    return 0 if out['ok'] else 1


def near(a, b):
    """Two playouts of trace(): the same game, and chances that differ by no more than two machines may."""
    return a[:3] == b[:3] and abs(a[3] - b[3]) <= 1


def everything(args):
    """All steps in order, after a preflight that passed. A step that fails does not stop the later ones."""
    run, wrong = folder(args), []
    checked = run / 'preflight.json'
    if not checked.exists() or not league.read_json(checked).get('ok'):
        say(run, f"all: {'the preflight FAILED' if checked.exists() else 'no preflight yet'}. Nothing was started. "
                 f'Run `preflight --run {run.name}` first.')
        return 1
    for step in (think, games, report, bundle):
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
    target = run / f"round8-{run.name}-{datetime.now().strftime('%Y%m%d-%H%M%S')}.zip"
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('environment.json', league.dumps(league.environment([run.name])))
        z.writestr('code.diff', league.shell('git', 'diff', 'HEAD', '--', 'scripts', 'tests', 'games'))
        for file in ('plan.json', 'maps.json', 'preflight.json', 'value.json', 'networks/all.json', 'think.jsonl',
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
    steps = dict(preflight=preflight, think=think, games=games, report=report, bundle=bundle, all=everything)
    for name, call in steps.items():
        p = sub.add_parser(name, help=(call.__doc__ or name).splitlines()[0], allow_abbrev=False)
        p.add_argument('--run', default='r8', help=f'folder of the results under {league.HOME}')
        p.add_argument('--workers', type=int, default=0, help='Node processes, default the advice of the preflight')
        p.add_argument('--game_timeout', type=float, default=10800, help='seconds before a request is abandoned')
        p.set_defaults(deadline=None, hours=0.)
        if name not in ('report', 'bundle'):
            p.add_argument('--source', default=None, help=f"run of round 7, default {PLAN['source']}")
        if name in ('think', 'games', 'all'):
            p.add_argument('--count', type=int, default=MAPS, help=f'maps, default {MAPS}')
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
