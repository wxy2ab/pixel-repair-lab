"""Checks for round 9, in which a network says which openings are worth a playout. No game engine is started.

The commands run with tests/mistvale-rl-league-toy-playouts.mjs, a stand-in worker whose openings have known chances to
win. How much of such a chance follows from the race of the seat can be set, and that is what a network can learn. The
engine itself is checked by the preflight on the training machine.
"""
import contextlib
import copy
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import mistvale_rl_league as league
import mistvale_rl_league_cast as cast
import mistvale_rl_league_guide as guide
import mistvale_rl_league_player as player
import mistvale_rl_league_playouts as playouts
import mistvale_rl_league_replan as replan
import mistvale_rl_league_worth as worth

NODE = shutil.which('node')
TOY = ROOT / 'tests' / 'mistvale-rl-league-toy-playouts.mjs'
WORKERS = ('MISTVALE_CAST_WORKER', 'MISTVALE_GUIDE_WORKER')
# Stands in for scripts/mistvale-rl-league-cast-maps.mjs. The rules are those that the stand-in worker tells.
PAGES = """for(const page of process.argv.slice(1).map(Number))console.log(JSON.stringify(Array.from({length:36},(_,k)=>{
  const j=36*page+k,players=2+k%3,at=r=>Math.imul(Math.imul(j+1,2654435761)^r+1,1597334677)>>>0
  const races=[0,1,2,3,4,5].sort((a,b)=>at(a)-at(b)).slice(0,players)
  return {i:468000+j,index:13000+page,players,seats:[...Array(players).keys()],terrain:'terrain of '+j,
    config:{seed:7*j+1,sides:players,races,mode:'war',victory:j%2?'leaders':'eliminate',
      fog:['off','partial','all'][j%7%3],size:3+j%5%2,richness:1+j%3,...j%2?{}:{townLimits:{build:1,train:2}}}}})))"""
ELDERS = ('old/v12d', 'old/v12b', 'old/v11', 'old/response', 'old/isolation', 'old/citadel', 'old/fork')


def node(code, data):
    done = subprocess.run([NODE, '--input-type=module', '-e', code], cwd=ROOT, input=json.dumps(data), text=True,
                          capture_output=True, encoding='utf-8')
    if done.returncode:
        raise AssertionError(done.stderr)
    return json.loads(done.stdout)


