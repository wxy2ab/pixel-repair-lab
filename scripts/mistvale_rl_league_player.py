"""Round 6 of the league: the playouts of round 5 as a player that could really play.

  python scripts/mistvale_rl_league_player.py preflight
  python scripts/mistvale_rl_league_player.py all

`all` runs these steps in order. Each can also be run alone, and each goes on where it was stopped:

  value     the value network once more, from the boards of round 5, written for the game workers
  trial     the main step: seats on 360 new maps think their openings through, then play the real game
  middle    changes of plan in the middle of a game, on boards whose hidden part is guessed
  fast      openings thought through with a faster controller
  verify    fresh dice for the options that `middle` and `fast` would choose
  report    the four readings, in report.md
  bundle    one zip for the reviewer

The playouts of round 5 knew the seed of the match, in the middle of a game also the hidden armies, and they were
played to the end. Here a playout knows what the seat could know. It stops after a few rounds, and the network says how
the seat stands. `trial` compares the choice with the opening of Shoal in real games on maps that nothing was trained
on. `middle` and `fast` use the states of round 5, whose real games are there already. They are valued by networks that
never saw a game of the same map.

The readings and their lines were fixed before the first game, see
training/mistvale/evolution/INLET-RL-LEAGUE-ROUND6.md. Every rival is v13.12, and the playouts expect just that.
"""
import argparse
from datetime import datetime
import gzip
import base64
import hashlib
import json
import os
from pathlib import Path
import platform
import sys
import time
import traceback
import zipfile

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mistvale_rl_league as league
import mistvale_rl_league_playouts as playouts
import mistvale_rl_league_value as value
from mistvale_rl_league_playouts import alone, folder, gain, interval, kept, percent, repair, say, show

WORKER = [*league.WORKER[:-1], 'scripts/mistvale-rl-league-player-worker.mjs']
# The plan of the round. A run keeps the one it started with.
#   source  the run of round 5 whose boards and real games are used
#   maps    ten pages of new maps for the trial
#   look    rounds after which the network values a playout of an opening
#   first   dice streams for every opening, second: those that only the `keep` best openings get too
#   bonus   head start for the opening of Shoal, in win rate
#   score   dice of the real games
#   boards  guessed boards per change of plan, each from at most `tries` rehearsals, valued `reach` rounds later
#   dice    dice streams of the fast playouts
PLAN = dict(seed=20261223, source='r5', maps='32760-33119', look=16, first=4, second=4, keep=4, bonus=.05, score=8,
            boards=8, tries=3, reach=10, steps=[5, 6, 8, 10], dice=8, marks=[8, 12, 16, 20])
COUNTS = dict(trial=360, middle=240, fast=200)
# The lines, in win rate per seat. `kept`: share of the gain of ordinary playouts that the fast ones must keep.
LINES = dict(player=.03, kept=.5)
WAYS = ('all', 'mixed')     # of the fast playouts, the cheapest first
PORT = 1e-4                 # largest difference between the network in Python and in JavaScript
OPTION, DICE, HOW, CHANCE, AT, HASH, MS = range(7)      # the columns of a playout
FOLDS = playouts.FOLDS


def settle(run, args):
    """The plan of the run: stored by the first command, then kept."""
    path = run / 'plan.json'
    given = {k: getattr(args, k) for k in ('source', 'maps') if getattr(args, k, None)}
    plan = league.read_json(path) if path.exists() else {**PLAN, **given}
    changed = sorted(k for k, v in given.items() if plan[k] != v)
    if changed:
        raise ValueError(f'Run {run.name} was started with another {" and ".join(changed)}. Use a new --run.')
    if min(league.ranges(plan['maps'])) < league.CONFIRM_FROM:
        raise ValueError(f'The trial needs maps that nothing was trained on, from {league.CONFIRM_FROM} on')
    if not path.exists():
        league.write_json(path, plan)
    return plan


def source_of(plan):
    """The folder of round 5. Its boards stay on the training machine, and they are in the bundle of round 5 too."""
    run = league.HOME / plan['source']
    need = ('states.jsonl', 'verify.jsonl', 'fields.json', 'plan.json', 'value.json', 'positions')
    gone = [name for name in need if not (run / name).exists()]
    if gone:
        raise ValueError(f'{run} lacks {", ".join(gone)}. Unpack the bundle of round 5 there, or name its run with '
                         '--source.')
    return run


def open_pool(run, args, workers=None):
    command = json.loads(os.environ.get('MISTVALE_PLAYER_WORKER', 'null')) or WORKER
    stored = run / 'preflight.json'
    advised = league.read_json(stored).get('workers') if stored.exists() else None
    pool = league.Pool(workers or args.workers or advised or max(1, min(4, (os.cpu_count() or 2) - 1)), run / 'logs',
                       args.game_timeout, command, recycle_mb=1500)
    if pool.info.get('player') != 1:
        pool.close()
        raise RuntimeError(f'Not a worker of round 6: {pool.info}')
    return pool


def words(plan, name, use, count):
    """Dice streams that belong to a state and to one use of it."""
    word = lambda d: hashlib.sha256(f"{plan['seed']}/{name}/{use}/{d}".encode()).digest()
    return [int.from_bytes(word(d)[:4], 'little') or 1 for d in range(count)]


def rows_of(run, kind):
    return playouts.rows_of(run, f'{kind}.jsonl')


