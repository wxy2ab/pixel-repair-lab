"""Round 7 of the league: a player that needs fewer playouts for its opening and thinks its plan over in round 5.

  python scripts/mistvale_rl_league_replan.py preflight
  python scripts/mistvale_rl_league_replan.py all

`all` runs these steps in order. Each can also be run alone, and `trial` goes on where it was stopped:

  trial     seats on 540 new maps think, then play the real game as four players
  report    the two readings, in report.md
  bundle    one zip for the reviewer

The four players of a seat. All of them meet v13.12 on the other seats, on the same maps under the same dice:

  base      v13.12
  deep      the best player of round 6, which is the strongest level of the web game: the longer menu of openings,
            each played ahead 4 times and the best ones 4 times more
  lean      the same menu with a thriftier split of the playouts
  new       `lean`, and in round 5 the seat thinks over which strategic plan v13.12 is to follow

The readings and their lines were fixed before the first game, see
training/mistvale/evolution/INLET-RL-LEAGUE-ROUND7.md. The network that judges the playouts is the one of round 6.
"""
import argparse
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import sys
import time
import zipfile

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mistvale_rl_league as league
import mistvale_rl_league_player as player
import mistvale_rl_league_playouts as playouts
from mistvale_rl_league_player import AT, CHANCE, DICE, HASH, HOW, MS, OPTION
from mistvale_rl_league_playouts import alone, folder, interval, percent, say, show

WORKER = [*league.WORKER[:-1], 'scripts/mistvale-rl-league-replan-worker.mjs']
NETWORK = league.ROOT / 'training' / 'mistvale' / 'rival' / 'value.json'
# The plan of the round. A run keeps the one it started with.
#   source  the run of round 6 whose games the preflight repeats
#   maps    fifteen pages of new maps
#   look, first, second, keep, bonus    how `deep` thinks, as in round 6
#   lean    how `lean` splits the same dice streams: steps of [best openings that stay in the race, dice streams so far]
#   plans   the same for the strategic plans, each stream with an imagined board of its own
#   edge    head start for the plan that v13.12 would take, in win rate
#   tries   rehearsals for an imagined board, until: round in which the network judges a plan
#   latest  a seat that has no choice between plans by the end of this round does not think again
#   score   dice of the real games
PLAN = dict(seed=20261224, source='r6', maps='33120-33659', look=16, first=4, second=4, keep=4, bonus=.05,
            lean=[[0, 2], [6, 4], [3, 8]], plans=[[0, 2], [3, 4], [2, 8]], edge=.03, tries=3, until=17, latest=8,
            score=8)
COUNTS = dict(trial=540)
# `lean` may lose this much, in win rate per seat: the end of its interval has to lie above it.
LINES = dict(lean=-.015)
ARMS = dict(base='v13.12', deep='deep', lean='lean', new='new')
STREAMS = ('first', 'second', 'score')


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


def open_pool(run, args, workers=None):
    command = json.loads(os.environ.get('MISTVALE_REPLAN_WORKER', 'null')) or WORKER
    stored = run / 'preflight.json'
    advised = league.read_json(stored).get('workers') if stored.exists() else None
    pool = league.Pool(workers or args.workers or advised or max(1, min(4, (os.cpu_count() or 2) - 1)), run / 'logs',
                       args.game_timeout, command, recycle_mb=1500)
    if pool.info.get('replan') != 1:
        pool.close()
        raise RuntimeError(f'Not a worker of round 7: {pool.info}')
    return pool


def network(run):
    """The network of round 6 that the web game uses too. The run keeps a copy, and every worker checks its sum."""
    if not (run / 'value.json').exists():
        target = run / 'networks' / 'all.json'
        target.parent.mkdir(exist_ok=True)
        shutil.copyfile(NETWORK, target)
        league.write_json(run / 'value.json', dict(networks=dict(all=dict(
            file=target.relative_to(run).as_posix(), sha256=hashlib.sha256(target.read_bytes()).hexdigest()))))
    return player.networks(run)['all']