def asking(menu, wanted):
    """The random numbers with which a worker draws these openings from the menu."""
    left, words = list(menu), []
    for o in wanted:
        i = left.index(o)
        words.append(-(-(i << 32) // len(left)))
        left.pop(i)
    return words


def samples(ask, value, maps, look):
    """Some playouts and games of two even matches. The preflight on another machine has to repeat them.

    `ask` sends one request to a worker and returns its reply. The file tests/fixtures/mistvale-even-matches.json was
    made with the real engine on the machine of the reviewer.
    """
    out = dict(probes=[], games=[])
    for (j, m), older, salt in zip(maps.items(), (ELDERS[:4], (*ELDERS[4:], 'plan/levy')), (0, 77)):
        m, seat = guide.even(m), m['config']['races'].index(1) if 1 in m['config']['races'] else 0
        own = dict(j=j, seat=seat, map=m, look=look, streams=[1000 + j])
        seen = ask(dict(op='probe', value=value, words=[0, 0], **own))
        first = list(dict.fromkeys(['base', seen['usual']]))
        words = [0] * len(first) + asking([o for o in seen['menu'] if o not in first], older)
        seen = ask(dict(op='probe', value=value, words=words, **own))
        out['probes'].append(dict(own, words=words, options=seen['options'], plays=seen['plays']))
        tables = [[-1, *['base'] * m['players']],
                  [seat, *(older[0] if k == seat else 'base' for k in range(m['players']))]]
        own = dict(j=j, target=0, map=m, salt=salt, tables=tables)
        out['games'].append(dict(own, rows=ask(dict(op='games', **own))['rows']))
    return out


class Rules(unittest.TestCase):
    def test_the_driver_finds_the_picks_of_the_worker(self):
        rng, cases = np.random.default_rng(4), []
        for k in range(300):
            n, dice = int(rng.integers(2, 14)), 8
            chance = np.round(rng.random((n, dice)), 6)
            games = [[f'{i}/{d}' for d in range(dice)] for i in range(n)]
            for i in range(1, n):
                if rng.random() < .25:      # a twin of another opening, under all dice or only under the first ones
                    twin, until = int(rng.integers(i)), int(rng.integers(1, dice + 1))
                    chance[i, :until], games[i][:until] = chance[twin, :until], games[twin][:until]
            steps = [[int(rng.integers(0, 9)), d] for d in np.cumsum(rng.integers(1, 3, int(rng.integers(0, 5)))).tolist()]
            cases.append(dict(options=[f'o{i}' for i in range(n)], steps=steps, ratio=float(rng.choice([.1, .6, 3.])),
                              prior=np.round(rng.normal(0, .1, n), 6).tolist(), chance=chance.tolist(), games=games))
        found = node("""import {readFileSync} from 'node:fs'
            import {guided} from './scripts/mistvale-rl-league-choice.mjs'
            console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(({chance,games,...rule})=>{
              const asked=[],at=o=>rule.options.indexOf(o)
              const {pick,worth}=guided(rule,(o,d)=>(asked.push([at(o),d]),{chance:chance[at(o)][d],hash:games[at(o)][d]}))
              return [pick,asked,worth]})))""", cases)
        for c, (pick, asked, told) in zip(cases, found):
            plays = [[i, d, 'look', c['chance'][i][d], 17, c['games'][i][d], 1] for i, d in asked]
            rule = [c[k] for k in ('options', 'prior', 'steps', 'ratio')]
            mine, used, values = worth.guided(*rule, plays)
            self.assertEqual((mine, [p[:2] for p in used]), (pick, asked))
            self.assertLess(np.abs(np.array(values) - told).max(), 2e-6)
            if plays:
                with self.assertRaises(KeyError):
                    worth.guided(*rule, plays[:-1])

    def test_playouts_correct_the_network_and_need_not_be_everywhere(self):
        rule = lambda prior, steps, chances, ratio=.6: worth.guided(list('abc'), prior, steps, ratio, [
            [i, d, 'look', x, 17, f'{i}{d}', 1] for i, own in enumerate(chances) for d, x in enumerate(own)])
        # Without a playout the network decides, and the first of equals wins.
        self.assertEqual(rule([0, .1, .1], [], [])[:2], ('b', []))
        # An opening that has not been played wins when those that have been are worse than the network thought. What
        # counts are the differences between the openings, so one playout alone changes nothing.
        self.assertEqual(rule([.01, .1, 0], [[1, 1]], [[], [.1], []])[0], 'b')
        self.assertEqual(rule([.09, .1, .08], [[2, 1]], [[.9], [.1], []])[0], 'a')
        self.assertEqual(rule([.09, .1, .08], [[2, 1]], [[.2], [.2], []])[0], 'b')
        pick, used, told = rule([.05, .1, .09], [[2, 1]], [[], [.2], [.6]])
        self.assertEqual((pick, len(used), told[0]), ('c', 2, .05))
        # The more the network is worth, the less a playout.
        self.assertEqual(rule([.05, .1, .09], [[2, 1]], [[], [.6], [.601]], .01)[0], 'b')

    def test_the_network_says_the_same_in_both_languages(self):
        rng, cases = np.random.default_rng(6), []
        pick = lambda *x: x[int(rng.integers(len(x)))]
        options = ['base', 'early', 'guild+caravan', 'plan/levy', *ELDERS]
        for k in range(200):
            n, mode = int(rng.integers(2, 5)), pick('war', 'city')
            limits = {t: int(rng.integers(1, 4)) for t in worth.TOWN if rng.random() < .6}
            cases.append([dict(races=rng.permutation(6)[:n].tolist(), mode=mode, victory=pick('leaders', 'eliminate'),
                               fog=pick('off', 'partial', 'all'), size=pick(3, 4), richness=pick(1, 2, 3), even=True,
                               **(dict(townLimits=limits) if rng.random() < .7 else {}),
                               **(dict(buildings=pick(2, 6), project=pick('either', 'off', 'trade', 'beacon'))
                                  if mode == 'city' else {})), int(rng.integers(n)), pick(*options)])
        network = guide.blank(options)
        # An input that never changes in the matches that the network has learned from says nothing.
        network['sd'][3] = 0
        names, setups, values = node("""import {readFileSync} from 'node:fs'
            import {reader,setup,setupNames} from './scripts/mistvale-rl-league-worth.mjs'
            const {network,options,cases}=JSON.parse(readFileSync(0,'utf8')),read=reader(network)
            console.log(JSON.stringify([setupNames,cases.map(([config,seat])=>setup(config,seat)),
              cases.map(([config,seat,usual])=>read(config,seat,options,usual))]))""",
                                     dict(network=network, options=options, cases=cases))
        self.assertEqual(tuple(names), worth.SETUP)
        self.assertEqual(setups, [worth.setup(config, seat) for config, seat, _ in cases])
        told = np.array([worth.worth(network, config, seat, options, usual) for config, seat, usual in cases])
        self.assertLess(np.abs(told - values).max(), guide.CLOSE)
        self.assertGreater(told.std(), .01)
        self.assertLess(np.abs(told.mean(1)).max(), 1e-12)
        with self.assertRaisesRegex(ValueError, "never seen .'old/v99'"):
            worth.worth(network, *cases[0][:2], ['base', 'old/v99'], 'base')
        with self.assertRaisesRegex(ValueError, 'other inputs'):
            worth.worth(dict(network, inputs=['players/2']), *cases[0][:2], options, 'base')

    def rows(self, share, count=500, noise=.1):
        """Playouts of seats that win with one of three openings, depending on their race as far as `share` says."""
        rng, rows, configs = np.random.default_rng(3), [], {}
        options = ['base', 'early', 'late']
        for j in range(count):
            races = rng.permutation(6)[:2].tolist()
            configs[j] = dict(races=races, mode='war', victory='eliminate', fog='off', size=3, richness=1)
            own = share * np.array([0, .2, 0] if races[0] < 3 else [0, 0, .2]) + (1 - share) * rng.normal(0, .1, 3)
            rows.append(dict(j=j, seat=0, options=options, usual='early', plays=[
                [i, d, 'look', .4 + own[i] + noise * rng.normal(), 17, f'{i}{d}', 1]
                for d in range(1 + (j % 4 == 0)) for i in range(3)]))
        return rows, {j: dict(config=c) for j, c in configs.items()}

    def test_the_network_learns_what_the_match_says_and_nothing_else(self):
        tries = [dict(hidden=[8], epochs=20, members=1), dict(hidden=[8], epochs=1, members=1, rate=1e-5)]
        network, known = guide.study(*self.rows(1.), tries, lambda text: None)
        self.assertEqual((known['chosen'], known['seats'], known['playouts']), (tries[0], 500, 1875))
        self.assertGreater(known['told'], .8)
        self.assertLess(known['tries'][1]['told'], .2)
        self.assertLess(abs(known['noise'] - .1), .01)
        self.assertLess(abs(known['openings'] - (.2 ** 2 / 3) ** .5), .01)
        self.assertGreater(known['gain']['ci'][0], .15)
        for race, best in ((0, 'early'), (5, 'late')):
            told = worth.worth(network, dict(races=[race, 2], mode='war', victory='eliminate', fog='off', size=3,
                                             richness=1), 0, ['base', 'early', 'late'], 'early')
            self.assertEqual(['base', 'early', 'late'][told.argmax()], best)
        # Here every seat is different, and the network says that it knows nothing.
        _, known = guide.study(*self.rows(0.), [dict(hidden=[8], epochs=4, members=1)], lambda text: None)
        self.assertLess(abs(known['told']), .1)
        self.assertLess(abs(known['ratio'] - 1), .35)
        self.assertLess(known['gain']['ci'][0], .01)
        # Without a seat that has two sets of dice the noise is the one of the rounds before.
        rows, maps = self.rows(1.)
        once = [dict(r, plays=[p for p in r['plays'] if not p[1]]) for r in rows]
        _, known = guide.study(once, maps, tries[:1], lambda text: None)
        self.assertAlmostEqual(known['noise'], guide.NOISE)

    def test_nobody_has_used_the_maps(self):
        plan = guide.PLAN
        new, old = (set(league.ranges(plan[k])) for k in ('maps', 'lessons'))
        self.assertEqual((len(new), len(old)), (288, 5040))
        self.assertGreaterEqual(min(new), league.CONFIRM_FROM)
        self.assertLess(max(old), league.CONFIRM_FROM)
        for used in (playouts.CONFIRM, playouts.PLAN['maps'], player.PLAN['maps'], replan.PLAN['maps'],
                     cast.PLAN['maps']):
            self.assertFalse((new | old) & set(league.ranges(used)))
        # The value network has learned from the maps of round 5. These here are others.
        self.assertEqual({j // 36 for j in new}, set(range(940, 948)))
        self.assertEqual({j // 36 for j in old}, set(range(300, 440)))
        maps = {j: dict(players=2 + j % 3, config=dict(races=[j % 6, 1 + j % 6])) for j in sorted(old)}
        states = guide.matches(plan, maps)
        self.assertEqual(len({s['j'] for s in states}), plan['races'])
        # Only matches with the Duskborn are played in both ways.
        both = {j for j in maps if 1 in maps[j]['config']['races']}
        self.assertEqual({s['j'] for s in states if s['target'] == 'old'}, both & {s['j'] for s in states})
        # The seats of the training maps are drawn, all of them equally often.
        drawn = [guide.lesson(plan, maps, j)['seat'] for j in maps if j % 3 == 2]
        self.assertTrue(all(abs(drawn.count(k) - 420) < 70 for k in range(4)))
        requests = [guide.probing(plan, guide.lesson(plan, maps, j), None, maps[j]) for j in list(maps)[:800]]
        self.assertTrue(30 < sum(len(r['streams']) == 2 for r in requests) < 75)
        self.assertEqual({len(r['words']) for r in requests}, {16})
        words = [w for r in requests for w in (*r['words'], *r['streams'])]
        self.assertGreater(len(set(words)), len(words) - 5)
        self.assertTrue(all(r['map']['config']['even'] for r in requests))
        self.assertNotIn('even', maps[10800]['config'])

    def test_every_seat_has_its_games(self):
        picks = [dict(net='a', quick='b', lean='b', deep='old/v11'), dict(net='base', quick='a', lean='base', deep='a')]
        thought = {f'7-{k}': dict(picks=p) for k, p in enumerate(picks)}
        asked = guide.tables(thought, 7, 2)
        self.assertEqual(asked, {
            ('base', 'base'): {0: ['base'], 1: ['base', 'net', 'lean']}, ('a', 'base'): {0: ['net']},
            ('b', 'base'): {0: ['quick', 'lean']}, ('old/v11', 'base'): {0: ['deep']},
            ('base', 'a'): {1: ['quick', 'deep']}})
        self.assertEqual(cast.seating(asked)[:2], [[-1, 'base', 'base'], [0, 'a', 'base']])

    def test_the_readings_follow_the_lines(self):
        def read(net=.01, quick=-.02, deep=.01, played=288):
            stat = lambda low: dict(diff=0, ci=None if low is None else [low, 1])
            row = dict(over=dict(net=stat(net)), beside=dict(quick=stat(quick), deep=stat(deep)))
            return guide.readings(dict(counts=dict(maps=played, wanted=288), parts=dict(all=row)))
        self.assertEqual(read(), dict(deep='PASS', quick='PASS', net='PASS'))
        self.assertEqual(read(-.001, -.031, -.001), dict(deep='FAIL', quick='FAIL', net='FAIL'))
        self.assertEqual(read(None, None, None), dict(deep='FAIL', quick='FAIL', net='FAIL'))
        self.assertEqual(set(read(played=259).values()), {'WAIT'})
        self.assertEqual(set(read(played=260).values()), {'PASS'})
        self.assertEqual(guide.readings({}), {})
        for key, texts in guide.MEANING.items():
            self.assertEqual((set(texts), all(texts.values())), ({'PASS', 'FAIL', 'WAIT'}, True), key)


class Commands(unittest.TestCase):
    """Every command against the toy. The records of round 8 come from the same toy."""
    @classmethod
    def setUpClass(cls):
        cls.stage = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        cls.keep = league.HOME, league.BANK, cast.PLAN, guide.PLAN, guide.EVEN, guide.TRIES, guide.MEMBERS
        os.environ['MISTVALE_CAST_MAPS'] = json.dumps([NODE, '--input-type=module', '-e', PAGES])
        for name in WORKERS:
            os.environ[name] = json.dumps([NODE, str(TOY)])
        league.HOME, league.BANK = Path(cls.stage.name), Path(cls.stage.name) / 'no-bank'
        # A game of the toy lasts ten rounds or more, so the network has to value every playout.
        cast.PLAN = dict(cast.PLAN, look=6, stamp=cast.stamp(cast.compute(range(935, 940))))
        cls.maps = cast.compute([300, 301, 302, 303, 304, 305, 306, 307, 308, 309, 940, 941])
        cls.plan = cls.sized('33840-33911', '10800-11159', look=6, races=60, score=3)
        guide.TRIES, guide.MEMBERS = [dict(hidden=[16], epochs=20), dict(hidden=[16], epochs=2)], 2
        old = league.HOME / 'r8'
        for step in ('think', 'games'):
            with contextlib.redirect_stdout(io.StringIO()) as out:
                if cast.main([step, '--count', '12']):
                    raise AssertionError(out.getvalue())
        league.write_json(old / 'preflight.json', dict(ok=True, workers=3))
        (league.HOME / 'confirm.jsonl').unlink()
        # What the machine of the reviewer has seen.
        guide.EVEN = league.HOME / 'even.json'
        with contextlib.redirect_stdout(io.StringIO()):
            args = type('Args', (), dict(workers=1, game_timeout=60))
            pool = guide.open_pool(old, args)
            def ask(request):
                (reply, error), = pool.run([dict(request=request)], 'samples')
                if error:
                    raise AssertionError(error)
                return reply
            try:
                two = {j: cls.maps[j] for j in (10801, 10802)}
                league.write_json(guide.EVEN, samples(ask, replan.network(old), two, 6))
            finally:
                pool.close()

    @classmethod
    def sized(cls, maps, lessons, **more):
        """A plan with fewer maps."""
        some = lambda text: cast.stamp({j: cls.maps[j] for j in league.ranges(text)})
        return dict(cls.keep[3], maps=maps, stamp=some(maps), lessons=lessons, known=some(lessons), **more)

    @classmethod
    def tearDownClass(cls):
        league.HOME, league.BANK, cast.PLAN, guide.PLAN, guide.EVEN, guide.TRIES, guide.MEMBERS = cls.keep
        for name in (*WORKERS, 'MISTVALE_CAST_MAPS', 'MISTVALE_TOY'):
            os.environ.pop(name, None)
        cls.stage.cleanup()

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        league.HOME, guide.PLAN = Path(self.folder.name), self.plan
        shutil.copytree(Path(self.stage.name) / 'r8', league.HOME / 'r8')
        self.run_ = league.HOME / 'r9'

    def tearDown(self):
        self.folder.cleanup()

    def call(self, *argv, toy=None):
        os.environ['MISTVALE_TOY'] = json.dumps(toy or {})
        with contextlib.redirect_stdout(io.StringIO()) as out, contextlib.redirect_stderr(io.StringIO()):
            code = guide.main([str(a) for a in argv])
        return code, out.getvalue()

    def ready(self, **toy):
        code, text = self.call('preflight', toy=toy)
        self.assertEqual(code, 0, text)

    def rows(self, kind, run='r9'):
        return player.rows_of(league.HOME / run, kind)

    def small(self):
        guide.PLAN = self.sized('33840-33851', '10800-10835', look=6, races=9, score=2)

    def test_all_steps_find_out_what_the_races_need(self):
        code, text = self.call('all')
        self.assertEqual((code, 'no preflight yet' in text, (self.run_ / 'races.jsonl').exists()), (1, True, False))
        self.ready()
        out = league.read_json(self.run_ / 'preflight.json')
        self.assertEqual((len(out['checks']), out['workers'], out['pace']), (6, 3, 1))
        # The race decides most of what an opening is worth, and a single playout says little.
        toy = dict(known=.9, noise=.5)
        code, text = self.call('all', toy=toy)
        self.assertEqual(code, 0, text)
        out = league.read_json(self.run_ / 'summary.json')
        self.assertEqual(out['counts'], dict(seats=216, maps=72, wanted=72))
        self.assertGreater(out['network']['told'], .25)
        self.assertEqual(out['network']['chosen'], guide.TRIES[0])
        self.assertGreater(out['network']['gain']['ci'][0], .05)
        self.assertEqual(out['readings']['net'], 'PASS')
        row = out['parts']['all']
        self.assertAlmostEqual(row['rates']['base'], 1 / 3)
        for who in ('net', 'quick', 'deep'):
            self.assertAlmostEqual(row['over'][who]['diff'], row['beside'][who]['diff'] + row['over']['lean']['diff'])
        seats = lambda *names: sum(r['seats'] for name, r in out['parts'].items() if any(n in name for n in names))
        for names in (['players'], ['fog'], ['eliminate/limited', 'leaders/open']):
            self.assertEqual(seats(*names), 216, names)
        self.assertEqual(sum(r['seats'] for r in out['folk'].values()), 216)
        self.assertEqual([sum(x.values()) for x in out['kinds'].values()], [216] * 4)
        self.assertEqual(out['checks'], dict(seats=216, picks=0, deals=216, tables=0))
        self.assertEqual(out['games']['games'], sum(len(r['rows']) for r in self.rows('games').values()))
        cost = {who: c['playouts'] for who, c in out['cost'].items()}
        self.assertEqual(cost['net'], 0)
        self.assertTrue(16 <= cost['quick'] < 17 and 45 < cost['lean'] < 57 and 50 < cost['deep'] < 60, cost)
        self.assertEqual(set(out['claims']), {'quick', 'lean', 'deep'})
        # The races: 60 maps, those with the Duskborn twice, and somebody wins every game.
        races = out['races']
        self.assertEqual((races['maps'], races['games']), (60, len(self.rows('races'))))
        self.assertTrue(75 < races['games'] < 105)
        self.assertEqual(sum(r['seats'] for r in races['rows']), 180)
        self.assertAlmostEqual(sum(r['seats'] * r['after'][0] for r in races['rows']), 60)
        # What was collected: a few seats with two sets of dice, every opening somewhere.
        rows = self.rows('collect').values()
        self.assertEqual((len(rows), {len(r['options']) for r in rows}), (360, {16}))
        self.assertTrue(10 < sum(len(r['streams']) == 2 for r in rows) < 40)
        self.assertEqual(out['collected']['playouts'], sum(len(r['plays']) for r in rows))
        self.assertTrue(set(ELDERS) < set(out['collected']['openings']))
        text = (self.run_ / 'report.md').read_text(encoding='utf8')
        for part in ('**PASS**', '| Duskborn', '## The network', '## The races', '| old/v12d |', 'eliminate/limited'):
            self.assertIn(part, text)
        # One look at the new maps, however often the commands are repeated, and nothing is played twice.
        files = [self.run_ / f for f in ('races.jsonl', 'collect.jsonl', 'think.jsonl', 'games.jsonl', 'worth.json')]
        before = [f.read_bytes() for f in files]
        for step in ('races', 'collect', 'train', 'think', 'games'):
            code, text = self.call(step, toy=toy)
            self.assertEqual((code, 'has been played' in text or 'is there' in text), (0, True))
        self.assertEqual([f.read_bytes() for f in files], before)
        ledger = league.read_rows(league.HOME / 'confirm.jsonl')
        self.assertEqual([(r['run'], r['maps'], r['v1312']['n']) for r in ledger],
                         [('r9', '33840-33911', 0), ('r9', '33840-33911', 648)])
        self.assertAlmostEqual(ledger[1]['v1312']['diff'], row['over']['deep']['diff'])
        with zipfile.ZipFile(next(self.run_.glob('round9-r9-*.zip'))) as z:
            names = z.namelist()
            for name in ('environment.json', 'code.diff', 'plan.json', 'maps.json', 'lessons.json', 'preflight.json',
                         'value.json', 'worth.json', 'networks/all.json', 'networks/worth.json', 'races.jsonl',
                         'collect.jsonl', 'think.jsonl', 'games.jsonl', 'summary.json', 'report.md', 'log.txt',
                         'confirm-ledger.jsonl'):
                self.assertIn(name, names)
            files = json.loads(z.read('environment.json'))['files']
            for name in ('guide-worker.mjs', 'worth.mjs', 'choice.mjs'):
                self.assertIn('scripts/mistvale-rl-league-' + name, files)

    def test_a_run_goes_on_where_it_was_stopped(self):
        self.small()
        self.ready()
        shutil.copytree(self.run_, league.HOME / 'whole')
        code, text = self.call('all', '--run', 'whole')
        self.assertEqual(code, 0, text)
        # Nobody else may look at these maps.
        with self.assertRaisesRegex(ValueError, 'Run whole has looked at some of the maps 33840-33851 before'):
            self.call('think')
        (league.HOME / 'confirm.jsonl').unlink()
        # The network waits for nine tenths of the seats, and nobody chooses without a network.
        code, text = self.call('collect', '--hours', 2e-4, toy=dict(slow=150))
        self.assertEqual((code, 'stopped with' in text), (0, True))
        self.assertTrue(0 < len(self.rows('collect')) < 33)
        code, text = self.call('train')
        self.assertEqual((code, 'the network has to wait' in text), (1, True))
        with self.assertRaisesRegex(ValueError, 'Run `train` first'):
            self.call('think')
        code, text = self.call('all', '--hours', 1e-9)
        self.assertEqual((code, 'think: not started, the time is up' in text, (self.run_ / 'report.md').exists()),
                         (0, True, True))
        code, text = self.call('all')
        self.assertEqual(code, 0, text)
        for kind, count, keys in (('races', 9, ('rows',)), ('collect', 36, ('options', 'plays')),
                                  ('think', 36, ('picks', 'plays', 'prior')), ('games', 24, ('tables', 'rows', 'salt'))):
            rows = [self.rows(kind, run) for run in ('whole', 'r9')]
            self.assertEqual((len(rows[0]) >= count, sorted(rows[0])), (True, sorted(rows[1])))
            for name, row in rows[0].items():
                self.assertEqual([row[k] for k in keys], [rows[1][name][k] for k in keys])

    def test_a_seat_that_fails_leaves_out_its_map_only(self):
        self.small()
        self.ready()
        maps = {j: self.maps[j] for j in league.ranges('33840-33851')}
        bad, lost = cast.order(guide.PLAN, maps)[1], guide.lesson(guide.PLAN, self.maps, 10803)
        toy = dict(fail=f"probe-10803-{lost['seat']}")
        code, text = self.call('collect', toy=toy)
        self.assertEqual((code, len(self.rows('collect')), 'This seat always fails' in text), (1, 35, True))
        self.assertEqual(self.call('train')[0], 0)
        first = league.read_json(self.run_ / 'worth.json')
        code, text = self.call('think', toy=dict(fail=f'guide-{bad}-0'))
        self.assertEqual((code, len(self.rows('think'))), (1, 35))
        code, text = self.call('games')
        self.assertEqual((code, len(self.rows('games')), 'on 11 of 12 maps' in text), (0, 22, True))
        out = guide.summarize(self.run_)
        self.assertEqual((out['counts']['maps'], set(out['readings'].values())), (11, {'PASS', 'FAIL'} & set(
            out['readings'].values())))
        # The seat plays after all. The network has been used already, so it stays as it is.
        self.assertEqual(self.call('all')[0], 0)
        self.assertEqual((len(self.rows('collect')), league.read_json(self.run_ / 'worth.json')), (36, first))
        self.assertEqual(guide.summarize(self.run_)['counts']['maps'], 12)
        ledger = [r['v1312']['n'] for r in league.read_rows(league.HOME / 'confirm.jsonl')]
        self.assertEqual(ledger, [0, 2 * (36 - maps[bad]['players']), 72])

    def test_picks_and_games_that_do_not_belong_together_are_reported(self):
        self.small()
        self.ready()
        self.assertEqual(self.call('all')[0], 0)
        plan, rows = league.read_json(self.run_ / 'plan.json'), league.read_rows(self.run_ / 'think.jsonl')
        _, network, ratio = guide.learned(self.run_)
        maps = {j: self.maps[j] for j in league.ranges('33840-33851')}
        def noticed(spoil, row=rows[0]):
            row = copy.deepcopy(row)
            spoil(row)
            return not guide.sound(plan, network, ratio, maps, row)
        self.assertFalse(noticed(lambda r: None))
        for way in plan['ways']:
            self.assertTrue(noticed(lambda r: r['picks'].update({way: 'other'})), way)
        self.assertTrue(noticed(lambda r: r['plays'].pop()))
        self.assertTrue(noticed(lambda r: r['plays'].append([0, 7, 'look', .5, 7, 'more', 1])))
        self.assertTrue(noticed(lambda r: r['used'].update(quick=15)))
        self.assertTrue(noticed(lambda r: r['prior'].reverse()))
        self.assertTrue(noticed(lambda r: r['prior'].pop()))
        # An opening that nobody has taken on this seat, so that it needs games which have not been played.
        other = next(o for o in rows[0]['options'] if o not in ('base', *rows[0]['picks'].values()))
        rows[0]['picks']['deep'] = other
        (self.run_ / 'think.jsonl').write_text('\n'.join(map(json.dumps, rows)) + '\n', encoding='utf8')
        code, text = self.call('think')
        self.assertEqual((code, '1 rows hold other picks' in text), (1, True))
        code, text = self.call('games')
        self.assertEqual((code, '2 rows hold other games' in text), (1, True))
        out = guide.summarize(self.run_)
        self.assertEqual({k: out['checks'][k] for k in ('picks', 'tables')}, dict(picks=1, tables=2))
        self.assertEqual(out['counts']['maps'], 11)
        # A network that somebody has changed is not used.
        path = self.run_ / 'networks' / 'worth.json'
        path.write_text(path.read_text(encoding='utf8') + ' ', encoding='utf8')
        with self.assertRaisesRegex(ValueError, 'is not the network that this run has trained'):
            self.call('think')

    def failed(self, run, *argv, **toy):
        self.assertEqual(self.call('preflight', '--run', run, *argv, toy=toy)[0], 1)
        self.assertEqual(self.call('all', '--run', run)[0], 1)
        return [c['name'] for c in league.read_json(league.HOME / run / 'preflight.json')['checks'] if not c['ok']]

    def test_the_preflight_stops_on_other_games_and_on_other_maps(self):
        self.small()
        self.assertEqual(self.failed('other', wrong=True), [
            'the worker thinks and plays as in round 8',
            'even matches and the older openings are played as on the machine of the reviewer'])
        # A map that the reviewer has seen otherwise.
        plan, guide.PLAN = guide.PLAN, dict(guide.PLAN, known='another sum')
        maps = 'the maps are those of the reviewer, and nobody has used the new ones'
        self.assertEqual(self.failed('sum'), [maps])
        guide.PLAN = plan
        league.append_json(league.HOME / 'confirm.jsonl', dict(run='r7', maps='33850-33860'))
        self.assertEqual(self.failed('again'), [maps])
        (league.HOME / 'confirm.jsonl').unlink()
        # Without the records of round 8 there is nothing to compare with, and no quick map for the small round.
        self.assertEqual(len(self.failed('alone', '--source', 'nowhere')), 4)

    def test_a_run_keeps_its_plan_and_its_maps(self):
        self.small()
        self.ready()
        with self.assertRaisesRegex(ValueError, 'another source'):
            self.call('collect', '--source', 'r6')
        path = self.run_ / 'lessons.json'
        maps = league.read_json(path)
        maps['10803']['config']['seed'] += 1
        league.write_json(path, maps)
        with self.assertRaisesRegex(RuntimeError, 'other maps than the reviewer has computed'):
            self.call('collect')
        plan = league.read_json(self.run_ / 'plan.json')
        with self.assertRaisesRegex(ValueError, 'nothing was trained on'):
            cast.new_maps(self.run_, dict(plan, maps='10800-10803'))
        with self.assertRaisesRegex(ValueError, 'are not for training'):
            guide.lessons(self.run_, dict(plan, lessons='32390-32400'))


if __name__ == '__main__':
    unittest.main()