def work(run, args, kind, states, request, pool=open_pool, tidy=lambda stats: stats, again=False):
    """Give the workers every state that has no row in <kind>.jsonl yet. With `again` every given state is played.

    Returns 1 when states failed, also after a second try. A step that ran out of time is not a failure.
    """
    path, began, spent, failed = run / f'{kind}.jsonl', time.time(), [], {}
    repair(path)
    rows = {} if again else rows_of(run, kind)
    done = len(states) - len([s for s in states if s['name'] not in rows])
    names = {(s['j'], s['seat'], s.get('target', 1)): s['name'] for s in states}
    todo = lambda: [s for s in states if s['name'] not in rows and failed.get(s['name'], 0) < 2]
    late = lambda: args.deadline is not None and time.time() > args.deadline
    if not todo():
        say(run, f'{kind}: every state has been played')
        return 0
    if late():
        say(run, f'{kind}: not started, the time is up. {len(todo())} states are left.')
        return 0
    (run / 'boards').mkdir(exist_ok=True)
    workers = pool(run, args)
    say(run, f'{kind}: {len(todo())} of {len(states)} states with {len(workers.nodes)} workers')
    def store(stats):
        # One call at a time: the pool holds its lock. The boards first, so that a row always has them.
        name = names[stats['j'], stats['seat'], stats.get('target', 1)]
        stats = tidy(stats)
        for part, data in stats.pop('data', {}).items():
            (run / 'boards' / f'{name}.{part}.bin.gz').write_bytes(base64.b64decode(data))
        rows[name] = dict(name=name, **stats)
        league.append_json(path, rows[name])
        spent.append(stats['total'] / 1000)
        have = sum(s['name'] in rows for s in states)
        hours = (len(states) - have) * float(np.mean(spent)) / len(workers.nodes) / 3600
        say(run, f'{kind} {have}/{len(states)}, {sum(failed.values())} failed, {(time.time() - began) / 3600:.1f} h, '
                 f'about {hours:.1f} h left')
        return late()
    try:
        while todo() and not late():
            part = todo()
            for state, (stats, error) in zip(part, workers.run([dict(request=request(s)) for s in part], kind,
                                                               enough=store)):
                if stats is not None and state['name'] not in rows:
                    store(stats)        # it was under way when the time was up
                elif stats is None and error != league.SKIPPED:
                    failed[state['name']] = failed.get(state['name'], 0) + 1
                    league.append_json(run / 'errors.jsonl', dict(name=state['name'], error=str(error)[:4000],
                                                                  time=datetime.now().isoformat()))
                    say(run, f"{state['name']} failed: {str(error).splitlines()[0][:300]}")
            if sum(failed.values()) > max(8, .05 * len(rows)):
                say(run, f'{kind}: too many failures, see {run / "errors.jsonl"}')
                return 1
    finally:
        workers.close()
    gone = [s['name'] for s in states if s['name'] not in rows]
    if todo():
        say(run, f'{kind}: stopped with {len(todo())} states left. Run it again to go on.')
    else:
        say(run, f'{kind}: done, {len(states) - len(gone) - done} new states' +
            (f', {len(gone)} failed twice. The later steps go on without them.' if gone else ''))
    return int(any(failed.get(name, 0) > 1 for name in gone))


# --- The network --------------------------------------------------------------------------------------------------

def train_value(args):
    """The networks of round 5 once more, this time kept: one team per fold of maps, and one from all maps."""
    run = folder(args)
    plan = settle(run, args)
    source, target, began = source_of(plan), run / 'networks', time.time()
    if (run / 'value.json').exists():
        networks(run)
        say(run, 'value: the networks are there')
        return 0
    old, fields = league.read_json(source / 'plan.json'), league.read_json(source / 'fields.json')
    items = playouts.states(source)
    of, play, after, _, board, seats = playouts.positions(source, items, fields)
    winner = np.array([-1 if items[i]['plays'][p][4] is None else items[i]['plays'][p][4] for i, p in zip(of, play)])
    # The folds and the seed of round 5, so that the networks of the folds are the same as there.
    maps = sorted({s['j'] for s in items})
    fold_of = dict(zip(np.random.default_rng([old['seed'], 9]).permutation(maps).tolist(),
                       (i % FOLDS for i in range(len(maps)))))
    fold = np.array([fold_of[items[i]['j']] for i in of])
    say(run, f'value: {len(of)} positions of {len(items)} states on {len(maps)} maps')
    data, files = value.prepare(board, seats, winner, of, fields), {}
    target.mkdir(exist_ok=True)
    def keep(name, team):
        path = target / f'{name}.json'
        league.write_json(path, value.export(team, fields, data['names'], source=plan['source'], fold=name))
        files[name] = dict(file=path.relative_to(run).as_posix(),
                           sha256=hashlib.sha256(path.read_bytes()).hexdigest())
    log = lambda text: say(run, 'value: ' + text)
    chance, chosen = value.out_of_sample(data, fold, FOLDS, seed=old['seed'], log=log, **playouts.FIT,
                                         keep=lambda f, team: keep(f'fold-{f}', team))
    team = value.committee(data, fold, FOLDS, FOLDS, seed=old['seed'], **playouts.FIT)
    keep('all', team)
    chosen.append(team['chosen'])
    log(f"from all maps: hidden {team['chosen']['hidden']}")
    # Both languages must read a board alike, or the workers would choose something that the tables do not show.
    some = np.random.default_rng(plan['seed']).permutation(len(of))[:400]
    port = compare(run, args, files, board[some], seats[some])
    quality = {str(h): value.quality(data, chance, after == h) for h in old['marks'] if np.any(after == h)}
    log('largest difference between Python and JavaScript ' + ', '.join(f'{k} {v:.1e}' for k, v in port.items()))
    if max(port.values()) > PORT:
        return 1
    league.write_json(run / 'value.json', dict(
        time=datetime.now().isoformat(), seconds=time.time() - began, positions=len(of), states=len(items),
        networks=files, folds=chosen, foldOf={str(j): f for j, f in fold_of.items()}, quality=quality, port=port))
    log(f'done in {time.time() - began:.0f} s')
    return 0


def compare(run, args, files, board, seats):
    """Largest difference between the chances that Python and the worker read from the same boards."""
    players = board[:, 3].astype(int)
    rows = [[*b.tolist(), *s[:p].reshape(-1).tolist()] for b, s, p in zip(board, seats, players)]
    pool, out = open_pool(run, args, 1), {}
    try:
        tasks = [dict(request=dict(op='read', value=dict(path=str(run / f['file']), sha256=f['sha256']), rows=rows))
                 for f in files.values()]
        for (name, f), (stats, error) in zip(files.items(), pool.run(tasks, 'read')):
            if error:
                raise RuntimeError(f'The worker cannot read {name}: {error}')
            mine = value.judge(league.read_json(run / f['file']), board, seats)
            theirs = np.zeros_like(mine)
            for i, q in enumerate(stats['chances']):
                theirs[i, :len(q) - 1], theirs[i, value.NOBODY] = q[:-1], q[-1]
            out[name] = float(np.abs(mine - theirs).max())
    finally:
        pool.close()
    return out


LOADED = {}


def networks(run):
    """The networks of the run by name, as the workers expect them. A changed file is refused."""
    path = run / 'value.json'
    if not path.exists():
        raise ValueError('Run `value` first')
    out = {name: dict(path=str(run / f['file']), sha256=f['sha256'])
           for name, f in league.read_json(path)['networks'].items()}
    for f in out.values():
        if f['sha256'] not in LOADED:
            data = Path(f['path']).read_bytes()
            if hashlib.sha256(data).hexdigest() != f['sha256']:
                raise ValueError(f"{f['path']} is not the network that this run has trained")
            LOADED[f['sha256']] = json.loads(data)
    return out


def boards(run, row, part):
    """The recorded boards of one part of a row: (playout, rounds after, ms), the board fields and the seats."""
    fields = league.read_json(run / 'fields.json')
    head, g, f = (len(fields[k]) for k in ('mark', 'board', 'seat'))
    path = run / 'boards' / f"{row['name']}.{part}.bin.gz"
    data = path.read_bytes()
    rows = np.frombuffer(gzip.decompress(data) if data else b'', '<f4').reshape(-1, row['width'])
    if row['width'] != head + g + f * row['players']:
        raise ValueError(f"{path.name}: other fields than this worker records")
    seats = np.zeros((len(rows), value.SEATS, f), np.float32)
    seats[:, :row['players']] = rows[:, head + g:].reshape(len(rows), row['players'], f)
    return rows[:, :head], rows[:, head:head + g], seats