def request(plan, s, value):
    """What a worker has to know about a seat. Every use of dice has streams of its own."""
    use, boards = lambda what, count: player.words(plan, s['name'], what, count), plan['plans'][-1][1]
    return dict(op='compare', j=s['j'], seat=s['seat'], value=value,
                **{k: plan[k] for k in ('look', 'keep', 'bonus', 'lean')}, **{k: use(k, plan[k]) for k in STREAMS},
                plans=dict(steps=plan['plans'], **{k: plan[k] for k in ('edge', 'until', 'latest')}),
                worlds=[[use(f'world/{k}/{b}', plan['tries']) for b in range(boards)] for k in range(plan['score'])],
                dice=[use(f'dice/{k}', boards) for k in range(plan['score'])])


def trial(args):
    """Seats on new maps think as the present and as the new player, then play the real games."""
    run = folder(args)
    plan = settle(run, args)
    maps, value, ledger = league.ranges(plan['maps']), network(run), league.HOME / 'confirm.jsonl'
    for row in league.read_rows(ledger):
        if row.get('run') != run.name and set(maps) & set(league.ranges(row.get('maps') or '')):
            raise ValueError(f"Run {row.get('run')} has looked at some of the maps {plan['maps']} before")
    playouts.register(run, maps)
    league.registered(maps)
    playouts.unused(maps)
    states = player.seats(plan)[:args.trial]
    code = player.work(run, args, 'trial', states, lambda s: request(plan, s, value), pool=open_pool)
    rows = [r for r in player.rows_of(run, 'trial').values() if r['name'] in {s['name'] for s in states}]
    wrong = sum(decide(plan, r) != chosen(r) for r in rows)
    if wrong:
        say(run, f'trial: {wrong} rows hold other picks than their playouts say')
        return 1
    # Every look at the confirmation maps is kept. A trial that was stopped adds a row again once it has more games.
    won = [(r['j'], g['new'], g['base']) for r in rows for g in games(r)]
    if len(won) > max((row['v1312']['n'] for row in league.read_rows(ledger)
                       if (row.get('run'), row.get('maps')) == (run.name, plan['maps'])), default=0):
        stat = league.paired(won)
        league.append_json(ledger, dict(
            time=datetime.now().isoformat(), run=run.name, policy='playouts over the openings and one change of plan',
            sha256=value['sha256'], maps=plan['maps'], dice=plan['score'],
            v1312=dict(n=len(won), wins=sum(a for _, a, _ in won), base=sum(b for *_, b in won),
                       gains=sum(a > b for _, a, b in won), drops=sum(a < b for _, a, b in won),
                       diff=stat['diff'], diffCi=stat['ci'])))
    return code


# --- What the rows say --------------------------------------------------------------------------------------------

def narrow(options, usual, steps, bonus, plays):
    """The pick once more from stored playouts, and the playouts that it needs.

    The same rule as narrow() in scripts/mistvale-rl-league-choice.mjs.
    """
    found, race, had, used = {}, list(options), 0, []
    for p in plays:
        found.setdefault(options[p[OPTION]], {})[p[DICE]] = p
    def order():
        def worth(o):
            total = 0.      # not sum(): since Python 3.12 it rounds otherwise than a plain addition
            for d in range(had):
                total += found[o][d][CHANCE]
            return total / had + (bonus if o == usual else 0)
        return sorted((o for o in options if o in race), key=lambda o: (-worth(o), o != usual))
    for keep, dice in steps:
        if had:
            seen, best = set(), []
            for o in order():
                same = tuple(found[o][d][HASH] for d in range(had))
                if same not in seen:
                    seen.add(same)
                    best.append(o)
            race = best[:keep]
        if len(race) < 2:
            break
        used += [found[o][d] for d in range(had, dice) for o in race]
        had = dice
    return (order()[0] if had else usual), used


