"""Checks for the player of round 6. No game engine is started.

The commands run with tests/mistvale-rl-league-toy-playouts.mjs, a stand-in worker whose options have known chances to
win. It chooses with the real scripts/mistvale-rl-league-choice.mjs and reads the network with the real
scripts/mistvale-rl-league-chances.mjs. The engine itself is checked by the preflight on the training machine.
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
import time
from types import SimpleNamespace
import unittest
import zipfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import mistvale_rl_league as league
import mistvale_rl_league_player as player
import mistvale_rl_league_playouts as playouts
import mistvale_rl_league_value as value

NODE = shutil.which('node')
TOY = ROOT / 'tests' / 'mistvale-rl-league-toy-playouts.mjs'
WORKERS = ('MISTVALE_LEAGUE_WORKER', 'MISTVALE_PLAYOUT_WORKER', 'MISTVALE_PLAYER_WORKER')


def node(code, data):
    done = subprocess.run([NODE, '--input-type=module', '-e', code], cwd=ROOT, input=json.dumps(data), text=True,
                          capture_output=True, encoding='utf-8')
    if done.returncode:
        raise AssertionError(done.stderr)
    return json.loads(done.stdout)


class Network(unittest.TestCase):
    """The same network in Python and in JavaScript."""

    @staticmethod
    def fields():
        return node("""import {boardFields,seatFields} from './scripts/mistvale-rl-league-ledger.mjs'
            console.log(JSON.stringify({board:boardFields,seat:seatFields}))""", None)

    def test_both_languages_read_a_board_alike(self):
        fields, rng, n = self.fields(), np.random.default_rng(4), 60
        players = rng.integers(2, 5, n)
        board = rng.gamma(2, 5, (n, len(fields['board'])))
        for k, high in dict(city=2, eliminate=2, fogAll=2, fogSome=2, phase=4, richness=4).items():
            board[:, fields['board'].index(k)] = rng.integers(0, high, n)
        board[:, fields['board'].index('players')] = players
        seats = rng.gamma(1, 20, (n, 4, len(fields['seat'])))
        seats[:, :, fields['seat'].index('race')] = rng.integers(0, 6, (n, 4))
        seats[:, :, fields['seat'].index('alive')] = rng.random((n, 4)) < .8
        seats[:, 0, fields['seat'].index('alive')] = 1
        seats[:, 1, fields['seat'].index('power')] = seats[:, 0, fields['seat'].index('power')]     # two leaders
        seats[np.arange(4) >= players[:, None]] = 0
        x, alive, c, names = value.design(board, seats, fields)
        def member(hidden):
            p = dict(u=rng.normal(size=x.shape[2]) * .1, c=rng.normal(size=c.shape[1]) * .1, d=np.float64(-2))
            if hidden:
                p.update(W=rng.normal(size=(x.shape[2], hidden)) * .1, b=rng.normal(size=hidden),
                         w=rng.normal(size=hidden) * .3)
            return p
        by = value.scales(dict(x=x, alive=alive, c=c), np.arange(n))
        by['sd'][3] = 0         # a column that never changed counts for nothing
        file = value.export(dict(members=[member(0), member(5)], by=by), fields, names, made='test')
        mine = value.judge(json.loads(json.dumps(file)), board, seats)
        rows = [[*b.tolist(), *s[:p].reshape(-1).tolist()] for b, s, p in zip(board, seats, players)]
        code = """import {readFileSync} from 'node:fs'
            import {reader} from './scripts/mistvale-rl-league-chances.mjs'
            const {file,rows}=JSON.parse(readFileSync(0,'utf8')),read=reader(file)
            console.log(JSON.stringify(rows.map(r=>read(r))))"""
        theirs = node(code, dict(file=file, rows=rows))
        for q, a, k in zip(theirs, mine, players):
            np.testing.assert_allclose(q, [*a[:k], a[4]], atol=1e-6)
        self.assertGreater(mine[:, :4].std(), .1)
        with self.assertRaisesRegex(AssertionError, 'The network has other inputs'):
            node(code, dict(file=dict(file, names=names[::-1]), rows=rows))

    def test_a_team_never_sees_its_fold(self):
        rng, n = np.random.default_rng(2), 400
        d = dict(x=rng.normal(size=(n, 4, 6)).astype(np.float32), alive=np.ones((n, 4), bool),
                 c=rng.normal(size=(n, 3)).astype(np.float32), target=rng.integers(0, 4, n), weight=np.ones(n))
        fold = np.arange(n) % 4
        options = dict(folds=4, sizes=(0, 4), epochs=3, batch=64)
        one = value.committee(d, fold, 1, **options)
        two = value.committee(dict(d, target=np.where(fold == 1, 0, d['target'])), fold, 1, **options)
        for a, b in zip(one['members'], two['members']):
            for k in a:
                np.testing.assert_array_equal(a[k], b[k])
        self.assertEqual((len(one['members']), len(value.committee(d, fold, 4, **options)['members'])), (3, 4))
        # The chances of round 5 are those of its teams.
        chance, _ = value.out_of_sample(d, fold, **options)
        x, c = value.scaled(d['x'], d['alive'], d['c'], one['by'])
        mine = np.mean([value.chances(p, x, d['alive'], c)[0] for p in one['members']], 0)
        np.testing.assert_allclose(mine[fold == 1], chance[fold == 1], atol=1e-6)


class Rules(unittest.TestCase):
    def test_every_pick_can_be_found_again(self):
        """choose() in JavaScript and decide() in Python, on chances with many ties and twins."""
        code = """import {readFileSync} from 'node:fs'
            import {choose} from './scripts/mistvale-rl-league-choice.mjs'
            console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(({chance,hash,names,...rest})=>{
              const thought=[]
              const found=choose(rest,(o,d)=>{
                const i=names.indexOf(o)
                thought.push([i,d,'look',chance[i][d],17,hash[i][d],1])
                return {chance:chance[i][d],hash:hash[i][d]}
              })
              return {...found,archived:rest.archived.length,usual:rest.usual,thought}
            })))"""
        rng, plan = np.random.default_rng(8), dict(player.PLAN, keep=3)
        names, cases = ['a', 'b', 'c', 'd', 'e', 'x', 'y', 'z'], []
        for k in range(200):
            chance = np.round(rng.random((8, 8)), 6) if k % 2 else rng.integers(0, 3, (8, 8)) / 10
            hash_ = [[f'{rng.integers(1 << 30):x}' for _ in range(8)] for _ in range(8)]
            if k % 3 == 0:          # y plays the games of b, and e those of a under the first dice
                chance[6], hash_[6] = chance[1], hash_[1]
                chance[4, :4], hash_[4][:4] = chance[0, :4], hash_[0][:4]
            cases.append(dict(names=names, archived=names[:5], extra=names[5:], usual=names[k % 5], dice=[4, 4],
                              keep=3, bonus=.05, chance=np.asarray(chance).tolist(), hash=hash_))
        rows = node(code, cases)
        for case, row in zip(cases, rows):
            self.assertEqual(player.decide(plan, row), player.chosen(row))
            played = [(i, d) for i, d, *_ in row['thought']]
            self.assertEqual(len(set(played)), len(played))
            for k in ('archived', 'wide'):
                self.assertLessEqual(len(row['finalists'][k]), 3)
                own = row['finalists'][k]
                self.assertEqual(len({tuple(case['hash'][names.index(o)][:4]) for o in own}), len(own))     # no twins
            self.assertIn(row['picks']['archived'], names[:5])
        self.assertGreater(sum(r['picks']['archived'] != r['picks']['wide'] for r in rows), 20)
        # Another pick is noticed.
        wrong = copy.deepcopy(rows[0])
        wrong['picks']['wide'] = next(o for o in names if o != wrong['picks']['wide'])
        self.assertNotEqual(player.decide(plan, wrong), player.chosen(wrong))

    def test_the_wider_menu_pairs_routes_where_towns_are_limited(self):
        limited, open_ = node("""import {wider} from './scripts/mistvale-rl-league-choice.mjs'
            console.log(JSON.stringify([wider('leaders/limited/3'),wider('leaders/open/3')]))""", None)
        self.assertEqual(limited[:4], ['guild+caravan', 'guild+foundry', 'line+caravan', 'line+foundry'])
        self.assertEqual(limited[4:], open_)
        self.assertEqual((len(open_), len(set(limited))), (7, 11))

    def test_a_tie_keeps_the_usual_choice_and_a_bonus_favours_it(self):
        row = dict(options=['a', 'b', 'c'], usual='b')
        self.assertEqual(player.pick(np.array([[1, 0], [1, 0], [0, 0.]]), row), 'b')
        self.assertEqual(player.pick(np.array([[.5, .56], [.5, .5], [0, 0.]]), row), 'a')
        self.assertEqual(player.pick(np.array([[.5, .56], [.5, .5], [0, 0.]]), row, .05), 'b')

    def test_a_playout_is_worth_its_result_or_the_word_of_the_network(self):
        row = dict(name='x', options=['a', 'b'])
        plays = [[0, 0, 'look', None, 9, 'h', 1], [1, 0, 'end', 1, 5, 'h', 1]]
        head, chance = np.array([[0, 4, 0], [0, 8, 0], [1, 4, 0]]), [.2, .3, .6]
        out = player.tables(row, plays, head, chance, [4, 8])
        self.assertEqual([out[4].tolist(), out[8].tolist()], [[[.2], [.6]], [[.3], [1]]])
        with self.assertRaisesRegex(ValueError, 'neither a board nor a result'):
            player.tables(row, plays, head[[0, 2]], [.2, .6], [4, 8])

    def test_the_seats_are_new_maps_in_a_fair_order(self):
        states = player.seats(player.PLAN)[:player.COUNTS['trial']]
        self.assertEqual(len({s['name'] for s in states}), 360)
        maps = {s['j'] for s in states}
        self.assertGreater(min(maps), 32759)
        self.assertFalse(maps & set(league.ranges(playouts.CONFIRM)))
        self.assertFalse(maps & set(league.ranges(playouts.PLAN['maps'])))
        for p in (2, 3, 4):
            self.assertLessEqual(abs(sum(2 + s['j'] % 3 == p for s in states) - 40 * p), 1)
        streams = [player.words(player.PLAN, s['name'], use, 8) for s in states[:20] for use in ('first', 'score')]
        self.assertEqual(len({w for x in streams for w in x}), 320)

    def test_the_readings_follow_the_lines(self):
        stat = lambda diff, low: dict(diff=diff, ci=[low, 2 * diff - low])
        def read(gain=(0, -1), wide=(0, -1), played=player.COUNTS, middle=None, fast=None, waiting=0):
            out = dict(counts=played, trial=dict(table=dict(all=dict(gain=stat(*gain), wide=stat(*wide)))))
            if middle:
                out['middle'] = dict(table=dict(all=dict(gain=stat(*middle), waiting=waiting)))
            if fast:
                out['fast'] = dict(look=16, ways={way: dict(marks={'16': dict(gain=stat(*x[:2]))},
                                                            kept=dict(ratio=x[2]), waiting=waiting)
                                                  for way, x in fast.items()})
            return player.readings(out)
        self.assertEqual(read((.031, .001))['player'], 'PASS')
        self.assertEqual(read((.031, -.001))['player'], 'FAIL')
        self.assertEqual(read((.029, .02))['player'], 'FAIL')
        few = dict(trial=323, middle=215, fast=179)
        self.assertEqual(read((.031, .001), played=few), dict(player='WAIT', wide='WAIT'))
        self.assertEqual(read(wide=(.01, .001))['wide'], 'PASS')
        self.assertEqual(read(wide=(.04, -.001))['wide'], 'KEEP')
        self.assertEqual(read(middle=(.01, .001))['middle'], 'PASS')
        self.assertEqual(read(middle=(.03, -.001))['middle'], 'FAIL')
        self.assertEqual(read(middle=(.01, .001), waiting=24)['middle'], 'PASS')
        self.assertEqual(read(middle=(.01, .001), waiting=25)['middle'], 'WAIT')
        self.assertEqual(read(middle=(.01, .001), played=few)['middle'], 'WAIT')
        good, poor, flat = (.05, .01, .6), (.05, .01, .4), (.05, -.01, .9)
        self.assertEqual(read(fast=dict(all=good, mixed=good))['fast'], 'ALL')
        self.assertEqual(read(fast=dict(all=poor, mixed=good))['fast'], 'MIXED')
        self.assertEqual(read(fast=dict(all=flat, mixed=poor))['fast'], 'FAIL')
        self.assertEqual(read(fast=dict(all=good, mixed=good), waiting=21)['fast'], 'WAIT')
        self.assertEqual(read(fast=dict(all=good, mixed=good), played=few)['fast'], 'WAIT')
        for key, texts in player.MEANING.items():
            self.assertTrue(all(texts.values()), key)


class Commands(unittest.TestCase):
    """Every command against the toy. Round 5 is played and the networks are trained once for all of them."""
    COUNT = 45

    @classmethod
    def setUpClass(cls):
        cls.stage = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        cls.keep = league.HOME, league.BANK, playouts.PLAN, playouts.FIT, player.PLAN, player.COUNTS
        league.HOME, league.BANK = Path(cls.stage.name), Path(cls.stage.name) / 'no-bank'
        # A game of the toy lasts ten rounds or more, so the network has to value every playout.
        playouts.PLAN = dict(playouts.PLAN, marks=[2, 4, 6, 8])
        playouts.FIT = dict(sizes=(0, 4), epochs=5, batch=256, rate=.02)
        player.PLAN = dict(player.PLAN, look=6, marks=[2, 4, 6, 8], reach=6, steps=[2, 4, 6, 8])
        player.COUNTS = dict(trial=cls.COUNT, middle=cls.COUNT, fast=cls.COUNT)
        for name in WORKERS:
            os.environ[name] = json.dumps([NODE, str(TOY)])
        with contextlib.redirect_stdout(io.StringIO()):
            for words in (('measure', '--opening', cls.COUNT, '--middle', cls.COUNT), ('value',), ('verify',)):
                if playouts.main([*map(str, words), '--workers', '3']):
                    raise AssertionError(words)
            ready = league.HOME / 'ready'
            ready.mkdir()
            league.write_json(ready / 'preflight.json', dict(ok=True, workers=3))
            shutil.copy(league.HOME / 'r5' / 'fields.json', ready / 'fields.json')
            if player.main(['value', '--run', 'ready']):
                raise AssertionError('value')

    @classmethod
    def tearDownClass(cls):
        league.HOME, league.BANK, playouts.PLAN, playouts.FIT, player.PLAN, player.COUNTS = cls.keep
        for name in (*WORKERS, 'MISTVALE_TOY'):
            os.environ.pop(name, None)
        cls.stage.cleanup()

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        league.HOME = Path(self.folder.name)
        shutil.copytree(Path(self.stage.name) / 'r5', league.HOME / 'r5')
        self.run_ = league.HOME / 'r6'

    def tearDown(self):
        self.folder.cleanup()

    def call(self, *argv, toy=None):
        os.environ['MISTVALE_TOY'] = json.dumps(toy or {})
        with contextlib.redirect_stdout(io.StringIO()) as out, contextlib.redirect_stderr(io.StringIO()):
            code = player.main([str(a) for a in argv])
        return code, out.getvalue()

    def ready(self):
        """A run whose preflight has passed and whose networks are trained."""
        shutil.copytree(Path(self.stage.name) / 'ready', self.run_)

    def test_all_steps_find_a_real_gain(self):
        code, text = self.call('all')
        self.assertEqual((code, 'no preflight yet' in text, (self.run_ / 'trial.jsonl').exists()), (1, True, False))
        code, text = self.call('preflight', '--workers', 3)
        self.assertEqual(code, 0, text)
        code, text = self.call('all')
        self.assertEqual(code, 0, text)
        out = league.read_json(self.run_ / 'summary.json')
        self.assertEqual(out['readings'], dict(player='PASS', wide=out['readings']['wide'], middle='PASS', fast='ALL'))
        row = out['trial']['table']['all']
        self.assertGreater(row['gain']['diff'], .05)
        self.assertGreater(row['gainWide']['diff'], row['gain']['diff'] - .03)
        self.assertAlmostEqual(row['gain']['diff'] + row['shoal']['diff'], row['base']['diff'])
        self.assertAlmostEqual(row['gain']['diff'] + row['wide']['diff'], row['gainWide']['diff'])
        self.assertEqual((out['trial']['checks']['picks'], out['trial']['checks']['rows']), (0, 45))
        self.assertLess(out['trial']['checks']['chances'], 1e-4)
        self.assertLess(max(out['value']['port'].values()), 1e-5)
        self.assertLess(out['trial']['network']['loss'], out['trial']['network']['even'])
        self.assertGreater(out['trial']['cost']['wide']['playouts'], out['trial']['cost']['archived']['playouts'] + 40)
        self.assertEqual(sum(c['wide'] for c in out['trial']['options'].values()), 45)
        self.assertEqual(sum(r['states'] for name, r in out['trial']['table'].items() if 'players' in name), 45)
        self.assertEqual(sum(r['states'] for name, r in out['middle']['table'].items() if 'round' in name), 45)
        # The networks of the folds are those of round 5: the same training, with the same losses at its end.
        old = league.read_json(league.HOME / 'r5' / 'value.json')
        self.assertEqual(out['value']['folds'][:5], old['folds'])
        self.assertEqual(out['value']['quality'], old['quality'])
        text = (self.run_ / 'report.md').read_text(encoding='utf8')
        for part in ('**PASS**', '## Trial', '(new)', '## Middle game', '## Fast playouts', '## Network',
                     'eliminate/limited'):
            self.assertIn(part, text)
        self.assertNotIn('waits for verify', text)
        # One look at the new maps, however often the command is repeated, and nothing is played twice.
        files = ['trial.jsonl', 'middle.jsonl', 'fast.jsonl', 'verify.jsonl']
        before = [(self.run_ / f).read_bytes() for f in files]
        for step in ('value', 'trial', 'middle', 'fast', 'verify'):
            code, text = self.call(step)
            self.assertEqual(code, 0, text)
        self.assertEqual(before, [(self.run_ / f).read_bytes() for f in files])
        ledger = league.read_rows(league.HOME / 'confirm.jsonl')
        self.assertEqual([(r['run'], r['maps'], r['v1312']['n']) for r in ledger], [('r6', '32760-33119', 360)])
        with zipfile.ZipFile(next(self.run_.glob('round6-r6-*.zip'))) as z:
            names = z.namelist()
            self.assertEqual(sum(n.startswith('boards/') for n in names), 45 * (2 + 1 + 2))
            self.assertEqual(sum(n.startswith('networks/') for n in names), 6)
            for name in ('environment.json', 'code.diff', 'plan.json', 'fields.json', 'preflight.json', 'value.json',
                         *files, 'summary.json', 'report.md', 'log.txt', 'confirm-ledger.jsonl'):
                self.assertIn(name, names)
            self.assertIn('scripts/mistvale-rl-league-choice.mjs', json.loads(z.read('environment.json'))['files'])

    def test_equal_openings_show_no_gain(self):
        self.ready()
        self.assertEqual(self.call('trial', '--trial', 120, toy=dict(spread=0, clear=0))[0], 0)
        row = player.summarize(self.run_)['trial']['table']['all']
        self.assertGreater(row['changed']['archived'], .2)
        for k in ('gain', 'wide', 'gainWide', 'base'):
            self.assertLess(abs(row[k]['diff']), 3.2 * row[k]['se'])

    def test_a_dull_way_of_playing_fast_fails_and_the_other_takes_its_place(self):
        self.ready()
        self.assertEqual(self.call('fast', toy=dict(dull='all'))[0], 0)
        self.assertEqual(player.summarize(self.run_)['readings'], dict(fast='WAIT'))
        self.assertEqual(self.call('verify')[0], 0)
        out = player.summarize(self.run_)
        self.assertEqual(out['readings'], dict(fast='MIXED'))
        self.assertLess(out['fast']['ways']['all']['kept']['ratio'], .5)

    def test_a_pick_is_judged_by_games_that_did_not_make_it(self):
        self.ready()
        self.call('middle', '--middle', 6)
        choices = player.Choices(self.run_)
        row = choices.rows['middle'][0]
        s = choices.items[row['name']]
        other = next(o for o in row['options'] if o not in (row['usual'], s['pick']))
        i, u = (s['options'].index(o) for o in (other, row['usual']))
        # The dice of round 5's comparison do not know this option yet, its first dice do.
        self.assertIsNone(choices.later(row, other))
        self.assertAlmostEqual(choices.gain(row, other), s['won'][i].mean() - s['won'][u].mean())
        self.assertEqual(choices.gain(row, row['usual']), 0)
        if s['pick'] != row['usual']:
            both = s['dice'][s['pick']].keys() & s['dice'][row['usual']].keys()
            self.assertEqual(len(both), 16)
            whole = 8 * (s['won'][s['options'].index(s['pick'])].mean() - s['won'][u].mean())
            self.assertAlmostEqual(choices.gain(row, s['pick']), (whole + 16 * choices.later(row, s['pick'])) / 24)

    def test_a_run_goes_on_where_it_was_stopped(self):
        self.ready()
        shutil.copytree(self.run_, league.HOME / 'whole')
        self.assertEqual(self.call('trial', '--run', 'whole', '--trial', 12)[0], 0)
        (league.HOME / 'confirm.jsonl').unlink()        # the other run may look at the same maps in this test
        code, text = self.call('trial', '--trial', 12, '--hours', 1e-4, toy=dict(slow=150))
        self.assertEqual(code, 0)
        self.assertIn('stopped with', text)
        path = self.run_ / 'trial.jsonl'
        self.assertLess(len(league.read_rows(path)), 12)
        with open(path, 'a', encoding='utf8') as file:
            file.write('{"name":"trial-3')          # a crash in the middle of a line
        self.assertEqual(self.call('trial', '--trial', 12)[0], 0)
        rows = [player.rows_of(league.HOME / run, 'trial') for run in ('whole', 'r6')]
        self.assertEqual(sorted(rows[0]), sorted(rows[1]))
        for name, row in rows[0].items():
            for k in ('thought', 'played', 'picks', 'finalists'):
                self.assertEqual(row[k], rows[1][name][k])

    def test_a_state_that_ends_after_the_time_is_up_is_kept(self):
        self.run_.mkdir()
        states = [dict(name=f'trial-{j}-0', j=j, seat=0) for j in range(5)]
        args = SimpleNamespace(deadline=time.time() + 60)
        class Pool:
            """Three workers. The time is up with the first result, while the other two are still at it."""
            nodes = range(3)
            def run(self, tasks, label, enough):
                done = [dict(j=t['request']['j'], seat=0, total=1000) for t in tasks[:3]]
                args.deadline = time.time() - 1
                assert enough(done[0])
                return [(stats, None) for stats in done] + [(None, league.SKIPPED)] * (len(tasks) - 3)
            def close(self):
                pass
        with contextlib.redirect_stdout(io.StringIO()) as out:
            code = player.work(self.run_, args, 'trial', states, lambda s: dict(j=s['j']), lambda *_: Pool())
        self.assertEqual((code, list(player.rows_of(self.run_, 'trial'))), (0, ['trial-0-0', 'trial-1-0', 'trial-2-0']))
        self.assertIn('stopped with 2 states left', out.getvalue())

    def test_a_state_that_fails_twice_is_reported_and_the_rest_is_played(self):
        self.ready()
        bad = player.seats(player.PLAN)[3]['name']
        code, text = self.call('trial', '--trial', 8, toy=dict(fail=bad))
        self.assertEqual((code, len(player.rows_of(self.run_, 'trial'))), (1, 7))
        self.assertEqual([e['name'] for e in league.read_rows(self.run_ / 'errors.jsonl')], [bad, bad])
        self.assertIn('This seat always fails', text)
        self.assertEqual(player.summarize(self.run_)['readings'], dict(player='WAIT', wide='WAIT'))
        self.assertEqual(self.call('trial', '--trial', 8)[0], 0)
        self.assertEqual([r['v1312']['n'] for r in league.read_rows(league.HOME / 'confirm.jsonl')], [56, 64])
        # Another run may not look at the same maps.
        shutil.copytree(self.run_, league.HOME / 'again', ignore=shutil.ignore_patterns('trial.jsonl'))
        with self.assertRaisesRegex(ValueError, 'Run r6 has looked at some of the maps 32760-33119 before'):
            self.call('trial', '--run', 'again', '--trial', 1)

    def test_wrong_picks_and_changed_networks_are_noticed(self):
        self.ready()
        self.call('trial', '--trial', 3)
        rows = league.read_rows(self.run_ / 'trial.jsonl')
        rows[1]['picks']['wide'] = next(o for o in rows[1]['options'] if o != rows[1]['picks']['wide'])
        (self.run_ / 'trial.jsonl').write_text('\n'.join(map(json.dumps, rows)) + '\n', encoding='utf8')
        code, text = self.call('trial', '--trial', 3)
        self.assertEqual(code, 1)
        self.assertIn('1 rows hold other picks', text)
        player.LOADED.clear()
        path = self.run_ / 'networks' / 'all.json'
        path.write_text(path.read_text(encoding='utf8') + '\n', encoding='utf8')
        with self.assertRaisesRegex(ValueError, 'is not the network that this run has trained'):
            self.call('trial', '--trial', 4)

    def test_the_preflight_stops_on_other_games_and_on_a_board_that_knows_too_much(self):
        code, text = self.call('preflight', '--workers', 3)
        out = league.read_json(self.run_ / 'preflight.json')
        self.assertEqual((code, len(out['checks']), out['workers']), (0, 7, 3), text)
        self.assertAlmostEqual(out['pace'], 1)
        code, text = self.call('preflight', '--run', 'other', '--workers', 3, toy=dict(wrong=True))
        self.assertEqual(code, 1)
        self.assertIn('FAIL the worker plays the games of round 5', text)
        self.assertIn('FAIL it finds the changes of plan of round 5', text)
        self.assertEqual(self.call('all', '--run', 'other')[0], 1)
        code, text = self.call('preflight', '--run', 'leaky', '--workers', 3, toy=dict(leaky=True))
        self.assertEqual(code, 1)
        self.assertEqual([c['name'] for c in league.read_json(league.HOME / 'leaky' / 'preflight.json')['checks']
                          if not c['ok']], ['a guessed board does not depend on what is hidden'])

    def test_a_run_keeps_its_plan_and_needs_round_5(self):
        with self.assertRaisesRegex(ValueError, 'nothing was trained on'):
            self.call('trial', '--maps', '36-40')
        with self.assertRaisesRegex(ValueError, 'Run `value` first'):
            self.call('trial', '--trial', 1)
        with self.assertRaisesRegex(ValueError, 'another maps'):
            self.call('trial', '--maps', '32760-32771')
        with self.assertRaisesRegex(ValueError, 'Unpack the bundle of round 5'):
            self.call('value', '--run', 'lost', '--source', 'nowhere')


if __name__ == '__main__':
    unittest.main()