def valued(run, row, part, name):
    """The chance of the seat on every recorded board, by the named network."""
    head, board, seats = boards(run, row, part)
    chance = value.judge(LOADED[networks(run)[name]['sha256']], board, seats)[:, row['seat']] if len(head) else []
    return head, np.asarray(chance, float)


# --- The steps that play ------------------------------------------------------------------------------------------

def seats(plan):
    """Every seat of the new maps in the fair order of round 5: any first part is a sample of all seats."""
    return [dict(name=f"trial-{s['j']}-{s['seat']}", j=s['j'], seat=s['seat'])
            for s in playouts.order(plan, 'opening')]


def trial(args):
    """Seats on new maps think their openings through, then play the real game with their picks."""
    run = folder(args)
    plan = settle(run, args)
    maps, network, ledger = league.ranges(plan['maps']), networks(run)['all'], league.HOME / 'confirm.jsonl'
    for row in league.read_rows(ledger):
        if row.get('run') != run.name and set(maps) & set(league.ranges(row.get('maps') or '')):
            raise ValueError(f"Run {row.get('run')} has looked at some of the maps {plan['maps']} before")
    playouts.register(run, maps)
    league.registered(maps)
    playouts.unused(maps)
    states = seats(plan)[:args.trial]
    code = work(run, args, 'trial', states, lambda s: thinking(plan, s, network))
    rows = [r for r in rows_of(run, 'trial').values() if r['name'] in {s['name'] for s in states}]
    wrong = sum(decide(plan, r) != chosen(r) for r in rows)
    if wrong:
        say(run, f'trial: {wrong} rows hold other picks than their playouts say')
        return 1
    # Every look at the confirmation maps is kept. A trial that was stopped adds a row again once it has more games.
    games = [(r['j'], won[r['picks']['archived']], won['base']) for r in rows for won in dice_of(r)]
    if len(games) > max((row['v1312']['n'] for row in league.read_rows(ledger)
                         if (row.get('run'), row.get('maps')) == (run.name, plan['maps'])), default=0):
        stat = league.paired(games)
        league.append_json(ledger, dict(
            time=datetime.now().isoformat(), run=run.name, policy='playouts over the archived openings',
            sha256=network['sha256'], maps=plan['maps'], dice=plan['score'],
            v1312=dict(n=len(games), wins=sum(a for _, a, _ in games), base=sum(b for *_, b in games),
                       gains=sum(a > b for _, a, b in games), drops=sum(a < b for _, a, b in games),
                       diff=stat['diff'], diffCi=stat['ci'])))
    return code


def thinking(plan, s, network):
    use = lambda what: words(plan, s['name'], what, plan[what])
    return dict(op='trial', j=s['j'], seat=s['seat'], value=network, look=plan['look'], first=use('first'),
                second=use('second'), keep=plan['keep'], bonus=plan['bonus'], score=use('score'),
                marks=[plan['look']])


def middle(args):
    """The changes of plan of round 5 once more, on boards whose hidden part is guessed."""
    run = folder(args)
    plan = settle(run, args)
    states = [dict(name=s['name'], j=s['j'], seat=s['seat'], target=s['target'])
              for s in playouts.states(source_of(plan)) if s['kind'] == 'middle'][:args.middle]
    return work(run, args, 'middle', states, lambda s: dict(
        op='middle', j=s['j'], seat=s['seat'], round=s['target'], marks=plan['steps'],
        dice=words(plan, s['name'], 'dice', plan['boards']),
        worlds=[words(plan, f"{s['name']}/{b}", 'world', plan['tries']) for b in range(plan['boards'])]))


def fast(args):
    """The openings of round 5 once more, thought through with a faster controller."""
    run = folder(args)
    plan = settle(run, args)
    states = [dict(name=s['name'], j=s['j'], seat=s['seat'])
              for s in playouts.states(source_of(plan)) if s['kind'] == 'opening'][:args.fast]
    return work(run, args, 'fast', states, lambda s: dict(
        op='fast', j=s['j'], seat=s['seat'], marks=plan['marks'], ways=list(WAYS),
        streams=words(plan, s['name'], 'fast', plan['dice'])))


# --- What the playouts say ----------------------------------------------------------------------------------------

def chosen(row):
    return dict(finalists=row['finalists'], picks=row['picks'])


def decide(plan, row):
    """The finalists and the picks of a row of the trial once more, from its stored playouts.

    The same rules as choose() in scripts/mistvale-rl-league-choice.mjs.
    """
    options, usual, found = row['options'], row['usual'], {}
    for p in row['thought']:
        found.setdefault(options[p[OPTION]], {})[p[DICE]] = p
    def ranked(names, dice):
        def worth(o):
            total = 0.      # not sum(): since Python 3.12 it rounds otherwise than a plain addition
            for d in range(dice):
                total += found[o][d][CHANCE]
            return total / dice + (plan['bonus'] if o == usual else 0)
        return sorted(names, key=lambda o: (-worth(o), o != usual))     # a tie keeps the order of the names
    def best(names):
        seen, out = set(), []
        for o in ranked(names, plan['first']):
            games = tuple(found[o][d][HASH] for d in range(plan['first']))
            if games not in seen:
                seen.add(games)
                out.append(o)
        return out[:plan['keep']]
    both, archived = plan['first'] + plan['second'], options[:row['archived']]
    finalists = dict(archived=best(archived), wide=best(options))
    whole = [o for o in options if len(found[o]) == both]
    return dict(finalists=finalists, picks=dict(archived=ranked(finalists['archived'], both)[0],
                                                wide=ranked(whole, both)[0]))


def dice_of(row):
    """The real games of a row of the trial: one dictionary per dice stream, option -> won."""
    out = [{} for _ in row['score']]
    for p in row['played']:
        out[p[DICE]][row['options'][p[OPTION]]] = p[CHANCE]
    return out


def tables(row, plays, head, chance, marks):
    """What every playout of a state is worth at each mark, option by dice. A game that was over has its result."""
    seen = {(int(p), int(h)): c for (p, h, _), c in zip(head, chance)}
    out = {h: np.full((len(row['options']), 1 + max(p[DICE] for p in plays)), np.nan) for h in marks}
    for i, p in enumerate(plays):
        for h in marks:
            out[h][p[OPTION], p[DICE]] = seen[i, h] if (i, h) in seen else p[CHANCE]
    if any(np.isnan(t).any() for t in out.values()):
        raise ValueError(f"{row['name']}: a playout has neither a board nor a result")
    return out