def chosen(row):
    return dict(finalists=row['finalists'], picks=row['picks'], opening=row['opening'],
                plans=[r['pick'] for r in row['replans']])


def decide(plan, row):
    """All picks of a row once more, from its stored playouts."""
    try:
        present = player.decide(plan, dict(row, thought=row['thought'][:row['own']]))
        opening, _ = narrow(row['options'], row['usual'], plan['lean'], plan['bonus'], row['thought'])
        plans = [r['usual'] if r['error'] else
                 narrow(r['plans'], r['usual'], plan['plans'], plan['edge'], r['plays'])[0] for r in row['replans']]
        return dict(present, opening=opening, plans=plans)
    except KeyError:
        return None     # a playout is missing that the rule asks for


def change(row, dice):
    """The change of plan in the real game under a dice stream: its replan, or None if the seat kept its plan."""
    k = row['replan'][dice]
    r = None if k is None else row['replans'][k]
    return r if r and r['pick'] != r['usual'] else None


def games(row):
    """The real games of a row: one dictionary per dice stream, player -> won."""
    won = [{} for _ in row['score']]
    for p in row['played']:
        won[p[DICE]][row['arms'][p[OPTION]]] = p[CHANCE]
    out = []
    for d, w in enumerate(won):
        r, opening = change(row, d), row['opening']
        out.append(dict(base=w['base'], deep=w[row['picks']['wide']], lean=w[opening],
                        new=w[f"{opening}>{r['pick']}" if r else opening]))
    return out


def kind(option):
    """What sort of opening it is, for the tables."""
    return 'an older AI until round 11' if option.startswith('old/') else 'a plan for round 5' \
        if option.startswith('plan/') else 'a pair of routes' if '+' in option else 'a route of the archive'


def tables(run, plan, rows):
    won = {r['name']: games(r) for r in rows}
    rate = {name: {a: float(np.mean([w[a] for w in g])) for a in ARMS} for name, g in won.items()}
    def line(part):
        gap = lambda a, b: interval([(r['j'], rate[r['name']][a] - rate[r['name']][b]) for r in part])
        return dict(seats=len(part), rates={a: float(np.mean([rate[r['name']][a] for r in part])) for a in ARMS},
                    main=gap('new', 'deep'), lean=gap('lean', 'deep'), change=gap('new', 'lean'),
                    base=gap('new', 'base'), present=gap('deep', 'base'))
    groups = [*player.parts(rows), *((f'opening: {k}', [r for r in rows if kind(r['opening']) == k])
                                     for k in sorted({kind(r['opening']) for r in rows}))]
    out = dict(table={name: line(part) for name, part in groups if part})
    out['same'] = float(np.mean([r['opening'] == r['picks']['wide'] for r in rows]))
    out['plans'] = plan_tables(plan, rows, won)
    out['cost'], out['checks'] = costs(plan, rows), look_again(run, plan, rows, rate)
    return out


