"""Checks for the playouts of round 5. No game engine is started.

The commands run with tests/mistvale-rl-league-toy-playouts.mjs, a stand-in worker whose options have known chances to
win. The branching itself is checked by tests/mistvale-rl-league-playouts.test.mjs and by the preflight.
"""
import contextlib
import io
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import time
import unittest
import zipfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import mistvale_rl_league as league
import mistvale_rl_league_playouts as playouts
import mistvale_rl_league_value as value

NODE = shutil.which('node')
TOY = ROOT / 'tests' / 'mistvale-rl-league-toy-playouts.mjs'
FIELDS = dict(board=['round', 'left', 'limit', 'players', 'living', 'seat', 'city', 'eliminate', 'fogAll', 'fogSome',
                     'size', 'richness', 'actions', 'phase'],
              seat=['alive', 'units', 'hp', 'power', 'volley', 'gold', 'income', 'villages', 'sources', 'buildings',
                    'leaderHp', 'heroes', 'foeNear', 'turn', 'race'])


class States(unittest.TestCase):
    def test_the_order_is_fixed_fair_and_free_of_held_out_maps(self):
        for kind in playouts.KINDS:
            states = playouts.order(playouts.PLAN, kind)
            self.assertEqual(states, playouts.order(playouts.PLAN, kind))
            pairs = [(s['j'], s['seat']) for s in states]
            self.assertEqual(len(set(pairs)), len(pairs))
            self.assertEqual(len(pairs), 94 * (2 + 3 + 4))      # every seat of the 282 training maps
            self.assertTrue(all(s['seat'] < 2 + s['j'] % 3 for s in states))
            held = set(league.ranges(league.EVAL_MAPS)) | set(league.ranges(league.PROBE_MAPS))
            self.assertFalse(held & {j for j, _ in pairs})
            self.assertLess(max(j for j, _ in pairs), league.CONFIRM_FROM)
            # Any first part has the players in the proportion of their seats. No map comes twice before all maps
            # of its size have come.
            for n in (45, 90, 200):
                part = states[:n]
                for players in (2, 3, 4):
                    own = [s['j'] for s in part if 2 + s['j'] % 3 == players]
                    self.assertLessEqual(abs(len(own) - n * players / 9), 1)
                    if len(own) <= 94:
                        self.assertEqual(len(set(own)), len(own))
        rounds = [s['round'] for s in playouts.order(playouts.PLAN, 'middle')[:240]]
        self.assertTrue(all(abs(rounds.count(r) - 60) <= 3 for r in playouts.PLAN['rounds']))

    def test_dice_belong_to_the_state_and_the_stage(self):
        first, second = (playouts.salts(playouts.PLAN, 'middle-36-0-5', stage) for stage in (1, 2))
        self.assertEqual((len(first), len(second)), (8, 16))
        self.assertEqual(len(set(first) | set(second)), 24)
        self.assertTrue(all(0 < s < 2 ** 32 for s in first + second))
        self.assertEqual(first, playouts.salts(playouts.PLAN, 'middle-36-0-5', 1))
        self.assertFalse(set(first) & set(playouts.salts(playouts.PLAN, 'middle-36-0-10', 1)))

    def test_skipped_and_failed_states_give_way_to_the_next_of_the_order(self):
        plan = playouts.PLAN
        names = [s['name'] for s in playouts.order(plan, 'middle')]
        todo = lambda rows, failed, n: [s['name'] for s in playouts.missing(plan, rows, failed, 'middle', n)]
        self.assertEqual(todo({}, {}, 3), names[:3])
        rows = {names[0]: dict(), names[1]: dict(skipped='out')}
        self.assertEqual(todo(rows, {}, 3), names[2:4])
        self.assertEqual(todo(rows, {names[2]: 1}, 3), names[2:4])     # one more try
        self.assertEqual(todo(rows, {names[2]: 2}, 3), names[3:5])
        self.assertEqual(todo(rows, {}, 1), [])