def pick(table, row, bonus=0.):
    """The option with the best mean. The usual choice gets a bonus and wins a tie."""
    worth, usual = table.mean(1), row['options'].index(row['usual'])
    worth[usual] += bonus
    return row['usual'] if worth[usual] == worth.max() else row['options'][int(worth.argmax())]


class Choices:
    """The picks of `middle` and `fast` at the states of round 5, and the real games that judge them."""

    def __init__(self, run):
        self.run, self.plan = run, league.read_json(run / 'plan.json')
        source = source_of(self.plan)
        self.items = {s['name']: s for s in playouts.states(source)}
        self.scores = league.read_json(source / 'value.json')['scores']
        self.fold = league.read_json(run / 'value.json')['foldOf'] if (run / 'value.json').exists() else {}
        for row in league.read_rows(run / 'verify.jsonl'):
            for option, dice in playouts.fresh(row).items():
                self.items[row['name']]['dice'].setdefault(option, {}).update(dice)
        self.rows = dict(middle=list(rows_of(run, 'middle').values()), fast=list(rows_of(run, 'fast').values()))
        for row in (r for rows in self.rows.values() for r in rows):
            s = self.items[row['name']]
            if (s['options'], s['usual'], s['round']) != (row['options'], row['usual'], row.get('round', 1)):
                raise ValueError(f"{row['name']}: other options than in round 5")

    def ordinary(self, row, mark, bonus):
        """The pick by the playouts of round 5, stopped at the same mark and valued by the same networks."""
        return pick(np.array(self.scores[row['name']][str(mark)]), row, bonus)

    def judged(self, row, part, plays, marks):
        head, chance = valued(self.run, row, part, f"fold-{self.fold[str(row['j'])]}")
        return tables(row, plays, head, chance, marks), head

    def later(self, row, option):
        """Gain over the usual choice on the dice that round 5 kept for the comparison. None if there are none."""
        return gain(self.items[row['name']]['dice'], option, row['usual'])

    def gain(self, row, option):
        """The same on all real games of the state. Only for a pick that the first dice of round 5 did not make."""
        s = self.items[row['name']]
        dice = {o: {**s['dice'].get(o, {}), **dict(zip(s['salts'][:s['first']], s['won'][i]))}
                for i, o in enumerate(s['options'])}
        return gain(dice, option, row['usual'])


def verify(args):
    """Fresh dice for the picks of `middle` and `fast`, and for those of the ordinary playouts at the same mark."""
    run = folder(args)
    plan = settle(run, args)
    all_, todo = Choices(run), []
    old = league.read_json(source_of(plan) / 'plan.json')
    for kind, rows in all_.rows.items():
        for row in rows:
            if kind == 'fast':
                names = [all_.ordinary(row, plan['look'], plan['bonus'])]
                for way in WAYS:
                    table, _ = all_.judged(row, way, row['ways'][way], [plan['look']])
                    names.append(pick(table[plan['look']], row, plan['bonus']))
            else:
                table, _ = all_.judged(row, 'guessed', row['plays'], [plan['reach']])
                names = [all_.ordinary(row, plan['reach'], 0.), pick(table[plan['reach']], row)]
            new = [o for o in dict.fromkeys(names) if all_.later(row, o) is None]
            if new:
                s = all_.items[row['name']]
                also = [o for o in dict.fromkeys([*new, row['usual']]) if o not in s['dice']]
                todo.append(dict(name=s['name'], kind=s['kind'], j=s['j'], seat=s['seat'], target=s['target'],
                                 also=also))
    if not todo:
        say(run, 'verify: nothing left to play')
        return 0
    return work(run, args, 'verify', todo, lambda s: dict(
        op='measure', kind=s['kind'], j=s['j'], seat=s['seat'], round=s['target'], first=[],
        second=playouts.salts(old, s['name'], 2), also=s['also']), pool=playouts.open_pool, again=True,
        tidy=lambda stats: {k: stats[k] for k in ('options', 'salts', 'plays', 'total')})


ARMS = dict(base=lambda r: 'base', shoal=lambda r: r['usual'], archived=lambda r: r['picks']['archived'],
            wide=lambda r: r['picks']['wide'])


def parts(rows):
    """All states, then the same by players, by what the seat can see and by the kind of match."""
    yield 'all', rows
    for p in (2, 3, 4):
        yield f'{p} players', [r for r in rows if r['players'] == p]
    for fog, name in (('off', 'no fog'), ('partial', 'part fog'), ('all', 'full fog')):
        yield name, [r for r in rows if r['fog'] == fog]
    for name in sorted({r['group'].rsplit('/', 1)[0] for r in rows}):
        yield name, [r for r in rows if r['group'].rsplit('/', 1)[0] == name]


def trial_tables(run, plan, rows):
    rate, table = {}, {}
    for r in rows:
        won = dice_of(r)
        rate[r['name']] = {o: float(np.mean([w[o] for w in won])) for o in won[0]}
    difference = lambda part, a, b: interval([(r['j'], rate[r['name']][ARMS[a](r)] - rate[r['name']][ARMS[b](r)])
                                              for r in part])
    for name, part in parts(rows):
        if part:
            table[name] = dict(
                states=len(part), maps=len({r['j'] for r in part}),
                rates={a: float(np.mean([rate[r['name']][ARMS[a](r)] for r in part])) for a in ARMS},
                changed={a: float(np.mean([ARMS[a](r) != r['usual'] for r in part])) for a in ('archived', 'wide')},
                gain=difference(part, 'archived', 'shoal'), wide=difference(part, 'wide', 'archived'),
                gainWide=difference(part, 'wide', 'shoal'), base=difference(part, 'archived', 'base'),
                baseWide=difference(part, 'wide', 'base'), shoal=difference(part, 'shoal', 'base'))
    # What a choice costs. The routes of the archive come first, then the wider menu.
    cost = dict(archived=[], wide=[])
    for r in rows:
        ms = [p[MS] / 1000 for p in r['thought']]
        first = next((i for i, p in enumerate(r['thought']) if p[OPTION] >= r['archived']), len(ms))
        cost['archived'].append((sum(ms[:first]), first))
        cost['wide'].append((sum(ms), len(ms)))
    out = dict(table=table, cost={k: dict(seconds=float(np.mean([s for s, _ in x])),
                                          median=float(np.median([s for s, _ in x])),
                                          slow=float(np.percentile([s for s, _ in x], 90)),
                                          playouts=float(np.mean([n for _, n in x]))) for k, x in cost.items()})
    # Every opening against the route of Shoal, by the first streams alone: they are the same for all openings, and
    # nothing was chosen by them yet.
    options = {}
    for r in rows:
        names, early = r['options'], np.zeros((len(r['options']), plan['first']))
        for p in r['thought']:
            if p[DICE] < plan['first']:
                early[p[OPTION], p[DICE]] = p[CHANCE]
        worth = early.mean(1) - early[names.index(r['usual'])].mean()
        for i, o in enumerate(names):
            cell = options.setdefault(o, dict(worth=[], finalist=0, archived=0, wide=0, real=[], extra=False))
            cell['worth'].append((r['j'], float(worth[i])))
            cell['extra'] |= i >= r['archived']
            cell['finalist'] += o in r['finalists']['wide']
            for k in ('archived', 'wide'):
                cell[k] += o == r['picks'][k]
            if o == r['picks']['wide']:
                cell['real'].append((r['j'], rate[r['name']][o] - rate[r['name']][r['usual']]))
    out['options'] = {o: dict(c, states=len(c['worth']), worth=interval(c['worth']), real=interval(c['real']))
                      for o, c in sorted(options.items(), key=lambda x: (x[1]['extra'], -x[1]['wide'], x[0]))}
    out['checks'], out['network'] = look_again(run, plan, rows, rate)
    return out