def plan_tables(plan, rows, won):
    """The change of plan: how often, from which plan to which, and what it was worth in the real games."""
    dice, cells = sum(len(r['score']) for r in rows), []
    for r in rows:
        for d, g in enumerate(won[r['name']]):
            x = change(r, d)
            if x:
                mean = {o: np.mean([p[CHANCE] for p in x['plays'] if x['plans'][p[OPTION]] == o]) for o in x['plans']}
                cells.append(dict(name=r['name'], j=r['j'], usual=x['usual'], pick=x['pick'],
                                  lead=float(mean[x['pick']] - mean[x['usual']]), gain=g['new'] - g['lean']))
    def line(part):
        # The games of a seat share its map, so they count as one number.
        seats = {}
        for c in part:
            seats.setdefault((c['name'], c['j']), []).append(c['gain'])
        return dict(games=len(part), seats=len(seats), gain=interval([(j, float(np.mean(x))) for (_, j), x
                                                                      in seats.items()]))
    leads = ((-1, .05), (.05, .1), (.1, .2), (.2, 2))
    all_ = [x for r in rows for x in r['replans']]
    return dict(
        decided=sum(k is not None for r in rows for k in r['replan']) / dice, changed=len(cells) / dice,
        different=float(np.mean([len(r['replans']) for r in rows])), errors=sum(bool(x['error']) for x in all_),
        rehearsed=float(np.mean([n == x['round'] for x in all_ for n in x['near']] or [1])),
        other=sum(x['other'] for x in all_) / max(1, sum(len(x['plays']) for x in all_)),
        usual={u: line([c for c in cells if c['usual'] == u]) for u in sorted({c['usual'] for c in cells})},
        pick={u: line([c for c in cells if c['pick'] == u]) for u in sorted({c['pick'] for c in cells})},
        lead={f'{100 * low:.0f} to {100 * high:.0f}' if low > 0 and high < 1 else f'below {100 * high:.0f}'
              if low <= 0 else f'above {100 * low:.0f}': line([c for c in cells if low <= c['lead'] < high])
              for low, high in leads})


def costs(plan, rows):
    """Playouts and seconds on one core: an opening as `deep` and as `lean`, and one change of plan."""
    spent = dict(deep=[], lean=[], plan=[])
    for r in rows:
        spent['deep'].append([p[MS] for p in r['thought'][:r['own']]])
        spent['lean'].append([p[MS] for p in narrow(r['options'], r['usual'], plan['lean'], plan['bonus'],
                                                    r['thought'])[1]])
        spent['plan'] += [[p[MS] for p in x['plays']] + [sum(filter(None, x['waits']))] for x in r['replans']]
    return {k: dict(playouts=float(np.mean([len(m) - (k == 'plan') for m in x])),
                    seconds=float(np.mean([sum(m) for m in x])) / 1000,
                    slow=float(np.percentile([sum(m) for m in x], 90)) / 1000) for k, x in spent.items() if x}


def look_again(run, plan, rows, rate):
    """Are the picks and the chances of the workers right, and does the network judge the real games fairly?"""
    worst, claimed = 0., {a: [] for a in ('deep', 'lean', 'new')}
    for r in rows:
        for part, plays in (('thought', r['thought']), ('plans', [p for x in r['replans'] for p in x['plays']])):
            head, chance = player.valued(run, r, part, 'all')
            for (p, *_), q in zip(head, chance):
                worst = max(worst, abs(plays[int(p)][CHANCE] - q))
        head, chance = player.valued(run, r, 'played', 'all')
        seen = {int(p): float(q) for (p, *_), q in zip(head, chance)}
        # What the network says about each real game after `look` rounds. A game that was over has its result.
        said = {}
        for i, p in enumerate(r['played']):
            said[p[DICE], r['arms'][p[OPTION]]] = seen.get(i, p[CHANCE])
        for a in claimed:
            names = [r['picks']['wide'] if a == 'deep' else f"{r['opening']}>{change(r, d)['pick']}"
                     if a == 'new' and change(r, d) else r['opening'] for d in range(len(r['score']))]
            claimed[a].append((float(np.mean([said[d, o] for d, o in enumerate(names)])), rate[r['name']][a]))
    return dict(rows=len(rows), picks=sum(decide(plan, r) != chosen(r) for r in rows), chances=float(worst),
                claimed={a: dict(chance=float(np.mean([x for x, _ in v])), won=float(np.mean([y for _, y in v])))
                         for a, v in claimed.items()})


def summarize(run):
    """All tables and readings of a run, from its files alone."""
    plan, rows = league.read_json(run / 'plan.json'), list(player.rows_of(run, 'trial').values())
    out = dict(run=run.name, time=datetime.now().isoformat(), errors=len(league.read_rows(run / 'errors.jsonl')),
               counts=dict(trial=len(rows)))
    if rows:
        out['trial'] = tables(run, plan, rows)
    out['readings'] = readings(out)
    return out