class Tables(unittest.TestCase):
    def test_a_choice_is_scored_by_dice_that_did_not_make_it(self):
        # Option 1 wins the first two dice, option 0 the other two.
        won = np.array([[0, 0, 1, 1], [1, 1, 0, 0.]])
        self.assertEqual(playouts.split(won, won, 0, 2), np.mean([0 - 1, 0]))
        # Dice of the pick only: nothing is left to read the gain from.
        self.assertIsNone(playouts.split(won, won, 0, 4))
        # A tie keeps the usual choice, whichever row it is.
        self.assertEqual(playouts.split(np.array([[1, 0], [0, 1.]]), np.ones((2, 2)), 1, 1), 0)
        # A better score than the games themselves: the network names option 1 every time.
        won = np.array([[0, 1, 0, 0], [1, 1, 1, 0.]])
        score = np.array([[0] * 4, [1] * 4])
        self.assertAlmostEqual(playouts.split(won, score, 0, 2), np.mean([1 / 2 - 0, 2 / 2 - 1 / 2]))

    def test_a_gain_is_read_from_shared_dice(self):
        rows = [dict(options=['a', 'b', 'c'], salts=[7, 8, 9], plays=[
            [0, 1, 0, 1], [0, 2, 1, 1], [0, 2, 2, 1], [1, 2, 1, 0], [1, 2, 2, 1]]),
            dict(options=['a', 'b', 'c'], salts=[8, 9], plays=[[2, 2, 0, 0], [2, 2, 1, 0]])]
        dice = playouts.fresh(*rows)
        self.assertEqual(dice, dict(a={8: 1, 9: 1}, b={8: 0, 9: 1}, c={8: 0, 9: 0}))
        self.assertEqual(playouts.gain(dice, 'a', 'b'), .5)
        self.assertEqual(playouts.gain(dice, 'c', 'a'), -1)
        self.assertEqual(playouts.gain({}, 'a', 'a'), 0)
        self.assertIsNone(playouts.gain(dice, 'a', 'z'))

    def test_the_interval_takes_a_map_as_one_unit(self):
        rows = [(1, .5), (1, .5), (2, 0.), (3, -.25), (4, None)]
        stat = playouts.interval(rows)
        self.assertEqual((stat['n'], stat['maps']), (4, 3))
        self.assertAlmostEqual(stat['diff'], .1875)
        var = 3 / 2 * ((1 - 2 * .1875) ** 2 + .1875 ** 2 + (.25 + .1875) ** 2) / 16
        self.assertAlmostEqual(stat['se'], var ** .5)
        self.assertAlmostEqual(stat['ci'][1] - stat['diff'], 4.303 * var ** .5)

    def test_the_kept_share_is_a_ratio_of_sums(self):
        rows = [(j, .1 + .01 * (j % 3), .06) for j in range(60)]
        out = playouts.kept(rows)
        self.assertAlmostEqual(out['ratio'], .06 / .11)
        self.assertTrue(out['ci'][0] < out['ratio'] < out['ci'][1] < .6)
        self.assertIsNone(playouts.kept([(1, -.1, .2)])['ratio'])
        self.assertIsNone(playouts.kept([])['ratio'])

    def test_the_readings_follow_the_lines(self):
        def read(kind, diff, low, network=None, states=240):
            entry = dict(table=dict(all=dict(states=states, gain=dict(diff=diff, ci=[low, diff * 2 - low]))))
            if network is not None:
                entry['network'] = dict(waiting=0, rows=[(j, .1, .1 * network) for j in range(12)])
            return playouts.readings({kind: entry})
        self.assertEqual(read('opening', .031, .001)['opening'], 'PASS')
        self.assertEqual(read('opening', .031, -.001)['opening'], 'FAIL')
        self.assertEqual(read('opening', .029, .02)['opening'], 'FAIL')
        self.assertEqual(read('middle', .021, .001)['middle'], 'PASS')
        self.assertEqual(read('middle', .021, -.001)['middle'], 'MORE')
        self.assertEqual(read('middle', .012, .005)['middle'], 'MORE')
        self.assertEqual(read('middle', .009, .005)['middle'], 'FAIL')
        self.assertEqual(read('middle', .012, .005, states=480)['middle'], 'FAIL')      # a sample grows once
        self.assertEqual(read('middle', .009, .005)['network'], 'NOT NEEDED')
        self.assertEqual(read('middle', .03, .01)['network'], 'WAIT')
        self.assertEqual(read('middle', .03, .01, .55)['network'], 'PASS')
        self.assertEqual(read('middle', .03, .01, .45)['network'], 'FAIL')
        for kind in ('opening', 'middle', 'network', 'shoal'):
            self.assertTrue(playouts.MEANING[kind]['PASS'])
        self.assertEqual(playouts.readings(dict(shoal=dict(diffCi=[.01, .05])))['shoal'], 'PASS')
        self.assertEqual(playouts.readings(dict(shoal=dict(diffCi=[-.01, .05])))['shoal'], 'OPEN')

    def test_the_speed_of_a_test_leaves_out_the_time_without_enough_games(self):
        # Two workers, four games of 10 s of reference work. The last one starts at 20 s.
        games = [('a', 0, 10), ('b', 0, 20), ('c', 10, 20), ('d', 20, 40)]
        self.assertAlmostEqual(playouts.throughput(games, dict(a=10, b=10, c=10, d=10)), 30 / 20)
        self.assertEqual(playouts.throughput(games[:1], dict(a=10)), 0)