def look_again(run, plan, rows, rate):
    """Are the picks and the chances of the workers right, and how well does the network know the new maps?"""
    worst, seen, claimed = 0., [], {a: [] for a in ('shoal', 'archived', 'wide')}
    for r in rows:
        head, chance = valued(run, r, 'thought', 'all')
        for (p, *_), q in zip(head, chance):
            worst = max(worst, abs(r['thought'][int(p)][CHANCE] - q))
        head, chance = valued(run, r, 'played', 'all')
        seen += [(float(q), r['played'][int(p)][CHANCE], r['players']) for (p, *_), q in zip(head, chance)]
        for a in claimed:
            own = [p[CHANCE] for p in r['thought'] if r['options'][p[OPTION]] == ARMS[a](r)]
            claimed[a].append((float(np.mean(own)), rate[r['name']][ARMS[a](r)]))
    checks = dict(rows=len(rows), picks=sum(decide(plan, r) != chosen(r) for r in rows), chances=worst)
    out = dict(claimed={a: dict(chance=float(np.mean([x for x, _ in v])), won=float(np.mean([y for _, y in v])))
                        for a, v in claimed.items()})
    if seen:
        q, won, players = (np.array(x, float) for x in zip(*seen))
        even = np.array([won[players == p].mean() for p in players]).clip(1e-6, 1 - 1e-6)
        loss = lambda x: float(-np.mean(np.where(won > 0, np.log(x), np.log(1 - x))))
        out.update(positions=len(q), loss=loss(q.clip(1e-6, 1 - 1e-6)), even=loss(even), bins=[
            dict(low=low, high=low + .2, n=int(at.sum()), chance=float(q[at].mean()), won=float(won[at].mean()))
            for low in (0., .2, .4, .6, .8) for at in [(q >= low) & (q < low + .2 + (low == .8))] if at.any()])
    return checks, out


def state_tables(run, choices):
    """What `middle` and `fast` would gain at the states of round 5."""
    plan, out = choices.plan, {}
    rows = choices.rows['middle']
    if rows:
        cells = []
        for r in rows:
            table, _ = choices.judged(r, 'guessed', r['plays'], plan['steps'])
            new, old = pick(table[plan['reach']], r), choices.ordinary(r, plan['reach'], 0.)
            cells.append(dict(r=r, new=new, gain=choices.gain(r, new), old=choices.later(r, old),
                              waiting=None in (choices.later(r, new), choices.later(r, old)),
                              steps={h: choices.gain(r, pick(t, r)) for h, t in table.items()},
                              fewer={n: choices.gain(r, pick(table[plan['reach']][:, :n], r))
                                     for n in (1, 2, 4) if n < plan['boards']}))
        def line(part):
            return dict(states=len(part), changed=float(np.mean([c['new'] != c['r']['usual'] for c in part])),
                        gain=interval([(c['r']['j'], c['gain']) for c in part]),
                        true=interval([(c['r']['j'], c['old']) for c in part]),
                        waiting=sum(c['waiting'] for c in part))
        table = dict(all=line(cells))
        for name, part in [*((f'round {t} on', [c for c in cells if c['r']['target'] == t])
                             for t in sorted({r['target'] for r in rows})),
                           *((name, [c for c in cells if c['r'] in own]) for name, own in parts(rows)
                             if name != 'all' and '/' not in name)]:
            if part:
                table[name] = line(part)
        out['middle'] = dict(
            table=table, steps={str(h): interval([(c['r']['j'], c['steps'][h]) for c in cells]) for h in plan['steps']},
            fewer={str(n): interval([(c['r']['j'], c['fewer'][n]) for c in cells]) for n in cells[0]['fewer']},
            rehearsed=float(np.mean([n == r['round'] for r in rows for n in r['near']])),
            seconds=dict(board=float(np.mean([w for r in rows for w in r['waits']])) / 1000,
                         playout=float(np.mean([p[MS] for r in rows for p in r['plays']])) / 1000))
    rows = choices.rows['fast']
    if rows:
        ways = {}
        old = {r['name']: {h: choices.later(r, choices.ordinary(r, h, plan['bonus'])) for h in plan['marks']}
               for r in rows}
        for way in WAYS:
            cells, spent, waiting = {h: [] for h in plan['marks']}, {h: [] for h in plan['marks']}, 0
            for r in rows:
                plays = r['ways'][way]
                table, head = choices.judged(r, way, plays, plan['marks'])
                at = {(int(p), int(h)): ms for p, h, ms in head}
                for h in plan['marks']:
                    new = pick(table[h], r, plan['bonus'])
                    cells[h].append((r['j'], choices.gain(r, new), old[r['name']][h]))
                    spent[h] += [at.get((i, h), p[MS]) / 1000 for i, p in enumerate(plays)]
                    waiting += h == plan['look'] and None in (choices.later(r, new), old[r['name']][h])
            ways[way] = dict(marks={str(h): dict(gain=interval([c[:2] for c in cells[h]]),
                                                 seconds=float(np.mean(spent[h]))) for h in plan['marks']},
                             waiting=int(waiting), kept=kept([(j, full, short) for j, short, full
                                                              in cells[plan['look']] if full is not None]))
        cost = league.read_json(source_of(plan) / 'value.json')['cost'].get('opening', {})
        out['fast'] = dict(states=len(rows), ways=ways, look=plan['look'], ordinary={
            str(h): dict(gain=interval([(r['j'], old[r['name']][h]) for r in rows]), seconds=cost.get(str(h)))
            for h in plan['marks']})
    return out


