"""Round 5 of the league: what does a player gain that chooses its whole plan by playing the game out?

  python scripts/mistvale_rl_league_playouts.py preflight
  python scripts/mistvale_rl_league_playouts.py all --workers N [--hours H]

`all` runs these steps in order. Each can also be run alone, and each goes on where it was stopped:

  confirm   the published Shoal player against v13.12 on maps that nothing has ever used
  measure   playouts of every option at 200 openings and 240 changes of plan in the middle of a game
  value     a network that reads the winner from the board of an unfinished playout
  verify    playouts for the options that the network would choose
  report    the four readings, in report.md
  bundle    one zip for the reviewer

One seat is under study, all others are v13.12. Every option is played to the end under --first dice streams, and
the option that won most is the pick. The pick is then compared with the usual choice, the opening of Shoal or the
plan of v13.12, under --second other streams. Those played no part in the pick, so the difference is an honest
estimate of what the choice is worth. Every number is a win rate difference per seat with a 95% interval over maps.

The readings and their lines were fixed before the first playout, see
training/mistvale/evolution/INLET-RL-LEAGUE-ROUND5.md. A playout knows the hidden part of the board and that every
rival is v13.12. What it gains is therefore an upper bound for a player that has to guess.
"""
import argparse
import base64
from datetime import datetime
import gzip
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import time
import traceback
import zipfile

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mistvale_rl_league as league
import mistvale_rl_league_value as value

WORKER = [*league.WORKER[:-1], 'scripts/mistvale-rl-league-playout-worker.mjs']
KINDS = ('opening', 'middle')
# The plan of the measurement. A run keeps the one it started with.
#   rounds  the decision in the middle of a game is the first one in one of these rounds or later
#   marks   rounds after the decision at which the board of a playout is recorded
#   look    the mark at which the network values a playout for the fourth reading
PLAN = dict(seed=20261222, maps='36-83,90-323', rounds=[5, 10, 15, 20], first=8, second=16,
            marks=[1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20], look=dict(opening=8, middle=5))
COUNTS = dict(opening=200, middle=240)
# The lines, in win rate per seat. `more`: between the two lines the middle game needs a larger sample, once.
LINES = dict(opening=.03, middle=.02, more=.01, kept=.5)
MORE = 480
CONFIRM = '32400-32759'      # ten pages of 36 maps, 1080 seats
FOLDS = 5
FIT = dict(sizes=(0, 32, 96))      # the network: hidden units to choose from, and other options of value.fit()
# Maps of 2, 3 and 4 players on which the preflight branches off real games. Their games are short.
CHECKS = (42, 37, 38)
# Complete games that one state costs, on average over the plan. Only for the estimate of the running time.
GAMES = dict(opening=68, middle=50)
OPTION, STAGE, SALT, WIN = range(4)     # the first columns of a row of `plays`
# The archive reserves a page of maps once and checks it against every map that was ever used. One process for all
# pages, since it has to read the whole archive first. The command is joined to one line.
REGISTER = """
import {reserve} from './scripts/mistvale-evolution-inlet-selfplay-bank.mjs';
for(const page of process.argv.slice(1)){
  const {maps}=await reserve(Number(page));
  console.log('page '+page+' registered, maps '+36*page+' to '+(36*page+maps.length-1));
}"""


def folder(args):
    run = league.HOME / args.run
    run.mkdir(parents=True, exist_ok=True)
    return run


def say(run, text):
    line = f'[{league.now()}] {text}'
    print(line, flush=True)
    with open(run / 'log.txt', 'a', encoding='utf8') as file:
        file.write(line + '\n')