def readings(out):
    """The two readings of the run sheet. Their lines were fixed before the first game."""
    if 'trial' not in out:
        return {}
    row, wait = out['trial']['table']['all'], out['counts']['trial'] < .9 * COUNTS['trial']
    above = lambda stat, line: stat['ci'] is not None and stat['ci'][0] > line
    return dict(player='WAIT' if wait else 'PASS' if above(row['main'], 0) else 'FAIL',
                lean='WAIT' if wait else 'PASS' if above(row['lean'], LINES['lean']) else 'FAIL')


MEANING = dict(
    player=dict(PASS='the new player beats the strongest level of the web game: it takes its place there',
                FAIL='the new player shows no gain over the strongest level of the web game, which stays as it is',
                WAIT='too few seats have been played: run `trial` again'),
    lean=dict(PASS='the thriftier split of the playouts loses 1.5 points at most: it can shorten the waiting in the '
                   'web game, whatever the other reading says',
              FAIL='the thriftier split may lose more than 1.5 points', WAIT='run `trial` again'))


def write_report(run, out):
    lines = [f'# Round 7, run {run.name}', '', f"{out['time'][:19]}. All numbers are points of win rate per seat, with "
             '95% intervals over maps. Lines and readings: INLET-RL-LEAGUE-ROUND7.md.', '', '## Readings', '',
             '| what | reading | meaning |', '|---|---|---|']
    lines += [f'| {k} | **{r}** | {MEANING[k][r]} |' for k, r in out['readings'].items()]
    lines += ['', f"Seats played: {out['counts']['trial']} of {COUNTS['trial']}. {out['errors']} failed requests."]
    if 'trial' in out:
        t = out['trial']
        p, c = t['plans'], t['checks']
        lines += ['', '## Real games on new maps', '', '`deep`: the strongest level of the web game today. `lean`: the '
                  'same with fewer playouts. `new`: `lean`, and one change of plan in round 5.', '',
                  f"| seats | {' | '.join(ARMS.values())} | new over deep | lean over deep | new over lean | "
                  'new over v13.12 | deep over v13.12 |', '|---|' + '---|' * (len(ARMS) + 5)]
        lines += [f"| {name}, {row['seats']} | " + ' | '.join(percent(row['rates'][a], False) for a in ARMS) + ' | ' +
                  ' | '.join(show(row[k]) for k in ('main', 'lean', 'change', 'base', 'present')) + ' |'
                  for name, row in t['table'].items()]
        lines += ['', f"`lean` takes the same opening as `deep` on {percent(t['same'], False)}% of the seats.", '',
                  '## The change of plan', '',
                  f"The seat thought its plan over in {percent(p['decided'], False)}% of the real games and changed it "
                  f"in {percent(p['changed'], False)}%. The games of a seat led to {p['different']:.1f} different "
                  f"decisions. {percent(p['rehearsed'], False)}% of the imagined boards were rehearsed up to the "
                  f"decision. In {percent(p['other'], False)}% of the playouts the plan was not on offer. "
                  f"{p['errors']} decisions ended with an error, there the seat kept its plan.", '',
                  '| changed games | games | seats | new over lean |', '|---|---|---|---|']
        for title, part in (('instead of', p['usual']), ('to', p['pick']), ('chance in the playouts higher by, points:',
                                                                            p['lead'])):
            lines += [f"| {title} {k} | {x['games']} | {x['seats']} | {show(x['gain'])} |"
                      for k, x in part.items() if x['games']]
        lines += ['', '## Costs and checks', '', '| thinking | playouts | seconds on one core | slowest tenth from |',
                  '|---|---|---|---|']
        names = dict(deep='opening, deep', lean='opening, lean', plan='one change of plan')
        lines += [f"| {names[k]} | {x['playouts']:.0f} | {x['seconds']:.0f} | {x['slow']:.0f} |"
                  for k, x in t['cost'].items()]
        lines += ['', '| player | chance after 16 rounds of the real games | won |', '|---|---|---|']
        lines += [f"| {a} | {percent(v['chance'], False)} | {percent(v['won'], False)} |"
                  for a, v in c['claimed'].items()]
        lines += ['', f"Checked once more: {c['rows']} rows, {c['picks']} with other picks, largest difference of a "
                  f"chance {c['chances']:.1e}."]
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
    """Does the new worker play the games of round 6, and is a guessed board blind to what is hidden?"""
    run = folder(args)
    plan, began = settle(run, args), time.time()
    source = league.HOME / plan['source']
    out = dict(time=datetime.now().isoformat(), python=sys.version.split()[0], numpy=np.__version__,
               platform=platform.platform(), cpus=os.cpu_count(), memoryGb=league.memory_gb(), checks=[])
    def check(name, ok, **more):
        out['checks'].append(dict(name=name, ok=bool(ok), **more))
        say(run, f"{'ok  ' if ok else 'FAIL'} {name} {json.dumps(more, default=league.plain)}")
    rows = sorted(player.rows_of(source, 'trial').values(), key=lambda r: r['total'])
    value, theirs = network(run), source / 'networks' / 'all.json'
    # A checkout may change the line ends of the file, so its content is compared.
    check('the records and the network of round 6 are there', rows and theirs.exists() and
          league.read_json(theirs) == league.read_json(NETWORK), seats=len(rows), run=str(source))
    old = league.read_json(source / 'preflight.json') if (source / 'preflight.json').exists() else {}
    out['workers'] = args.workers or old.get('workers') or max(1, min(4, (os.cpu_count() or 2) - 1))
    pool = open_pool(run, args, out['workers'])
    ask = lambda label, tasks: pool.run([dict(request=t) for t in tasks], label)
    errors = lambda results: [str(e)[:600] for _, e in results if e][:2]
    try:
        out['node'] = pool.info.get('node')
        league.write_json(run / 'fields.json', {k: pool.info[k + 'Fields'] for k in ('board', 'seat', 'mark', 'play')})
        # 1. The quickest seat of every kind of match, with the opening that `deep` has picked there.
        quick, tasks, ms = {}, [], []
        for r in rows:
            quick.setdefault(r['group'], r)
        for r in quick.values():
            arm = r['picks']['wide']
            i = r['options'].index(arm)
            real, thought = ([p for p in r[k] if p[OPTION] == i][:2] for k in ('played', 'thought'))
            tasks.append((dict(op='repeat', j=r['j'], seat=r['seat'], arm=arm, look=r['look'], value=value,
                               salts=[r['score'][p[DICE]] for p in real],
                               streams=[r['streams'][p[DICE]] for p in thought]), real, thought))
            ms += [p[MS] for p in real]
        results = ask('games', [t for t, *_ in tasks])
        equal = lambda new, was: (new['hash'], new['how'], new['at']) == (was[HASH], was[HOW], was[AT]) and \
            abs(new['chance'] - was[CHANCE]) < player.PORT
        same = [r is not None and all(equal(a, b) for k, was in (('games', real), ('playouts', thought))
                                      for a, b in zip(r[k], was, strict=True))
                for (r, _), (_, real, thought) in zip(results, tasks)]
        check('the worker plays the games and the playouts of round 6', tasks and all(same), seats=len(tasks),
              errors=errors(results))
        done = [g for r, _ in results if r for g in r['games']]
        check('a seat that keeps its plan plays the same game', done and all(g['steady'] for g in done) and
              any(g['round'] for g in done), games=len(done), rounds=sorted({g['round'] for g in done if g['round']}))
        out['pace'] = float(sum(g['ms'] for g in done) / max(1, sum(ms))) if len(done) == len(ms) else None
        # 2. Boards that the seat has to guess, on the quickest maps with fog.
        dark = [r for r in rows if r['fog'] != 'off' and not r['picks']['wide'].startswith('old/')][:8]
        results = ask('blind', [dict(op='blind', j=r['j'], seat=r['seat'], arm=r['picks']['wide'],
                                     salt=r['score'][0], streams=[5, 9]) for r in dark])
        guesses = [r or {} for r, _ in results]
        check('a guessed board does not depend on what is hidden', guesses and all(r.get('equal') for r in guesses)
              and any(r.get('apart') for r in guesses), seats=len(dark), errors=errors(results))
        # 3. A whole trial in small, on maps of round 6. Its dice are no records of anything.
        brief = {**plan, 'look': 6, 'until': 9, 'first': 2, 'second': 1, 'keep': 2, 'lean': [[0, 1], [3, 2], [2, 3]],
                 'plans': [[0, 1], [2, 2]], 'score': 2}
        results = ask('trial', [request(brief, r, value) for r in quick.values()])
        done = [r for r, _ in results if r]
        thought = [x for r in done for x in r['replans']]
        lost = [x['error'] for x in thought if x['error']]
        check('a trial runs, and its playouts lead to its picks', len(done) == len(quick) and thought and not lost and
              all(decide(brief, r) == chosen(r) for r in done), seats=len(quick), decisions=len(thought),
              errors=errors(results) + lost[:2])
    finally:
        pool.close()
    out['ok'] = all(c['ok'] for c in out['checks'])
    out['seconds'] = time.time() - began
    league.write_json(run / 'preflight.json', out)
    say(run, f"preflight {'passed' if out['ok'] else 'FAILED'}: {run / 'preflight.json'}")
    if out['ok'] and out['pace']:
        say(run, f"use {out['workers']} workers. A game takes {out['pace']:.2f} times as long as in round 6.")
    return 0 if out['ok'] else 1