def summarize(run):
    """All tables and readings of a run, from its files alone."""
    plan = league.read_json(run / 'plan.json')
    out = dict(run=run.name, time=datetime.now().isoformat(), errors=len(league.read_rows(run / 'errors.jsonl')))
    rows = list(rows_of(run, 'trial').values())
    out['counts'] = {k: len(rows_of(run, k)) for k in (*COUNTS, 'verify')}
    if rows:
        out['trial'] = trial_tables(run, plan, rows)
    if out['counts']['middle'] or out['counts']['fast']:
        out.update(state_tables(run, Choices(run)))
    if (run / 'value.json').exists():
        stored = league.read_json(run / 'value.json')
        out['value'] = {k: stored[k] for k in ('folds', 'port', 'quality', 'seconds')}
    out['readings'] = readings(out)
    return out


def readings(out):
    """The four readings of the run sheet. Their lines were fixed before the first game.

    A reading waits until nine tenths of its states have been played, and nine tenths of these have fresh dice.
    """
    result, above = {}, lambda stat: stat['ci'] is not None and stat['ci'][0] > 0
    early = lambda kind, waiting=0: out['counts'][kind] < .9 * COUNTS[kind] or waiting > .1 * out['counts'][kind]
    if 'trial' in out:
        row, wait = out['trial']['table']['all'], early('trial')
        result['player'] = 'WAIT' if wait else \
            'PASS' if row['gain']['diff'] >= LINES['player'] and above(row['gain']) else 'FAIL'
        result['wide'] = 'WAIT' if wait else 'PASS' if above(row['wide']) else 'KEEP'
    if 'middle' in out:
        row = out['middle']['table']['all']
        result['middle'] = 'WAIT' if early('middle', row['waiting']) else 'PASS' if above(row['gain']) else 'FAIL'
    if 'fast' in out:
        e = out['fast']
        good = [way for way in WAYS if above(e['ways'][way]['marks'][str(e['look'])]['gain']) and
                (e['ways'][way]['kept']['ratio'] or 0) >= LINES['kept']]
        wait = early('fast', max(e['ways'][way]['waiting'] for way in WAYS))
        result['fast'] = 'WAIT' if wait else good[0].upper() if good else 'FAIL'
    return result


MEANING = dict(
    player=dict(PASS='a player that thinks its opening through beats Shoal by 3 points or more on new maps, without '
                     'knowing anything hidden',
                FAIL='without the hidden things the choice does not beat Shoal by the required 3 points',
                WAIT='too few states have been played: run `trial` again'),
    wide=dict(PASS='the wider menu is better than the routes of the archive alone',
              KEEP='the wider menu shows no gain: keep to the routes of the archive', WAIT='run `trial` again'),
    middle=dict(PASS='a change of plan gains although the seat has to guess what it cannot see',
                FAIL='with a guessed board a change of plan shows no gain',
                WAIT='run `middle`, then `verify` again'),
    fast=dict(ALL='playouts with the older controller on every seat keep at least half of the gain',
              MIXED='playouts with the older controller on the rivals keep at least half of the gain',
              FAIL='the faster playouts keep less than half of the gain',
              WAIT='run `fast`, then `verify` again'))


def write_report(run, out):
    number = lambda x: '' if x is None else f'{x:.2f}'
    share = lambda k: 'no gain to keep' if k['ratio'] is None else \
        f"{number(k['ratio'])} [{number(k['ci'][0])}, {number(k['ci'][1])}]"
    lines = [f"# Round 6, run {run.name}", '', f"{out['time'][:19]}. All numbers are points of win rate per seat, with "
             '95% intervals over maps. Lines and readings: INLET-RL-LEAGUE-ROUND6.md.', '', '## Readings', '',
             '| what | reading | meaning |', '|---|---|---|']
    lines += [f'| {key} | **{r}** | {MEANING[key][r]} |' for key, r in out['readings'].items()]
    counts = ', '.join(f'{k} {out["counts"][k]} of {n}' for k, n in COUNTS.items())
    lines += ['', f"States played: {counts}, verify {out['counts']['verify']}. {out['errors']} failed requests."]
    if 'trial' in out:
        t = out['trial']
        lines += ['', '## Trial: openings on new maps', '', '`archived`: the choice between the routes of the archive. '
                  '`wide`: the choice from the wider menu.', '', '| states | v13.12 | Shoal | archived | wide | '
                  'archived over Shoal | wide over archived | wide over Shoal | archived over v13.12 | '
                  'Shoal over v13.12 | picks differ from Shoal |', '|---|---|---|---|---|---|---|---|---|---|---|']
        for name, row in t['table'].items():
            lines.append(f"| {name}, {row['states']} | " +
                         ' | '.join(percent(row['rates'][a], False) for a in ARMS) +
                         f" | {show(row['gain'])} | {show(row['wide'])} | {show(row['gainWide'])} | "
                         f"{show(row['base'])} | {show(row['shoal'])} | "
                         f"{percent(row['changed']['archived'], False)}% / "
                         f"{percent(row['changed']['wide'], False)}% |")
        lines += ['', '| one choice costs | playouts | seconds on one core | median | slowest tenth from |',
                  '|---|---|---|---|---|']
        lines += [f"| {k} | {c['playouts']:.0f} | {c['seconds']:.0f} | {c['median']:.0f} | {c['slow']:.0f} |"
                  for k, c in t['cost'].items()]
        lines += ['', '`worth`: chance above the route of Shoal in the first playouts, before anything was chosen. '
                  '`real`: win rate above it in the real games where the wide menu picked the opening.', '',
                  '| opening | states | worth | finalist | picked, archived | picked, wide | real |',
                  '|---|---|---|---|---|---|---|']
        lines += [f"| {o}{' (new)' if c['extra'] else ''} | {c['states']} | {show(c['worth'])} | {c['finalist']} | "
                  f"{c['archived']} | {c['wide']} | {show(c['real'])} |" for o, c in t['options'].items()]
        n, c = t['network'], t['checks']
        lines += ['', '| opening | chance in the playouts | won |', '|---|---|---|']
        lines += [f"| {a} | {percent(v['chance'], False)} | {percent(v['won'], False)} |"
                  for a, v in n['claimed'].items()]
        if 'bins' in n:
            lines += ['', f"The network on {n['positions']} boards of the real games: log loss {n['loss']:.3f}, with "
                      f"the average chance {n['even']:.3f}.", '', '| chance from | boards | chance | won |',
                      '|---|---|---|---|']
            lines += [f"| {b['low']:.1f} | {b['n']} | {percent(b['chance'], False)} | {percent(b['won'], False)} |"
                      for b in n['bins']]
        lines += ['', f"Checked once more: {c['rows']} rows, {c['picks']} with other picks, largest difference of a "
                  f"chance {c['chances']:.1e}."]
    if 'middle' in out:
        e = out['middle']
        lines += ['', '## Middle game: one change of plan on guessed boards', '', '`true board`: the playouts of '
                  'round 5 at the same mark, which knew what is hidden.', '',
                  '| states | pick differs | gain, guessed | gain, true board |', '|---|---|---|---|']
        lines += [f"| {name}, {row['states']} | {percent(row['changed'], False)}% | {show(row['gain'])} | "
                  f"{show(row['true'])}{' waits for verify' if row['waiting'] else ''} |"
                  for name, row in e['table'].items()]
        lines += ['', 'Rounds after the decision: ' + ', '.join(f'{h}: {show(x)}' for h, x in e['steps'].items()) +
                  '. Fewer boards: ' + ', '.join(f'{n}: {show(x)}' for n, x in e['fewer'].items()) + '.',
                  f"{percent(e['rehearsed'], False)}% of the boards were rehearsed up to the round of the decision. "
                  f"Seconds: a board {e['seconds']['board']:.1f}, a playout {e['seconds']['playout']:.1f}."]
    if 'fast' in out:
        e = out['fast']
        marks = list(e['ordinary'])
        lines += ['', '## Fast playouts: openings of round 5', '', f"{e['states']} states. In brackets: seconds of "
                  'one playout.', '', '| playouts | ' + ' | '.join(f'{h} rounds' for h in marks) + ' | share of the '
                  f"gain at {e['look']} rounds |", '|---|' + '---|' * (len(marks) + 1)]
        cell = lambda x: show(x['gain']) + ('' if x['seconds'] is None else f" ({x['seconds']:.1f})")
        lines.append('| ordinary | ' + ' | '.join(cell(e['ordinary'][h]) for h in marks) + ' | |')
        for way, w in e['ways'].items():
            lines.append(f'| {way} | ' + ' | '.join(cell(w['marks'][h]) for h in marks) + f" | {share(w['kept'])}"
                         f"{' waits for verify' if w['waiting'] else ''} |")
    if 'value' in out:
        v = out['value']
        lines += ['', '## Network', '', 'Hidden units: ' + ', '.join(str(f['hidden']) for f in v['folds']) +
                  ' (the last one from all maps). Largest difference between Python and JavaScript '
                  f"{max(v['port'].values()):.1e}. {v['seconds']:.0f} s."]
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