def alone(run):
    """Hold the run for this command, so that no second one plays the same games. Close the file to let go.

    The system lets go of it when the process ends, however it ends.
    """
    file = open(run / 'lock', 'a+b')
    try:
        if os.name == 'nt':
            import msvcrt
            file.seek(0)
            msvcrt.locking(file.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        file.close()
        raise RuntimeError(f'Another command is still working on run {run.name}. '
                           'Wait for it or stop it first.') from None
    return file


def settle(run, args):
    """The plan of the run: stored by the first command, then kept."""
    path = run / 'plan.json'
    given = {k: getattr(args, k) for k in ('maps', 'first', 'second') if getattr(args, k, None) is not None}
    plan = league.read_json(path) if path.exists() else {**PLAN, **given}
    changed = sorted(k for k, v in given.items() if plan[k] != v)
    if changed:
        raise ValueError(f'Run {run.name} was started with another {" and ".join(changed)}. Use a new --run.')
    if any(j >= league.CONFIRM_FROM for j in league.ranges(plan['maps'])):
        raise ValueError(f'Maps from {league.CONFIRM_FROM} on are confirmation maps: only `confirm` may use them')
    if plan['first'] < 2 or plan['second'] < 1:
        raise ValueError('Expected at least two dice streams for the pick and one for the comparison')
    if not path.exists():
        league.write_json(path, plan)
    return plan


def open_pool(run, args, workers=None):
    command = json.loads(os.environ.get('MISTVALE_PLAYOUT_WORKER', 'null')) or WORKER
    stored = run / 'preflight.json'
    advised = league.read_json(stored).get('workers') if stored.exists() else None
    pool = league.Pool(workers or args.workers or advised or max(1, min(4, (os.cpu_count() or 2) - 1)), run / 'logs',
                       args.game_timeout, command, recycle_mb=1500)
    if pool.info.get('playouts') != 1:
        pool.close()
        raise RuntimeError(f'Not a playout worker: {pool.info}')
    return pool


def repair(path):
    """Drop a last line that a crash cut off. Every complete row ends with a line feed."""
    if path.exists():
        data = path.read_bytes()
        if data and not data.endswith(b'\n'):
            path.write_bytes(data[:data.rfind(b'\n') + 1])


# --- The states of the measurement -------------------------------------------------------------------------------

def order(plan, kind):
    """Every seat of every map in a fixed random order, so that any first part of the list is a fair sample.

    Maps with 2, 3 and 4 players take turns in proportion to their seats. A map comes back with another seat only
    after all maps of its size have come once.
    """
    rng = np.random.default_rng([plan['seed'], KINDS.index(kind)])
    maps, lists = league.ranges(plan['maps']), {}
    for players in (2, 3, 4):
        own = [j for j in maps if 2 + j % 3 == players]
        seats = {j: rng.permutation(players) for j in own}
        lists[players] = [(int(j), int(seats[int(j)][turn])) for turn in range(players) for j in rng.permutation(own)]
    taken, out = {p: 0 for p in lists}, []
    while any(taken[p] < len(lists[p]) for p in lists):
        p = min((p for p in lists if taken[p] < len(lists[p])), key=lambda p: (taken[p] + .5) / len(lists[p]))
        j, seat = lists[p][taken[p]]
        state = dict(kind=kind, j=j, seat=seat, round=1)
        if kind == 'middle':
            state['round'] = plan['rounds'][(taken[p] + p) % len(plan['rounds'])]
        out.append(dict(name='-'.join(map(str, state.values())), **state))
        taken[p] += 1
    return out


def salts(plan, name, stage):
    """The dice streams of a state. The pick uses stage 1, the comparison stage 2."""
    word = lambda d: hashlib.sha256(f"{plan['seed']}/{name}/{stage}/{d}".encode()).digest()
    return [int.from_bytes(word(d)[:4], 'little') or 1 for d in range(plan['first'] if stage == 1 else plan['second'])]


def missing(plan, rows, failed, kind, count):
    """What is left to play for `count` states of a kind: the first ones of the order that are not settled."""
    have, todo = 0, []
    for state in order(plan, kind):
        if have >= count:
            break
        row = rows.get(state['name'])
        if row is None and failed.get(state['name'], 0) < 2:
            todo.append(state)
            have += 1
        elif row is not None and not row.get('skipped'):
            have += 1
    return todo


def rows_of(run, file='states.jsonl'):
    return {row['name']: row for row in league.read_rows(run / file)}


def measure(args):
    run = folder(args)
    plan = settle(run, args)
    league.registered(league.ranges(plan['maps']))
    counts = dict(opening=args.opening, middle=args.middle)
    path, began = run / 'states.jsonl', time.time()
    deadline = began + args.hours * 3600 if args.hours else None
    repair(path)
    rows, failed = rows_of(run), {}
    (run / 'positions').mkdir(exist_ok=True)
    late = lambda: deadline is not None and time.time() > deadline
    valid = lambda kind: sum(r['kind'] == kind and not r.get('skipped') for r in rows.values())
    if not any(missing(plan, rows, failed, k, counts[k]) for k in KINDS):
        say(run, 'measure: every state has been played')
        return 0
    pool, spent = open_pool(run, args), {k: [] for k in KINDS}
    say(run, f'measure: {counts["opening"]} openings and {counts["middle"]} changes of plan with {len(pool.nodes)} '
             f'workers, {len(rows)} states already played')
    def store(stats):
        # One call at a time: the pool holds its lock. The positions first, so that a row always has them.
        name = '-'.join(map(str, (stats['kind'], stats['j'], stats['seat'], stats['target'])))
        data = stats.pop('data', None)
        if data is not None:
            (run / 'positions' / f'{name}.bin.gz').write_bytes(base64.b64decode(data))
        rows[name] = dict(name=name, **stats)
        league.append_json(path, rows[name])
        if not stats.get('skipped'):
            spent[stats['kind']].append(stats['total'] / 1000)
        left = sum(len(missing(plan, rows, failed, k, counts[k])) * float(np.mean(spent[k] or [0])) for k in KINDS)
        known = all(spent[k] or not missing(plan, rows, failed, k, counts[k]) for k in KINDS)
        say(run, f"opening {valid('opening')}/{counts['opening']}, middle {valid('middle')}/{counts['middle']}, "
                 f"{sum(bool(r.get('skipped')) for r in rows.values())} skipped, {sum(failed.values())} failed, "
                 f"{(time.time() - began) / 3600:.1f} h" +
                 (f', about {left / len(pool.nodes) / 3600:.1f} h left' if known else ''))
        return late()
    try:
        # A state is skipped when the seat never gets that far. The next one of the order takes its place.
        while not late():
            # Both kinds keep the same pace, so that a run that is stopped early has some of each.
            parts = [missing(plan, rows, failed, k, counts[k]) for k in KINDS]
            pace = sorted(((i + .5) / len(part), k, i) for k, part in enumerate(parts) for i in range(len(part)))
            todo = [parts[k][i] for _, k, i in pace]
            if not todo:
                break
            tasks = [dict(request=dict(op='measure', kind=s['kind'], j=s['j'], seat=s['seat'], round=s['round'],
                                       first=salts(plan, s['name'], 1), second=salts(plan, s['name'], 2),
                                       marks=plan['marks'])) for s in todo]
            for state, (stats, error) in zip(todo, pool.run(tasks, 'measure', enough=store)):
                if stats is None and error != league.SKIPPED:
                    failed[state['name']] = failed.get(state['name'], 0) + 1
                    league.append_json(run / 'errors.jsonl', dict(name=state['name'], error=str(error)[:4000],
                                                                  time=datetime.now().isoformat()))
                    say(run, f"{state['name']} failed: {str(error).splitlines()[0][:300]}")
            if sum(failed.values()) > max(8, .05 * len(rows)):
                say(run, f'Too many failures, see {run / "errors.jsonl"}')
                return 1
    finally:
        pool.close()
    left = {k: len(missing(plan, rows, failed, k, counts[k])) for k in KINDS}
    if any(left.values()):
        say(run, f'measure: stopped with {left["opening"]} openings and {left["middle"]} changes of plan left. '
                 'Run it again to go on. The report uses what is there.')
    else:
        say(run, f"measure: done. {valid('opening')} openings, {valid('middle')} changes of plan")
    return 0


# --- What the playouts say ----------------------------------------------------------------------------------------

def fresh(*sources):
    """Wins on the dice of the comparison: option -> dice stream -> 0 or 1."""
    out = {}
    for row in sources:
        for play in row['plays']:
            if play[STAGE] == 2:
                out.setdefault(row['options'][play[OPTION]], {})[row['salts'][play[SALT]]] = play[WIN]
    return out


def gain(dice, option, other):
    """Win rate of one option above another on the dice that both were played with. None if there are none."""
    if option == other:
        return 0.
    both = dice.get(option, {}).keys() & dice.get(other, {}).keys()
    return float(np.mean([dice[option][s] - dice[other][s] for s in both])) if both else None


def states(run):
    """Every state with a result, ready for the tables."""
    extra, out = {}, []
    for row in league.read_rows(run / 'verify.jsonl'):
        extra.setdefault(row['name'], []).append(row)
    for row in rows_of(run).values():
        if row.get('skipped'):
            continue
        first = np.zeros((len(row['options']), row['first']))
        for play in row['plays']:
            if play[STAGE] == 1:
                first[play[OPTION], play[SALT]] = play[WIN]
        out.append(dict(row, won=first, dice=fresh(row, *extra.get(row['name'], []))))
    return out


def interval(rows):
    """Mean of one number per state with its 95% interval. The states of a map count as one unit."""
    return league.paired([(j, x, 0.) for j, x in rows if x is not None])


def split(won, score, usual, count):
    """Gain of choosing by `score` on `count` of the first dice, read from the games under the other first dice.

    won, score: one row per option, one column per dice stream. usual: row of the usual choice, which a tie keeps.
    """
    gains = []
    for at in range(0, won.shape[1] - count + 1, count):
        mine = np.zeros(won.shape[1], bool)
        mine[at:at + count] = True
        if mine.all():
            continue
        mean = score[:, mine].mean(1)
        pick = usual if mean[usual] == mean.max() else int(mean.argmax())
        gains.append(won[pick, ~mine].mean() - won[usual, ~mine].mean())
    return float(np.mean(gains)) if gains else None


def groups(items):
    """All states, then the same by number of players, and for the middle game by round."""
    yield 'all', items
    for p in (2, 3, 4):
        yield f'{p} players', [s for s in items if s['players'] == p]
    if items and items[0]['kind'] == 'middle':
        for r in sorted({s['target'] for s in items}):
            yield f'round {r} on', [s for s in items if s['target'] == r]


def shoal_table(rows):
    """Shoal on one seat against v13.12, paired with v13.12 in that seat."""
    seats = [(row['j'], row['players'], s) for row in rows for s in row['seats']]
    def cell(part):
        stat = league.paired([(j, s['win'], s['base']) for j, _, s in part])
        return dict(n=len(part), maps=stat['maps'], wins=sum(s['win'] for *_, s in part),
                    base=sum(s['base'] for *_, s in part), gains=sum(s['win'] > s['base'] for *_, s in part),
                    drops=sum(s['win'] < s['base'] for *_, s in part), same=sum(s['same'] for *_, s in part),
                    diff=stat['diff'], diffCi=stat['ci'], resolves=stat['resolves'])
    return dict(cell(seats), byPlayers={str(p): cell([x for x in seats if x[1] == p]) for p in (2, 3, 4)})


def kept(rows, draws=4000):
    """Share of the gain of complete playouts that the network keeps, with a 95% interval by resampling maps.

    rows: (map, gain by playouts, gain by the network) per state.
    """
    sums = {}
    for j, full, short in rows:
        cell = sums.setdefault(j, [0., 0.])
        cell[0] += full
        cell[1] += short
    if not sums:
        return dict(ratio=None, ci=None)
    table = np.array(list(sums.values()))
    full, short = table.sum(0)
    if full <= 0:
        return dict(ratio=None, ci=None)
    some = table[np.random.default_rng(1).integers(len(table), size=(draws, len(table)))].sum(1)
    ratio = some[some[:, 0] > 0]
    return dict(ratio=float(short / full), ci=[float(x) for x in np.percentile(ratio[:, 1] / ratio[:, 0], (2.5, 97.5))])


def summarize(run):
    """All tables and readings of a run, from its files alone."""
    items, out = states(run), dict(run=run.name, time=datetime.now().isoformat())
    plan = league.read_json(run / 'plan.json')
    errors = league.read_rows(run / 'errors.jsonl')
    network = league.read_json(run / 'value.json') if (run / 'value.json').exists() else None
    picks = network['picks'] if network else {}
    out['counts'] = {k: dict(states=sum(s['kind'] == k for s in items),
                             skipped=sum(r['kind'] == k and bool(r.get('skipped')) for r in rows_of(run).values()))
                     for k in KINDS}
    out['errors'] = len(errors)
    for kind in KINDS:
        own = [s for s in items if s['kind'] == kind]
        if not own:
            continue
        at = lambda s, option: s['options'].index(option)
        table = {}
        for name, part in groups(own):
            if not part:
                continue
            rate = lambda s, option: float(s['won'][at(s, option)].mean())
            row = dict(states=len(part), usual=float(np.mean([rate(s, s['usual']) for s in part])),
                       changed=float(np.mean([s['pick'] != s['usual'] for s in part])),
                       gain=interval([(s['j'], gain(s['dice'], s['pick'], s['usual'])) for s in part]),
                       # What the first dice claim for the pick: too much, since they chose it.
                       claimed=float(np.mean([rate(s, s['pick']) - rate(s, s['usual']) for s in part])))
            if kind == 'opening':
                # The first dice did not choose Shoal's route or v13.12, so they compare these two without a bias.
                # What the pick gains on Shoal comes on top.
                row['base'] = float(np.mean([rate(s, 'base') for s in part]))
                row['gainBase'] = interval([(s['j'], rate(s, s['usual']) - rate(s, 'base') +
                                             gain(s['dice'], s['pick'], s['usual'])) for s in part])
            table[name] = row
        look = str(plan['look'][kind])
        entry = dict(table=table, options=float(np.mean([len(s['options']) for s in own])), look=int(look))
        # Choosing with fewer dice, by the winner of the complete game or by the network.
        curve = {}
        for m in (m for m in (1, 2, 4) if m < plan['first']):
            curve[str(m)] = dict(end=interval([(s['j'], split(s['won'], s['won'], at(s, s['usual']), m)) for s in own]))
        entry['curve'] = curve
        if network:
            known = [s for s in own if s['name'] in network['scores']]
            for m in curve:
                for mark in network['marks']:
                    score = lambda s: np.array(network['scores'][s['name']][mark])
                    curve[m][mark] = interval([(s['j'], split(s['won'], score(s), at(s, s['usual']), int(m)))
                                               for s in known])
            pairs = [(s['j'], gain(s['dice'], s['pick'], s['usual']),
                      gain(s['dice'], picks[s['name']][look], s['usual'])) for s in known]
            whole = [p for p in pairs if p[2] is not None]
            entry['network'] = dict(states=len(whole), waiting=len(pairs) - len(whole),
                                    full=interval([(j, a) for j, a, _ in whole]),
                                    short=interval([(j, b) for j, _, b in whole]),
                                    changed=float(np.mean([picks[s['name']][look] != s['usual'] for s in known])),
                                    kept=kept(whole), rows=whole, cost=network['cost'].get(kind))
        out[kind] = entry
    if network:
        out['quality'] = network['quality']
        out['folds'] = network['folds']
    if (run / 'confirm.json').exists():
        out['shoal'] = league.read_json(run / 'confirm.json')['table']
    out['readings'] = readings(out)
    for kind in KINDS:
        if 'network' in out.get(kind, {}):
            del out[kind]['network']['rows']
    return out


def readings(out):
    """The four readings of the run sheet. Their lines were fixed before the first playout."""
    result, passed = {}, []
    for kind in KINDS:
        row = out.get(kind, {}).get('table', {}).get('all')
        if not row or row['gain']['ci'] is None:
            continue
        stat = row['gain']
        ok = stat['diff'] >= LINES[kind] and stat['ci'][0] > 0
        if ok:
            passed.append(kind)
        more = kind == 'middle' and stat['diff'] >= LINES['more'] and row['states'] < MORE
        result[kind] = 'PASS' if ok else 'MORE' if more else 'FAIL'
    if passed and all('network' in out[k] for k in passed):
        share = kept([row for k in passed for row in out[k]['network']['rows']])
        waiting = sum(out[k]['network']['waiting'] for k in passed)
        out['kept'] = dict(share, kinds=passed, waiting=waiting)
        result['network'] = 'WAIT' if waiting else 'PASS' if (share['ratio'] or 0) >= LINES['kept'] else 'FAIL'
    elif result:
        result['network'] = 'WAIT' if passed else 'NOT NEEDED'
    if 'shoal' in out and out['shoal']['diffCi']:
        low, high = out['shoal']['diffCi']
        result['shoal'] = 'PASS' if low > 0 else 'FAIL' if high < 0 else 'OPEN'
    else:
        result['shoal'] = 'WAIT'
    return result


MEANING = dict(
    opening=dict(PASS='choosing the opening by playouts beats Shoal by 3 points or more, and the interval is above 0',
                 FAIL='playouts do not beat the choice of Shoal by the required 3 points: open with Shoal'),
    middle=dict(PASS='one change of plan is worth 2 points or more, and the interval is above 0',
                MORE=f'between the lines: run `all --middle {MORE}` once, then read this again',
                FAIL='one change of plan does not bring the required 2 points: leave the middle game to v13.12'),
    network={'PASS': 'the network keeps at least half of the gain on maps it has not seen',
             'FAIL': 'the network keeps less than half of the gain: more playouts before a player can use it',
             'NOT NEEDED': 'no room to gain was found, so there is nothing to shorten',
             'WAIT': 'run `value` and `verify` first'},
    shoal=dict(PASS='Shoal is above v13.12 on new maps', FAIL='Shoal is below v13.12 on new maps',
               OPEN='the interval holds 0: new maps do not show a difference',
               WAIT='`confirm` has not played every map yet, see its messages in log.txt'))


def percent(x, sign=True):
    return '' if x is None else f'{100 * x:{"+" if sign else ""}.1f}'


def show(stat):
    return '' if not stat or stat['diff'] is None else percent(stat['diff']) + \
        (f" [{percent(stat['ci'][0])}, {percent(stat['ci'][1])}]" if stat['ci'] else '')


def write_report(run, out):
    lines = [f"# Round 5, run {run.name}", '', f"{out['time'][:19]}. All numbers are points of win rate per seat, with "
             '95% intervals over maps. Lines and readings: INLET-RL-LEAGUE-ROUND5.md.', '', '## Readings', '',
             '| what | reading | meaning |', '|---|---|---|']
    for key, reading in out['readings'].items():
        lines.append(f'| {key} | **{reading}** | {MEANING[key][reading]} |')
    counts = ', '.join(f"{k}: {c['states']} states of {COUNTS[k]} planned, {c['skipped']} skipped"
                       for k, c in out['counts'].items())
    lines += ['', f"{counts}. {out['errors']} failed requests."]
    if 'shoal' in out:
        s = out['shoal']
        lines += ['', '## Shoal on new maps', '', '| seats | v13.12 | Shoal | difference | won / lost against v13.12 | '
                  'same game |', '|---|---|---|---|---|---|']
        for name, c in [('all', s)] + [(f'{p} players', c) for p, c in s['byPlayers'].items()]:
            rate = lambda wins: percent(wins / max(1, c['n']), False)
            lines.append(f"| {name}, {c['n']} | {rate(c['base'])} | {rate(c['wins'])} | "
                         f"{show(dict(diff=c['diff'], ci=c['diffCi']))} | +{c['gains']} -{c['drops']} | {c['same']} |")
    titles = dict(opening='Opening: the route with the most wins in the first dice, against the route of Shoal',
                  middle='Middle game: one change of plan, against the plan of v13.12')
    for kind in KINDS:
        if kind not in out:
            continue
        e, opening = out[kind], kind == 'opening'
        lines += ['', f'## {titles[kind]}', '', f"{e['options']:.1f} options on average. `gain` comes from fresh dice. "
                  '`claimed` is what the dice of the pick say about it, which is always too much.', '',
                  '| states | usual choice wins | pick differs | gain | claimed |' +
                  (' v13.12 wins | gain on v13.12 |' if opening else ''),
                  '|---|---|---|---|---|' + ('---|---|' if opening else '')]
        for name, row in e['table'].items():
            lines.append(f"| {name}, {row['states']} | {percent(row['usual'], False)} | "
                         f"{percent(row['changed'], False)}% | {show(row['gain'])} | {percent(row['claimed'])} |" +
                         (f" {percent(row['base'], False)} | {show(row['gainBase'])} |" if opening else ''))
        lines += ['', 'Gain when fewer dice decide, read from the other first dice. `end`: by the winner of the '
                  'complete game. A number: by the network, that many rounds after the decision.', '',
                  '| dice | ' + ' | '.join(next(iter(e['curve'].values()))) + ' |',
                  '|---|' + '---|' * len(next(iter(e['curve'].values())))]
        for m, row in e['curve'].items():
            lines.append(f'| {m} | ' + ' | '.join(show(x) for x in row.values()) + ' |')
        if 'network' in e:
            n = e['network']
            lines += ['', f"Network {e['look']} rounds after the decision, all first dice, scored on fresh dice: "
                      f"{show(n['short'])} against {show(n['full'])} for complete games, {n['states']} states" +
                      (f", {n['waiting']} wait for `verify`" if n['waiting'] else '') + '.' +
                      (f" It keeps {n['kept']['ratio']:.2f} of the gain [{n['kept']['ci'][0]:.2f}, "
                       f"{n['kept']['ci'][1]:.2f}]." if n['kept']['ratio'] is not None else '')]
            if n['cost']:
                lines.append('Seconds of one playout: ' +
                             ', '.join(f'{k} {v:.2f}' for k, v in n['cost'].items()) + '.')
    if 'kept' in out:
        k = out['kept']
        text = 'no gain to keep' if k['ratio'] is None else \
            f"{k['ratio']:.2f} [{k['ci'][0]:.2f}, {k['ci'][1]:.2f}]"
        lines += ['', f"Share of the gain that the network keeps, {' and '.join(k['kinds'])}: {text}."]
    if 'quality' in out:
        lines += ['', '## How well the network reads a board', '', 'Log loss on maps it has not seen. `even` gives '
                  'every living seat the same chance, and `nobody` its share of these games.', '',
                  '| rounds after | positions | even | network |', '|---|---|---|---|']
        for mark, q in out['quality'].items():
            lines.append(f"| {mark} | {q['n']} | {q['even']:.3f} | {q['network']:.3f} |")
    text = '\n'.join(lines) + '\n'
    (run / 'report.md').write_text(text, encoding='utf8')
    return text


def report(args):
    run = folder(args)
    if not (run / 'plan.json').exists():
        raise ValueError(f'No run {args.run}')
    out = summarize(run)
    league.write_json(run / 'summary.json', out)
    print(write_report(run, out), flush=True)
    print(run / 'report.md')
    return 0


# --- The network --------------------------------------------------------------------------------------------------

def positions(run, items, fields):
    """The recorded boards of the given states: (index of the state, playout, rounds after, ms, board, seats)."""
    head, g, f = len(fields['mark']), len(fields['board']), len(fields['seat'])
    parts = []
    for i, s in enumerate(items):
        raw = np.frombuffer(gzip.decompress((run / 'positions' / f"{s['name']}.bin.gz").read_bytes()), '<f4')
        rows = raw.reshape(s['records'], s['width'])
        if s['width'] != head + g + f * s['players']:
            raise ValueError(f"{s['name']}: the positions do not have the fields of this worker")
        rows = rows[rows[:, 0] >= 0]
        seats = np.zeros((len(rows), value.SEATS, f), np.float32)
        seats[:, :s['players']] = rows[:, head + g:].reshape(len(rows), s['players'], f)
        parts.append((np.full(len(rows), i), rows[:, 0].astype(int), rows[:, 1].astype(int), rows[:, 2],
                      rows[:, head:head + g], seats))
    return [np.concatenate(x) for x in zip(*parts)]


def train_value(args):
    run = folder(args)
    plan = settle(run, args)
    items, began = states(run), time.time()
    maps = sorted({s['j'] for s in items})
    if len(maps) < 2 * FOLDS:
        raise ValueError(f'Only {len(maps)} maps have a result. Run `measure` first.')
    fields = league.read_json(run / 'fields.json') if (run / 'fields.json').exists() else None
    if not fields:
        pool = open_pool(run, args, 1)
        try:
            fields = {k: pool.info[k + 'Fields'] for k in ('board', 'seat', 'mark', 'play')}
        finally:
            pool.close()
        league.write_json(run / 'fields.json', fields)
    of, play, after, ms, board, seats = positions(run, items, fields)
    winner = np.array([-1 if items[i]['plays'][p][4] is None else items[i]['plays'][p][4] for i, p in zip(of, play)])
    fold_of = dict(zip(np.random.default_rng([plan['seed'], 9]).permutation(maps).tolist(),
                       (i % FOLDS for i in range(len(maps)))))
    fold = np.array([fold_of[items[i]['j']] for i in of])
    say(run, f'value: {len(of)} positions of {len(items)} states on {len(maps)} maps')
    data = value.prepare(board, seats, winner, of, fields)
    chance, chosen = value.out_of_sample(data, fold, FOLDS, seed=plan['seed'],
                                         log=lambda t: say(run, 'value: ' + t), **FIT)
    mine = chance[np.arange(len(of)), [items[i]['seat'] for i in of]]
    # The score of a playout at a mark: the network's chance of the seat, or the result if the game was over for it.
    at = {(int(i), int(p), int(h)): (float(v), float(t)) for i, p, h, v, t in zip(of, play, after, mine, ms)}
    scores, picks, cost = {}, {}, {k: {} for k in KINDS}
    for i, s in enumerate(items):
        scores[s['name']], picks[s['name']] = {}, {}
        usual = s['options'].index(s['usual'])
        for h in plan['marks']:
            table = np.zeros(s['won'].shape)
            for p, x in enumerate(s['plays']):
                if x[STAGE] == 1:
                    v, t = at.get((i, p, h), (float(x[WIN]), float(x[9])))
                    table[x[OPTION], x[SALT]] = v
                    cost[s['kind']].setdefault(str(h), []).append(t)
                    if h == plan['marks'][0]:
                        cost[s['kind']].setdefault('end', []).append(x[9])
            mean = table.mean(1)
            scores[s['name']][str(h)] = np.round(table, 4).tolist()
            picks[s['name']][str(h)] = s['options'][usual if mean[usual] == mean.max() else int(mean.argmax())]
    quality = {str(h): value.quality(data, chance, after == h) for h in plan['marks'] if np.any(after == h)}
    marks = [str(h) for h in plan['marks']]
    league.write_json(run / 'value.json', dict(
        time=datetime.now().isoformat(), seconds=time.time() - began, positions=len(of), states=len(items),
        marks=marks, quality=quality, folds=chosen, picks=picks, scores=scores,
        cost={k: {h: float(np.mean(row[h])) / 1000 for h in [*marks, 'end']} for k, row in cost.items() if row}))
    say(run, f'value: done in {time.time() - began:.0f} s')
    return 0


def verify(args):
    """Fresh dice for the options that the network picks and that `measure` had no reason to compare."""
    run = folder(args)
    plan = settle(run, args)
    if not (run / 'value.json').exists():
        raise ValueError('Run `value` first')
    path = run / 'verify.jsonl'
    repair(path)
    picks, todo = league.read_json(run / 'value.json')['picks'], []
    for s in states(run):
        option, usual = picks.get(s['name'], {}).get(str(plan['look'][s['kind']])), s['usual']
        if option is not None and gain(s['dice'], option, usual) is None:
            todo.append(dict(name=s['name'], request=dict(
                op='measure', kind=s['kind'], j=s['j'], seat=s['seat'], round=s['target'], first=[],
                second=salts(plan, s['name'], 2), also=[o for o in (option, usual) if o not in s['dice']])))
    if not todo:
        say(run, 'verify: nothing left to play')
        return 0
    pool, wrong = open_pool(run, args), 0
    say(run, f'verify: {len(todo)} states with {len(pool.nodes)} workers')
    names = {(t['request']['kind'], t['request']['j'], t['request']['seat'], t['request']['round']): t['name']
             for t in todo}
    def store(stats):
        name = names[stats['kind'], stats['j'], stats['seat'], stats['target']]
        league.append_json(path, dict(name=name, **{k: stats[k] for k in ('options', 'salts', 'plays', 'total')}))
        return False
    try:
        for t, (stats, error) in zip(todo, pool.run(todo, 'verify', enough=store)):
            if stats is None:
                wrong += 1
                league.append_json(run / 'errors.jsonl', dict(name=t['name'], error=str(error)[:4000],
                                                              time=datetime.now().isoformat()))
                say(run, f"{t['name']} failed: {str(error).splitlines()[0][:300]}")
    finally:
        pool.close()
    say(run, f'verify: done, {wrong} failed')
    return 1 if wrong else 0


# --- Shoal on new maps --------------------------------------------------------------------------------------------

def register(run, maps, tries=5):
    """Reserve the pages of these maps that the bank does not hold yet. No game is played."""
    bank = set(league.bank_maps())
    pages = sorted({j // 36 for j in maps if j not in bank}) if bank else []
    if not pages:
        return
    say(run, f'confirm: registering {len(pages)} new pages of maps, {pages[0]} to {pages[-1]}')
    command = [league.WORKER[0], '--input-type=module', '-e', ' '.join(REGISTER.split()), *map(str, pages)]
    for left in reversed(range(tries)):
        lines = []
        with subprocess.Popen(command, cwd=league.ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                              encoding='utf-8', errors='replace') as process:
            for line in process.stdout:
                lines.append(line.rstrip())
                if line.startswith('page '):
                    say(run, 'confirm: ' + lines[-1])
        if not process.returncode:
            return
        text = '\n'.join(lines[-40:])
        if 'already active' not in text or not left:
            raise RuntimeError('The new maps were not registered:\n' + text)
        # Another task of the archive is reserving a page. A page that is registered already is only checked again.
        say(run, 'confirm: another task holds the map bank, next try in a minute')
        time.sleep(60)


def unused(maps):
    """Stop when a map is also in one of the evaluation panels, which are younger than the bank's list of used maps."""
    seeds, terrain = set(), set()
    for name in ('inlet-ladder-arena-panel', 'inlet-lance-harbor-panel', 'rl/options-panel'):
        path = league.EVOLUTION / name / 'manifest.json'
        for m in league.read_json(path)['maps'] if path.exists() else []:
            seeds.add(m['config']['seed'])
            terrain.add(m['terrain'])
    for page in sorted({j // 36 for j in maps} & {j // 36 for j in league.bank_maps()}):
        for m in league.read_json(league.BANK / f'page-{page}.json')['manifest']['maps']:
            if m['config']['seed'] in seeds or m['terrain'] in terrain:
                raise RuntimeError(f'Page {page} holds a map that an earlier evaluation has used')


def confirm(args):
    """The published Shoal player on each seat in turn, v13.12 everywhere else, on maps from the confirmation pages."""
    run = folder(args)
    maps = league.ranges(args.confirm_maps or CONFIRM)
    path = run / 'confirm-shoal.jsonl'
    repair(path)
    register(run, maps)
    league.registered(maps)
    unused(maps)
    for _ in range(2):      # a map that failed is played once more
        have = {row['j'] for row in league.read_rows(path)}
        todo = [j for j in maps if j not in have]
        if not todo:
            break
        pool = open_pool(run, args)
        digest = pool.info.get('shoal')
        say(run, f'confirm: Shoal on {len(todo)} new maps with {len(pool.nodes)} workers')
        def store(stats):
            league.append_json(path, dict(stats, shoal=digest))
            return False
        try:
            for j, (stats, error) in zip(todo, pool.run([dict(request=dict(op='release', j=j)) for j in todo],
                                                        'confirm', enough=store)):
                if stats is None:
                    league.append_json(run / 'errors.jsonl', dict(name=f'confirm-{j}', error=str(error)[:4000],
                                                                  time=datetime.now().isoformat()))
                    say(run, f'confirm: map {j} failed: {str(error).splitlines()[0][:300]}')
        finally:
            pool.close()
    rows = [row for row in league.read_rows(path) if row['j'] in set(maps)]
    if len(rows) < len(maps):
        say(run, f'confirm: {len(maps) - len(rows)} maps are missing. Run it again. No result is shown before that.')
        return 1
    table, ledger, text = shoal_table(rows), league.HOME / 'confirm.jsonl', args.confirm_maps or CONFIRM
    league.write_json(run / 'confirm.json', dict(time=datetime.now().isoformat(), maps=text, table=table))
    if min(maps) >= league.CONFIRM_FROM:
        # Every look at the confirmation maps is kept, once per run and set of maps.
        if not any((row.get('run'), row.get('maps')) == (run.name, text) for row in league.read_rows(ledger)):
            league.append_json(ledger, dict(
                time=datetime.now().isoformat(), run=run.name, policy='Shoal', sha256=rows[0].get('shoal'), maps=text,
                dice=1, v1312={k: table[k] for k in ('n', 'wins', 'base', 'gains', 'drops', 'diff', 'diffCi')}))
    say(run, f"confirm: Shoal {table['wins']}/{table['n']}, v13.12 {table['base']}/{table['n']}, difference "
             f"{show(dict(diff=table['diff'], ci=table['diffCi']))} points, {table['same']} seats played the same game")
    return 0


# --- Before and after ---------------------------------------------------------------------------------------------

def throughput(games, reference):
    """Work done per second while every worker was busy, in seconds of the reference run.

    games: (name, start, end) of one speed test. reference: seconds of each game when the machine had the least to do.
    The time after the last game has started is left out, since by then some workers have nothing to do.
    """
    begin, stop = min(g[1] for g in games), max(g[1] for g in games)
    if stop <= begin:
        return 0.
    done = sum(reference[n] * (min(end, stop) - start) / max(1e-9, end - start)
               for n, start, end in games if start < stop)
    return done / (stop - begin)


def preflight(args):
    """Check that a playout branches off a real game without changing it, then find the best number of workers."""
    run = folder(args)
    plan, began = settle(run, args), time.time()
    maps = league.ranges(plan['maps'])
    out = dict(time=datetime.now().isoformat(), python=sys.version.split()[0], numpy=np.__version__,
               platform=platform.platform(), cpus=os.cpu_count(), memoryGb=league.memory_gb(), checks=[], speed=[])
    def check(name, ok, **more):
        out['checks'].append(dict(name=name, ok=bool(ok), **more))
        say(run, f"{'ok  ' if ok else 'FAIL'} {name} {json.dumps(more, default=league.plain)}")
    league.registered(maps)
    few = [c if c in maps else next(j for j in maps if j % 3 == c % 3) for c in CHECKS]
    start = min(4, max(1, args.workers or 4))
    # 1. The game worker of rounds 1 to 4 plays the reference: v13.12 on every seat with the dice of the map.
    pool = league.Pool(min(3, start), run / 'logs' / 'league', args.game_timeout)
    try:
        cfg = dict(league.CONFIG)
        seats = lambda j: ['v1312'] * (2 + j % 3)
        reference = {j: stats and stats['hash'] for j, (stats, _) in zip(few, pool.run(
            [dict(request=league.play_request(j, cfg['eval_seed'] + j, seats(j), None, cfg['cap'], cfg['prior']))
             for j in few], 'reference'))}
    finally:
        pool.close()
    stored = league.HOME / 'noise' / 'eval-control.json'
    old = league.read_json(stored) if stored.exists() else {}
    known = {j: old[f"{j}/{cfg['eval_seed']}"]['hash'] for j in few if f"{j}/{cfg['eval_seed']}" in old}
    if known:
        check('the engine plays the games of round 3', all(reference[j] == h for j, h in known.items()),
              maps=list(known))
    pool = open_pool(run, args, start)
    try:
        out['node'] = pool.info.get('node')
        league.write_json(run / 'fields.json', {k: pool.info[k + 'Fields'] for k in ('board', 'seat', 'mark', 'play')})
        # 2. A playout from the start with the usual controller, and one that branches off in the middle.
        for j, (stats, error) in zip(few, pool.run([dict(request=dict(op='game', j=j, seat=1, arm='base', salt=0))
                                                    for j in few], 'parity')):
            check(f'map {j}: a playout from the start repeats the game', stats and stats['hash'] == reference[j],
                  error=error)
        # A seat can be out before round 10, so two seats are tried there.
        tasks = [dict(j=j, request=dict(op='measure', kind='middle', j=j, seat=seat, round=r, first=[0, 77 + j, 0],
                                        second=[], marks=plan['marks']))
                 for j, r, seat in ((few[0], 10, 0), (few[0], 10, 1), (few[1], 10, 0), (few[1], 10, 1), (few[2], 5, 0))]
        found = {j: [] for j in few}
        for t, (stats, error) in zip(tasks, pool.run(tasks, 'branches')):
            if error:
                check(f"map {t['j']}: branches", False, error=error)
            elif not stats.get('skipped'):
                found[t['j']].append(stats)
        for j, games in found.items():
            hashes = lambda s, option: [p[8] for p in s['plays'] if s['options'][p[OPTION]] == option]
            same = [hashes(s, s['usual']) for s in games]
            check(f'map {j}: the usual plan in the middle repeats the game, before and after other playouts',
                  same and reference[j] and all(h[0] == h[2] == reference[j][:16] for h in same), states=len(games))
            check(f'map {j}: every option repeats itself, and other dice change the game',
                  games and all(h[0] == h[2] for s in games for h in [hashes(s, o) for o in s['options']]) and
                  any(h[0] != h[1] for h in same), options=[len(s['options']) for s in games])
        # 3. The published dispatcher, and the route of the archive that it names.
        some = maps[:12]
        first = pool.run([dict(request=dict(op='game', j=j, seat=0, arm='shoal', salt=0)) for j in some], 'Shoal')
        named = [(j, s) for j, (s, _) in zip(some, first) if s and s['shoal'] != 'base']
        again = pool.run([dict(request=dict(op='game', j=j, seat=0, arm=s['shoal'], salt=0)) for j, s in named],
                         'routes')
        check('a named route plays the game of the published Shoal player', named and all(s for s, _ in first) and
              all(b and a['hash'] == b['hash'] for (_, a), (b, _) in zip(named, again)), games=len(named),
              errors=[e for _, e in first + again if e][:2])
    finally:
        pool.close()
    if all(c['ok'] for c in out['checks']):
        speed_test(run, args, maps, out)
    out['ok'] = all(c['ok'] for c in out['checks'])
    out['seconds'] = time.time() - began
    league.write_json(run / 'preflight.json', out)
    say(run, f"preflight {'passed' if out['ok'] else 'FAILED'}: {run / 'preflight.json'}")
    return 0 if out['ok'] else 1


def speed_test(run, args, maps, out):
    """The same games with 4, 6 and 8 workers. More workers help until they wait for each other."""
    tasks = [dict(request=dict(op='game', j=j, seat=0, arm='base', salt=1 + 7919 * j)) for j in maps[:args.speed_games]]
    tests = []
    for workers in league.ranges(args.speed.replace(' ', '')):
        pool, games = open_pool(run, args, workers), []
        def store(stats):
            end = time.time()
            games.append((stats['j'], end - stats['total'] / 1000, end, stats['rss']))
            return False
        began = time.time()
        try:
            results = pool.run(tasks, f'speed {workers}', enough=store)
        finally:
            pool.close()
        wrong = sum(s is None for s, _ in results)
        tests.append(dict(workers=workers, games=games, seconds=time.time() - began, failed=wrong,
                          rssMb=max((g[3] for g in games), default=0), freeGb=league.memory_gb(free=True)))
    reference = {}
    for t in tests:
        for name, start, end, _ in t['games']:
            reference[name] = min(reference.get(name, np.inf), end - start)
    for t in tests:
        t['speed'] = throughput([g[:3] for g in t.pop('games')], reference)
        out['speed'].append(t)
        say(run, f"speed {json.dumps(t, default=league.plain)}")
    # The smallest number that comes within 5% of the best and leaves the machine 3 GB.
    fits = [t for t in tests if t['freeGb'] is None or t['freeGb'] > 3] or tests[:1]
    out['workers'] = min(t['workers'] for t in fits if t['speed'] >= .95 * max(t['speed'] for t in fits))
    each = float(np.mean(list(reference.values())))
    out['secondsPerGame'] = each
    games = sum(COUNTS[k] * GAMES[k] for k in KINDS) + 1100 + 4000     # and those of confirm and verify
    out['hours'] = games * each / max(1e-9, next(t['speed'] for t in tests if t['workers'] == out['workers'])) / 3600
    say(run, f"use --workers {out['workers']}: about {out['hours']:.0f} hours for `all`")


def everything(args):
    """All steps in order, after a preflight that passed. A step that fails does not stop the later ones."""
    run, wrong = folder(args), []
    checked = run / 'preflight.json'
    if not checked.exists() or not league.read_json(checked).get('ok'):
        say(run, f"all: {'the preflight FAILED' if checked.exists() else 'no preflight yet'}. Nothing was started. "
                 f'Run `preflight --run {run.name}` first.')
        return 1
    for name, step in (('confirm', confirm), ('measure', measure), ('value', train_value), ('verify', verify),
                       ('report', report), ('bundle', bundle)):
        try:
            if step(args):
                wrong.append(name)
        except KeyboardInterrupt:
            raise
        except Exception as error:
            wrong.append(name)
            say(run, f'{name} FAILED: {type(error).__name__}: {error}')
            traceback.print_exc()
    say(run, 'all steps done' if not wrong else f"finished with problems in: {', '.join(wrong)}")
    return 1 if wrong else 0


def bundle(args):
    """One zip with everything a reviewer needs. With --positions 0 it leaves out the recorded boards."""
    run = folder(args)
    target = run / f"round5-{run.name}-{datetime.now().strftime('%Y%m%d-%H%M%S')}.zip"
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('environment.json', league.dumps(league.environment([run.name])))
        z.writestr('code.diff', league.shell('git', 'diff', 'HEAD', '--', 'scripts', 'tests'))
        for file in ('plan.json', 'fields.json', 'preflight.json', 'states.jsonl', 'verify.jsonl',
                     'confirm-shoal.jsonl', 'confirm.json', 'value.json', 'summary.json', 'report.md', 'errors.jsonl',
                     'log.txt'):
            if (run / file).exists():
                z.write(run / file, file)
        if (league.HOME / 'confirm.jsonl').exists():
            z.write(league.HOME / 'confirm.jsonl', 'confirm-ledger.jsonl')
        for log in sorted((run / 'logs').rglob('worker-*.log')):
            if log.stat().st_size:
                z.writestr(log.relative_to(run).as_posix(), league.tail(log, 120))
        if args.positions:
            for file in sorted((run / 'positions').glob('*.bin.gz')):
                z.write(file, f'positions/{file.name}', zipfile.ZIP_STORED)
    say(run, f'bundle: {target} ({target.stat().st_size / 1e6:.1f} MB)')
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter,
                                     allow_abbrev=False)
    sub = parser.add_subparsers(dest='command', required=True)
    steps = dict(preflight=preflight, confirm=confirm, measure=measure, value=train_value, verify=verify, report=report,
                 bundle=bundle, all=everything)
    for name, call in steps.items():
        p = sub.add_parser(name, help=(call.__doc__ or name).splitlines()[0], allow_abbrev=False)
        p.add_argument('--run', default='r5', help=f'folder of the results under {league.HOME}')
        p.add_argument('--workers', type=int, default=0, help='Node processes, default the advice of the preflight')
        p.add_argument('--game_timeout', type=float, default=10800, help='seconds before a request is abandoned')
        if name in ('preflight', 'measure', 'value', 'verify', 'all'):
            p.add_argument('--maps', default=None, help=f"maps of the measurement, default {PLAN['maps']}")
            p.add_argument('--first', type=int, default=None,
                           help=f"dice streams for the pick, default {PLAN['first']}")
            p.add_argument('--second', type=int, default=None,
                           help=f"dice streams for the comparison, default {PLAN['second']}")
        if name in ('measure', 'all'):
            for kind in KINDS:
                p.add_argument('--' + kind, type=int, default=COUNTS[kind], help=f'states, default {COUNTS[kind]}')
            p.add_argument('--hours', type=float, default=0., help='start no further state after this many hours')
        if name in ('confirm', 'all'):
            p.add_argument('--confirm_maps', default='', help=f'maps for Shoal, default {CONFIRM}')
        if name in ('bundle', 'all'):
            p.add_argument('--positions', type=int, default=1, help='0 leaves the recorded boards out')
        if name == 'preflight':
            p.add_argument('--speed', default='4,6,8', help='numbers of workers to compare')
            p.add_argument('--speed_games', type=int, default=48, help='games of one speed test')
        p.set_defaults(call=call)
    args = parser.parse_args(argv)
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(errors='replace')    # a letter that the console does not know must not end a long run
    if args.command in ('report', 'bundle'):
        return args.call(args)          # these only read the results, also while another command adds to them
    with alone(folder(args)):
        return args.call(args)


if __name__ == '__main__':
    sys.exit(main())