def everything(args):
    """All steps in order, after a preflight that passed. A step that fails does not stop the later ones."""
    run, wrong = folder(args), []
    checked = run / 'preflight.json'
    if not checked.exists() or not league.read_json(checked).get('ok'):
        say(run, f"all: {'the preflight FAILED' if checked.exists() else 'no preflight yet'}. Nothing was started. "
                 f'Run `preflight --run {run.name}` first.')
        return 1
    for step in (trial, report, bundle):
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
    """One zip with everything a reviewer needs. With --boards 0 it leaves out the recorded boards."""
    run = folder(args)
    target = run / f"round7-{run.name}-{datetime.now().strftime('%Y%m%d-%H%M%S')}.zip"
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('environment.json', league.dumps(league.environment([run.name])))
        z.writestr('code.diff', league.shell('git', 'diff', 'HEAD', '--', 'scripts', 'tests'))
        for file in ('plan.json', 'fields.json', 'preflight.json', 'value.json', 'networks/all.json', 'trial.jsonl',
                     'summary.json', 'report.md', 'errors.jsonl', 'log.txt'):
            if (run / file).exists():
                z.write(run / file, file)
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
    steps = dict(preflight=preflight, trial=trial, report=report, bundle=bundle, all=everything)
    for name, call in steps.items():
        p = sub.add_parser(name, help=(call.__doc__ or name).splitlines()[0], allow_abbrev=False)
        p.add_argument('--run', default='r7', help=f'folder of the results under {league.HOME}')
        p.add_argument('--workers', type=int, default=0, help='Node processes, default the advice of the preflight')
        p.add_argument('--game_timeout', type=float, default=10800, help='seconds before a request is abandoned')
        p.set_defaults(deadline=None, hours=0.)
        if name not in ('report', 'bundle'):
            p.add_argument('--source', default=None, help=f"run of round 6, default {PLAN['source']}")
            p.add_argument('--maps', default=None, help=f"maps of the trial, default {PLAN['maps']}")
        if name in ('trial', 'all'):
            p.add_argument('--trial', type=int, default=COUNTS['trial'], help=f"seats, default {COUNTS['trial']}")
            p.add_argument('--hours', type=float, default=0., help='start no further seat after this many hours')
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