def blank(fields, seed=5):
    """A network with small random weights, so that the preflight can try the trial before `value` has run."""
    names = value.design(np.zeros((1, len(fields['board']))), np.zeros((1, value.SEATS, len(fields['seat']))),
                         fields)[3]
    wide, extra = len(names), len(names) - names.index('race/5') + 1
    rng = np.random.default_rng(seed)
    by = dict(mean=np.zeros(wide), sd=np.ones(wide), cm=np.zeros(extra), cs=np.ones(extra))
    team = dict(by=by, members=[dict(u=rng.normal(size=wide) * .05, c=np.zeros(extra), d=-3.)])
    return value.export(team, fields, names, made='random, for the preflight')


def preflight(args):
    """Is round 5 there, does the new worker play its games, and is a guessed board blind to what is hidden?"""
    run = folder(args)
    plan, began = settle(run, args), time.time()
    source = source_of(plan)
    out = dict(time=datetime.now().isoformat(), python=sys.version.split()[0], numpy=np.__version__,
               platform=platform.platform(), cpus=os.cpu_count(), memoryGb=league.memory_gb(), checks=[])
    def check(name, ok, **more):
        out['checks'].append(dict(name=name, ok=bool(ok), **more))
        say(run, f"{'ok  ' if ok else 'FAIL'} {name} {json.dumps(more, default=league.plain)}")
    items, fields = playouts.states(source), league.read_json(source / 'fields.json')
    openings, middles = ([s for s in items if s['kind'] == k] for k in playouts.KINDS)
    there = [(source / 'positions' / f"{s['name']}.bin.gz").exists() for s in items]
    check('the boards of round 5 are there', all(there), openings=len(openings), middle=len(middles))
    old = league.read_json(source / 'preflight.json') if (source / 'preflight.json').exists() else {}
    out['workers'] = args.workers or old.get('workers') or max(1, min(4, (os.cpu_count() or 2) - 1))
    pool = open_pool(run, args, out['workers'])
    ask = lambda label, tasks: pool.run([dict(request=t) for t in tasks], label)
    errors = lambda results: [str(e)[:600] for _, e in results if e][:2]
    try:
        out['node'] = pool.info.get('node')
        league.write_json(run / 'fields.json', {k: pool.info[k + 'Fields'] for k in ('board', 'seat', 'mark', 'play')})
        check('the worker records the boards of round 5', all(pool.info[k + 'Fields'] == fields[k]
                                                              for k in ('board', 'seat', 'mark')))
        # 1. Real games of round 5: the quickest state of every kind of match, each opening under one of its dice.
        quick = {}
        for s in sorted(openings, key=lambda s: s['total']):
            quick.setdefault(s['group'].rsplit('/', 1)[0], s)
        tasks, want, ms = [], [], []
        for s in quick.values():
            for i, option in enumerate(s['options']):
                p = next(p for p in s['plays'] if p[0] == i and p[2] == i % s['first'])
                tasks.append(dict(op='game', j=s['j'], seat=s['seat'], arm=option, salt=s['salts'][p[2]]))
                want.append(p[8])
                ms.append(p[9])
        results = ask('games', tasks)
        same = [r is not None and r['hash'][:16] == h for (r, _), h in zip(results, want)]
        check('the worker plays the games of round 5', all(same), games=len(tasks), errors=errors(results))
        took = [r['ms'] for r, _ in results if r]
        out['pace'] = float(np.sum(took) / max(1, np.sum(ms))) if len(took) == len(ms) else None
        # 2. The middle of a game: the board of the decision, then what the seat may imagine in its place. A game that
        # is decided at once would leave no board to compare.
        lasting = [s for s in middles if np.median([p[5] for p in s['plays']]) >= s['round'] + plan['reach']]
        short, some = sorted(lasting, key=lambda s: s['total']), []
        for fog in ('off', 'partial', 'all'):
            some += [s for s in short if s['fog'] == fog][:1]
        results = ask('middle', [dict(op='middle', j=s['j'], seat=s['seat'], round=s['target'], marks=plan['steps'][:2],
                                      known=s['salts'][:2], dice=[11], worlds=[[21, 22, 23]]) for s in some])
        equal = [r is not None and branches(run, source, fields, s, r, plan['steps'][:2])
                 for s, (r, _) in zip(some, results)]
        check('it finds the changes of plan of round 5 and the same boards after them', some and all(equal),
              states=len(some), errors=errors(results))
        dark = [s for s in short if s['fog'] != 'off'][:8]
        results = ask('blind', [dict(op='blind', j=s['j'], seat=s['seat'], round=s['target'], streams=[9, 5, 6, 7])
                                for s in dark])
        guesses = [r or {} for r, _ in results]
        check('a guessed board does not depend on what is hidden', guesses and all(r.get('equal') for r in guesses)
              and any(r.get('apart') for r in guesses), states=len(dark), errors=errors(results))
        # 3. The whole of a trial and of the fast playouts, short, with a network that knows nothing.
        path = run / 'preflight-network.json'
        league.write_json(path, blank(fields))
        network = dict(path=str(path), sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        brief = {**plan, 'look': 6, 'first': 2, 'second': 1, 'keep': 2, 'score': 1}
        results = ask('trial', [thinking(brief, s, network) for s in quick.values()])
        check('a trial runs, and its playouts lead to its picks', all(r and decide(brief, r) == chosen(r)
              for r, _ in results), states=len(quick), errors=errors(results))
        results = ask('fast', [dict(op='fast', j=s['j'], seat=s['seat'], marks=[4, 6], ways=list(WAYS), streams=[31])
                               for s in quick.values()])
        check('the fast playouts run', all(r for r, _ in results), states=len(quick), errors=errors(results))
    finally:
        pool.close()
    out['ok'] = all(c['ok'] for c in out['checks'])
    out['seconds'] = time.time() - began
    league.write_json(run / 'preflight.json', out)
    say(run, f"preflight {'passed' if out['ok'] else 'FAILED'}: {run / 'preflight.json'}")
    if out['ok'] and out['pace']:
        say(run, f"use {out['workers']} workers. A game takes {out['pace']:.2f} times as long as in round 5.")
    return 0 if out['ok'] else 1


def branches(run, source, fields, s, stats, marks):
    """Does the worker stand at the decision of round 5, and do its playouts leave the boards that round 5 has kept?"""
    if (stats['options'], stats['usual'], stats['round']) != (s['options'], s['usual'], s['round']):
        return False
    (run / 'boards').mkdir(exist_ok=True)
    row, name = dict(name='preflight-' + s['name'], players=stats['players'], width=stats['width']), 'real'
    path = run / 'boards' / f"{row['name']}.{name}.bin.gz"
    path.write_bytes(base64.b64decode(stats['data']['real']))
    try:
        head, board, seat = boards(run, row, name)
    finally:
        path.unlink()
    _, play, after, _, board5, seat5 = playouts.positions(source, [s], fields)
    at = {(p, h): i for i, (p, h) in enumerate(zip(play, after))}
    index = {(p[0], p[2]): i for i, p in enumerate(s['plays']) if p[1] == 1}
    for (p, h, _), b, x in zip(head, board, seat):
        option, dice = stats['real'][int(p)][:2]
        i = at.get((index[option, dice], int(h)))
        if i is None or not (np.array_equal(board5[i], b) and np.array_equal(seat5[i], x)):
            return False
    # As many boards as round 5 has for these playouts, and at least one.
    same = sum((index[o, d], h) in at for o, d, *_ in stats['real'] for h in marks)
    return len(head) == same > 0


def everything(args):
    """All steps in order, after a preflight that passed. A step that fails does not stop the later ones."""
    run, wrong = folder(args), []
    checked = run / 'preflight.json'
    if not checked.exists() or not league.read_json(checked).get('ok'):
        say(run, f"all: {'the preflight FAILED' if checked.exists() else 'no preflight yet'}. Nothing was started. "
                 f'Run `preflight --run {run.name}` first.')
        return 1
    for name, step in (('value', train_value), ('trial', trial), ('middle', middle), ('fast', fast),
                       ('verify', verify), ('report', report), ('bundle', bundle)):
        try:
            if step(args):
                wrong.append(name)
        except KeyboardInterrupt:
            raise
        except Exception as error:
            wrong.append(name)
            say(run, f'{name} FAILED: {type(error).__name__}: {error}')
            traceback.print_exc()
        if name == 'value' and wrong:
            say(run, 'all: without the networks there is nothing to play')
            return 1
    say(run, 'all steps done' if not wrong else f"finished with problems in: {', '.join(wrong)}")
    return 1 if wrong else 0


def bundle(args):
    """One zip with everything a reviewer needs. With --boards 0 it leaves out the recorded boards."""
    run = folder(args)
    target = run / f"round6-{run.name}-{datetime.now().strftime('%Y%m%d-%H%M%S')}.zip"
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('environment.json', league.dumps(league.environment([run.name])))
        z.writestr('code.diff', league.shell('git', 'diff', 'HEAD', '--', 'scripts', 'tests'))
        for file in ('plan.json', 'fields.json', 'preflight.json', 'value.json', 'trial.jsonl', 'middle.jsonl',
                     'fast.jsonl', 'verify.jsonl', 'summary.json', 'report.md', 'errors.jsonl', 'log.txt'):
            if (run / file).exists():
                z.write(run / file, file)
        for file in sorted((run / 'networks').glob('*.json')):
            z.write(file, f'networks/{file.name}')
        if (league.HOME / 'confirm.jsonl').exists():
            z.write(league.HOME / 'confirm.jsonl', 'confirm-ledger.jsonl')
        for log in sorted((run / 'logs').rglob('worker-*.log')):
            if log.stat().st_size:
                z.writestr(log.relative_to(run).as_posix(), league.tail(log, 120))
        if args.boards:
            for file in sorted((run / 'boards').glob('*.bin.gz')):
                z.write(file, f'boards/{file.name}', zipfile.ZIP_STORED)
    say(run, f'bundle: {target} ({target.stat().st_size / 1e6:.1f} MB)')
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter,
                                     allow_abbrev=False)
    sub = parser.add_subparsers(dest='command', required=True)
    steps = dict(preflight=preflight, value=train_value, trial=trial, middle=middle, fast=fast, verify=verify,
                 report=report, bundle=bundle, all=everything)
    for name, call in steps.items():
        p = sub.add_parser(name, help=(call.__doc__ or name).splitlines()[0], allow_abbrev=False)
        p.add_argument('--run', default='r6', help=f'folder of the results under {league.HOME}')
        p.add_argument('--workers', type=int, default=0, help='Node processes, default the advice of the preflight')
        p.add_argument('--game_timeout', type=float, default=10800, help='seconds before a request is abandoned')
        p.set_defaults(deadline=None, hours=0.)
        if name not in ('report', 'bundle'):
            p.add_argument('--source', default=None, help=f"run of round 5, default {PLAN['source']}")
            p.add_argument('--maps', default=None, help=f"maps of the trial, default {PLAN['maps']}")
        for kind, count in COUNTS.items():
            if name in (kind, 'all'):
                p.add_argument('--' + kind, type=int, default=count, help=f'states, default {count}')
        if name in (*COUNTS, 'verify', 'all'):
            p.add_argument('--hours', type=float, default=0., help='start no further state after this many hours')
        if name in ('bundle', 'all'):
            p.add_argument('--boards', type=int, default=1, help='0 leaves the recorded boards out')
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