class Network(unittest.TestCase):
    @staticmethod
    def boards(n, seed=3):
        """Positions where the seat with the largest share of `power` tends to win and the other fields say nothing."""
        rng = np.random.default_rng(seed)
        players = rng.integers(2, 5, n)
        board = np.zeros((n, len(FIELDS['board'])))
        seats = np.zeros((n, 4, len(FIELDS['seat'])))
        for i, k in enumerate(FIELDS['board']):
            board[:, i] = dict(limit=40, players=players, living=players, size=3).get(k, rng.integers(0, 2, n))
        board[:, 0] = rng.integers(1, 40, n)
        board[:, 1] = 40 - board[:, 0]
        at = FIELDS['seat'].index
        for i, k in enumerate(FIELDS['seat']):
            seats[:, :, i] = rng.integers(0, 6, (n, 4)) if k == 'race' else rng.gamma(3, 10, (n, 4))
        seats[:, :, at('alive')] = 1
        seats[np.arange(4) >= players[:, None]] = 0
        chance = seats[:, :, at('power')] ** 2
        chance /= chance.sum(1, keepdims=True)
        winner = np.array([rng.choice(4, p=c) for c in chance])
        winner[rng.random(n) < .04] = -1
        return board, seats, winner

    def test_the_gradient_against_finite_differences(self):
        board, seats, winner = self.boards(40)
        d = value.prepare(board, seats, winner, np.arange(40) // 4, FIELDS)
        d = value.standardized(d, np.arange(40))
        rng = np.random.default_rng(5)
        width, extra = d['x'].shape[2], d['c'].shape[1]
        p = dict(u=rng.normal(size=width) * .1, c=rng.normal(size=extra) * .1, d=np.float64(-.5),
                 W=rng.normal(size=(width, 7)) * .2, b=rng.normal(size=7) * .2, w=rng.normal(size=7) * .3)
        run = lambda q: value.loss_and_gradient(q, d['x'].astype(float), d['alive'], d['c'].astype(float), d['target'],
                                                d['weight'].astype(float), .01)
        _, g = run(p)
        for k in p:
            flat = np.atleast_1d(np.asarray(p[k], float)).reshape(-1)
            for i in rng.permutation(flat.size)[:12]:
                def shifted(e):
                    x = np.array(p[k], float, copy=True)
                    x.reshape(-1)[i] += e
                    return run({**p, k: x})[0]
                self.assertAlmostEqual((shifted(1e-5) - shifted(-1e-5)) / 2e-5, np.asarray(g[k]).reshape(-1)[i], 6, k)

    def test_chances_add_up_and_a_seat_that_is_out_has_none(self):
        board, seats, winner = self.boards(200)
        d = value.prepare(board, seats, winner, np.arange(200), FIELDS)
        d = value.standardized(d, np.arange(200))
        p, loss, _ = value.fit(d, np.arange(150), np.arange(150, 200), 8, 1, epochs=3)
        q, _ = value.chances(p, d['x'], d['alive'], d['c'])
        np.testing.assert_allclose(q.sum(1), 1, rtol=1e-5)
        self.assertEqual(float(q[:, :4][~d['alive']].max(initial=0)), 0)

    def test_the_lead_is_taken_over_the_strongest_other_seat(self):
        board, seats, _ = self.boards(1)
        seats[0, :, FIELDS['seat'].index('alive')] = [1, 1, 1, 0]
        seats[0, :, FIELDS['seat'].index('power')] = [10, 30, 20, 0]
        x, _, _, names = value.design(board, seats, FIELDS)
        np.testing.assert_allclose(x[0, :, names.index('lead/power')],
                                   [np.log(11 / 31), np.log(31 / 21), np.log(21 / 31), 0], rtol=1e-5)
        np.testing.assert_allclose(x[0, :, names.index('share/power')], [1 / 6, 1 / 2, 1 / 3, 0], rtol=1e-5)

    def test_it_learns_who_wins_and_never_sees_the_fold_it_values(self):
        board, seats, winner = self.boards(3000)
        state, fold = np.arange(3000) // 3, (np.arange(3000) // 3) % 3
        d = value.prepare(board, seats, winner, state, FIELDS)
        options = dict(folds=3, sizes=(0, 8), epochs=40, batch=256, rate=.01)
        chance, chosen = value.out_of_sample(d, fold, **options)
        loss = lambda q: -np.log(np.maximum(q[np.arange(3000), d['target']], 1e-9)).mean()
        # Even chances cost 1.053 on these boards, the chances that drew the winners 0.926.
        self.assertLess(loss(chance), .96)
        self.assertEqual([c['rows'] for c in chosen], [1002, 999, 999])
        # Other winners in a fold change nothing in the chances of that fold.
        other = dict(d, target=np.where(fold == 1, 0, d['target']))
        again, _ = value.out_of_sample(other, fold, **options)
        np.testing.assert_array_equal(again[fold == 1], chance[fold == 1])
        self.assertGreater(np.abs(again[fold == 0] - chance[fold == 0]).max(), .01)


class Commands(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.home, league.HOME = league.HOME, Path(self.folder.name)
        self.bank, league.BANK = league.BANK, Path(self.folder.name) / 'no-bank'
        # Boards and networks that a test can afford.
        self.plan, playouts.PLAN = playouts.PLAN, dict(playouts.PLAN, marks=[2, 5, 8, 12])
        self.fit, playouts.FIT = playouts.FIT, dict(sizes=(0, 6), epochs=12, batch=512, rate=.02)
        for name in ('MISTVALE_LEAGUE_WORKER', 'MISTVALE_PLAYOUT_WORKER'):
            os.environ[name] = json.dumps([NODE, str(TOY)])

    def tearDown(self):
        league.HOME, league.BANK, playouts.PLAN, playouts.FIT = self.home, self.bank, self.plan, self.fit
        for name in ('MISTVALE_LEAGUE_WORKER', 'MISTVALE_PLAYOUT_WORKER', 'MISTVALE_TOY'):
            os.environ.pop(name, None)
        self.folder.cleanup()

    def passed(self, run='r5'):
        league.write_json(league.HOME / run / 'preflight.json', dict(ok=True, workers=2))

    def call(self, *argv, toy=None):
        os.environ['MISTVALE_TOY'] = json.dumps(toy or {})
        with contextlib.redirect_stdout(io.StringIO()) as out, contextlib.redirect_stderr(io.StringIO()):
            code = playouts.main([str(a) for a in argv])
        return code, out.getvalue()

    def test_equal_options_show_no_gain_although_the_pick_looks_better(self):
        words = ('measure', '--workers', 2, '--opening', 180, '--middle', 60)
        self.assertEqual(self.call(*words, toy=dict(spread=0, out=.2))[0], 0)
        out = playouts.summarize(league.HOME / 'r5')
        row = out['opening']['table']['all']
        self.assertEqual((row['states'], out['counts']['middle']['states']), (180, 60))
        self.assertGreater(out['counts']['middle']['skipped'], 3)
        self.assertGreater(row['claimed'], .1)                      # the dice that chose flatter the choice
        self.assertLess(abs(row['gain']['diff']), 3.2 * row['gain']['se'])
        self.assertEqual(out['readings'], dict(opening='FAIL', middle=out['readings']['middle'], network='NOT NEEDED',
                                               shoal='WAIT'))
        for m in ('1', '2', '4'):
            few = out['opening']['curve'][m]['end']
            self.assertLess(abs(few['diff']), 3.2 * few['se'])

    def test_all_steps_find_a_real_gain_and_the_network_keeps_it(self):
        words = ('all', '--opening', 60, '--middle', 60, '--confirm_maps', '32400-32435')
        run = league.HOME / 'r5'
        code, text = self.call(*words)
        self.assertEqual((code, 'no preflight yet' in text, (run / 'states.jsonl').exists()), (1, True, False))
        self.passed()
        code, text = self.call(*words)
        self.assertEqual(code, 0, text)
        out = league.read_json(run / 'summary.json')
        self.assertEqual(out['readings'], dict(opening='PASS', middle='PASS', network='PASS', shoal='PASS'))
        for kind in playouts.KINDS:
            row, network = out[kind]['table']['all'], out[kind]['network']
            self.assertGreater(row['gain']['diff'], .05)
            self.assertGreater(row['claimed'], row['gain']['diff'])
            self.assertEqual((network['waiting'], network['states']), (0, 60))
            self.assertEqual(sum(r['states'] for name, r in out[kind]['table'].items() if 'players' in name), 60)
        self.assertTrue(all(q['network'] < q['even'] for h, q in out['quality'].items() if q['n'] > 500))
        # Chances of the positions are out of sample, so every map of a fold is missing from its networks.
        self.assertEqual(sum(f['rows'] for f in out['folds']), league.read_json(run / 'value.json')['positions'])
        text = (run / 'report.md').read_text(encoding='utf8')
        for part in ('**PASS**', '## Shoal on new maps', '## Opening', '## Middle game', 'It keeps', '| 4 |'):
            self.assertIn(part, text)
        # The ledger of the confirmation maps holds one look, however often the command is repeated.
        self.assertEqual(self.call('confirm', '--confirm_maps', '32400-32435')[0], 0)
        ledger = league.read_rows(league.HOME / 'confirm.jsonl')
        self.assertEqual([(r['policy'], r['maps'], r['v1312']['n']) for r in ledger], [('Shoal', '32400-32435', 108)])
        with zipfile.ZipFile(next(run.glob('round5-r5-*.zip'))) as z:
            names = z.namelist()
            self.assertEqual(sum(n.startswith('positions/') for n in names), 120)
            for name in ('environment.json', 'code.diff', 'plan.json', 'fields.json', 'states.jsonl', 'verify.jsonl',
                         'value.json', 'confirm-shoal.jsonl', 'confirm.json', 'confirm-ledger.jsonl', 'summary.json',
                         'report.md', 'log.txt'):
                self.assertIn(name, names)
            self.assertIn('scripts/mistvale_rl_league_playouts.py', json.loads(z.read('environment.json'))['files'])
        # Everything is there: a second call plays nothing.
        before = (run / 'states.jsonl').read_bytes(), (run / 'verify.jsonl').read_bytes()
        self.assertIn('every state has been played', self.call('measure', '--opening', 60, '--middle', 60)[1])
        self.assertIn('nothing left to play', self.call('verify')[1])
        self.assertEqual(before, ((run / 'states.jsonl').read_bytes(), (run / 'verify.jsonl').read_bytes()))

    def test_a_network_that_cannot_read_the_board_keeps_little(self):
        self.call('measure', '--workers', 2, '--opening', 60, '--middle', 0, toy=dict(clear=0))
        self.call('value')
        self.assertEqual(playouts.summarize(league.HOME / 'r5')['readings'].get('network'), 'WAIT')
        self.call('verify', toy=dict(clear=0))
        out = playouts.summarize(league.HOME / 'r5')
        self.assertEqual(out['readings'], dict(opening='PASS', network='FAIL', shoal='WAIT'))
        self.assertLess(out['kept']['ratio'], .5)

    def test_a_run_goes_on_where_it_was_stopped(self):
        words = ('measure', '--workers', 2, '--opening', 9, '--middle', 9)
        self.call(*words, '--run', 'whole')
        code, text = self.call(*words, '--run', 'parts', '--hours', 1e-9, toy=dict(slow=20))
        self.assertEqual(code, 0)
        self.assertIn('stopped with', text)
        path = league.HOME / 'parts' / 'states.jsonl'
        self.assertLess(len(league.read_rows(path)), 9)
        # A crash in the middle of a line.
        with open(path, 'a', encoding='utf8') as file:
            file.write('{"name":"opening-3')
        self.call(*words, '--run', 'parts')
        rows = [playouts.rows_of(league.HOME / run) for run in ('whole', 'parts')]
        self.assertEqual(rows[0].keys(), rows[1].keys())
        self.assertEqual(len(rows[0]), 18)
        for name, row in rows[0].items():
            self.assertEqual(row['plays'], rows[1][name]['plays'])
            boards = playouts.positions(league.HOME / 'parts', [row], self.fields())[0]
            self.assertEqual(row['records'], len(boards) + 1)      # and the board of the decision itself

    @staticmethod
    def fields():
        pool = league.Pool(1, league.HOME / 'logs', 30, [NODE, str(TOY)])
        try:
            return {k: pool.info[k + 'Fields'] for k in ('board', 'seat', 'mark', 'play')}
        finally:
            pool.close()

    def test_a_state_that_fails_twice_is_passed_over_and_reported(self):
        bad = playouts.order(playouts.PLAN, 'opening')[2]['name']
        code, text = self.call('measure', '--workers', 2, '--opening', 6, '--middle', 0, toy=dict(fail=bad))
        run = league.HOME / 'r5'
        self.assertEqual(code, 0)
        self.assertEqual([e['name'] for e in league.read_rows(run / 'errors.jsonl')], [bad, bad])
        names = [s['name'] for s in playouts.order(playouts.PLAN, 'opening')[:7]]
        self.assertEqual(sorted(playouts.rows_of(run)), sorted(set(names) - {bad}))
        self.assertIn('This state always fails', text)
        self.assertEqual(playouts.summarize(run)['errors'], 2)

    def test_one_command_at_a_time_works_on_a_run(self):
        run = league.HOME / 'r5'
        run.mkdir()
        with playouts.alone(run):
            with self.assertRaisesRegex(RuntimeError, 'Another command'):
                self.call('measure', '--workers', 1, '--opening', 1, '--middle', 0)
            self.assertFalse((run / 'plan.json').exists())
        self.assertEqual(self.call('measure', '--workers', 1, '--opening', 1, '--middle', 0)[0], 0)

    def test_a_run_keeps_its_plan(self):
        self.call('measure', '--workers', 1, '--opening', 1, '--middle', 0, '--first', 3, '--second', 4)
        row = next(iter(playouts.rows_of(league.HOME / 'r5').values()))
        self.assertEqual((row['first'], len(row['salts'])), (3, 7))
        with self.assertRaisesRegex(ValueError, 'another first'):
            self.call('measure', '--opening', 2, '--middle', 0, '--first', 8)
        with self.assertRaisesRegex(ValueError, 'confirmation maps'):
            self.call('measure', '--run', 'other', '--maps', '36-83,32400')

    def test_no_result_of_shoal_before_every_map_is_there(self):
        words, run = ('confirm', '--workers', 2, '--confirm_maps', '32400-32411'), league.HOME / 'r5'
        path = run / 'confirm-shoal.jsonl'
        code, text = self.call(*words, toy=dict(fail='release-32405'))
        self.assertEqual((code, len(league.read_rows(path))), (1, 11))
        self.assertIn('1 maps are missing', text)
        self.assertEqual(len(league.read_rows(run / 'errors.jsonl')), 2)        # played once more, and failed again
        self.call('measure', '--workers', 1, '--opening', 2, '--middle', 0)
        self.assertEqual(playouts.summarize(run)['readings']['shoal'], 'WAIT')
        self.assertFalse((league.HOME / 'confirm.jsonl').exists())
        code, text = self.call(*words)
        self.assertEqual((code, len(league.read_rows(path))), (0, 12))
        self.assertNotEqual(playouts.summarize(run)['readings']['shoal'], 'WAIT')
        table = playouts.shoal_table(league.read_rows(path))
        self.assertEqual(table['n'], sum(2 + j % 3 for j in range(32400, 32412)))
        self.assertEqual(table['wins'] - table['base'], table['gains'] - table['drops'])
        self.assertIn(f"Shoal {table['wins']}/{table['n']}", text)

    def test_new_maps_are_registered_before_they_are_used(self):
        self.archive, league.EVOLUTION = league.EVOLUTION, league.HOME
        league.BANK.mkdir()
        (league.BANK / 'page-0.json').write_text('{}', encoding='utf8')
        kept, playouts.REGISTER = playouts.REGISTER, f"""
import {{existsSync,writeFileSync}} from 'node:fs';
const bank={json.dumps(str(league.BANK))};
for(const page of process.argv.slice(1)){{
  if(page==='903')throw Error('Repeated terrain');
  if(!existsSync(bank+'/asked')){{
    writeFileSync(bank+'/asked','');
    throw Error('Trainer already active, PID 7');
  }}
  const maps=[{{config:{{seed:+page}},terrain:'t'+page}}];
  writeFileSync(bank+'/page-'+page+'.json',JSON.stringify({{manifest:{{maps}}}}));
  console.log('page '+page+' registered');
}}"""
        waits, sleep = [], playouts.time.sleep
        playouts.time.sleep = waits.append
        try:
            code, text = self.call('confirm', '--workers', 1, '--confirm_maps', '32400-32402,32436')
            self.assertEqual(code, 0)
            self.assertIn('registering 2 new pages of maps, 900 to 901', text)
            self.assertIn('page 901 registered', text)
            self.assertIn(60, waits)            # the first try met another task of the archive
            again = self.call('confirm', '--workers', 1, '--confirm_maps', '32400-32402,32436')[1]
            self.assertNotIn('registering', again)
            with self.assertRaisesRegex(RuntimeError, 'Repeated terrain'):
                self.call('confirm', '--confirm_maps', '32508')
            league.write_json(league.HOME / 'rl' / 'options-panel' / 'manifest.json',
                              dict(maps=[dict(config=dict(seed=5), terrain='t901')]))
            with self.assertRaisesRegex(RuntimeError, 'Page 901 holds a map that an earlier evaluation has used'):
                self.call('confirm', '--confirm_maps', '32400-32402,32436')
        finally:
            playouts.REGISTER, playouts.time.sleep, league.EVOLUTION = kept, sleep, self.archive
        self.assertEqual(len(league.read_rows(league.HOME / 'confirm.jsonl')), 1)

    def test_the_preflight_compares_games_and_advises_the_workers(self):
        words = ('preflight', '--workers', 2, '--speed', '1,2', '--speed_games', 6)
        code, text = self.call(*words)
        out = league.read_json(league.HOME / 'r5' / 'preflight.json')
        self.assertEqual(code, 0, text)
        self.assertEqual(len(out['checks']), 10)
        self.assertEqual([t['workers'] for t in out['speed']], [1, 2])
        self.assertIn(out['workers'], (1, 2))
        self.assertIn(f"use --workers {out['workers']}", text)
        # Another engine than that of the reference games, here and in round 3.
        seed = league.CONFIG['eval_seed']
        league.write_json(league.HOME / 'noise' / 'eval-control.json',
                          {f'{playouts.CHECKS[0]}/{seed}': dict(hash='ab')})
        code, text = self.call(*words, '--run', 'wrong', toy=dict(wrong=True))
        self.assertIn('FAIL the engine plays the games of round 3', text)
        self.assertEqual(code, 1)
        self.assertIn('preflight FAILED', text)
        self.assertEqual(self.call('all', '--run', 'wrong')[0], 1)
        self.assertEqual(league.read_json(league.HOME / 'wrong' / 'preflight.json')['speed'], [])

    def test_a_failing_step_does_not_stop_the_others(self):
        failing = dict(fail=playouts.order(playouts.PLAN, 'opening')[0]['name'])
        self.passed()
        kept, playouts.confirm.__globals__['confirm'] = playouts.confirm, lambda args: 1 / 0
        try:
            code, text = self.call('all', '--workers', 2, '--opening', 12, '--middle', 12, toy=failing)
        finally:
            playouts.confirm = kept
        self.assertEqual(code, 1)
        self.assertIn('confirm FAILED: ZeroDivisionError', text)
        self.assertIn('finished with problems in: confirm', text)
        self.assertTrue((league.HOME / 'r5' / 'report.md').exists())
        self.assertEqual(len(list((league.HOME / 'r5').glob('*.zip'))), 1)


if __name__ == '__main__':
    unittest.main()
