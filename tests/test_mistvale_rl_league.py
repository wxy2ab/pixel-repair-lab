"""Checks for the league learner and trainer. No game engine is started.

The trainer tests drive the real trainer with tests/mistvale-rl-league-toy-worker.mjs,
a stand-in worker with a tiny network and a game that can be learned in seconds.
"""
import contextlib
import io
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import zipfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import mistvale_rl_league as league
import mistvale_rl_league_learn as learn
import mistvale_rl_numpy as rl

NODE = shutil.which('node')
TOY = ROOT / 'tests' / 'mistvale-rl-league-toy-worker.mjs'


def frames(w, b):
    """Scalar, double-precision oracle over real decisions and legal actions only."""
    for i, initial in enumerate(b['h']):
        h = initial.astype(float)
        for t, active in enumerate(b['active'][i]):
            if not active:
                break
            h = np.tanh(b['x'][i, t] @ w['W'] + h @ w['R'])
            z = np.r_[1.0, h]
            value = 1 / (1 + math.exp(-float(z @ w['V'][:, 0])))
            query = z @ w['K']
            scores = {j: float(b['bias'][i, t, j]) + float(np.tanh(f @ w['F']) @ query)
                      for j, f in enumerate(b['f'][i, t]) if b['bias'][i, t, j] > -1e8}
            if 'T' in w and b['shown'][i, t] and b['ppo'][i, t]:
                # The network's own bounded weight for the adviser's command.
                scores[int(b['label'][i, t])] += learn.TRUST_LIMIT * math.tanh(float(z @ w['T'][:, 0]) / learn.TRUST_LIMIT)
            high = max(scores.values())
            mass = {j: math.exp(s - high) for j, s in scores.items()}
            prob = {j: p / sum(mass.values()) for j, p in mass.items()}
            yield (i, t, math.log(prob[int(b['action'][i, t])]), value,
                   -sum(p * math.log(p) for p in prob.values()), max(prob, key=prob.get),
                   math.log(prob[int(b['label'][i, t])]))


def objective(w, b, clip, entropy, vf, bc, policy, teacher_value):
    total = 0.
    for i, t, logp, value, ent, _, shown in frames(w, b):
        target = float(b['target'][i, t])
        bce = -(target * math.log(value) + (1 - target) * math.log(1 - value))
        if b['ppo'][i, t]:
            if policy:
                adv = float(b['adv'][i, t])
                ratio = math.exp(logp - float(b['old'][i, t]))
                total += -min(adv * ratio, adv * min(1 + clip, max(1 - clip, ratio))) - entropy * ent
            total += vf * bce
        elif teacher_value:
            total += vf * bce
        # The command of v13.12 is imitated wherever it is known, also on the learner's own frames.
        if b['shown'][i, t]:
            total += bc * -shown
    return total / float(b['active'].sum())


def fixture(trust=False):
    """Three windows in double precision: a learner with hints, a teacher and a short learner without."""
    rng = np.random.default_rng(1207)
    noise = lambda *shape: rng.normal(size=shape)
    w = {k: v.astype(float) for k, v in learn.init(41, s=4, a=3, hidden=3, action=2).items()}
    w['K'] *= 6
    if trust:
        # Large enough to reach the bend of the bound.
        w['T'] = np.array([[1.9], [-2.6], [1.4], [3.1]])
    b = dict(x=noise(3, 4, 4), h=noise(3, 3) * .3, f=noise(3, 4, 5, 3), bias=noise(3, 4, 5) * .2,
             action=np.array([[2, 1, 0, 3], [1, 0, 2, 0], [3, 0, 0, 0]], np.int64),
             active=np.array([[1, 1, 1, 1], [1, 1, 1, 0], [1, 1, 0, 0]], float),
             ppo=np.array([[1, 1, 1, 1], [0, 0, 0, 0], [1, 1, 0, 0]], float),
             bc=np.array([[0, 0, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0]], float),
             adv=np.array([[1., -1.2, .7, -.4], [0, 0, 0, 0], [.9, -.8, 0, 0]]),
             target=np.array([[1., 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]]),
             # The first learner took the hint once (step 0) and had none at step 3.
             shown=np.array([[1, 1, 1, 0], [1, 1, 1, 0], [0, 0, 0, 0]], float),
             label=np.array([[2, 3, 1, 0], [1, 0, 2, 0], [0, 0, 0, 0]], np.int64),
             old=np.zeros((3, 4)), v0=np.zeros((3, 4)))
    b['bias'][:, :, -1] = -1e9          # a padded action on every frame
    b['bias'][1, 3] = b['bias'][2, 2:] = -1e9
    b['x'][1, 3] = b['x'][2, 2:] = 0
    # Ratios on both sides of the clip, away from its corners.
    ratios = iter([1.4, .65, .7, 1.35, 1.03, .94])
    for i, t, logp, *_ in frames(w, b):
        if b['ppo'][i, t]:
            b['old'][i, t] = logp - math.log(next(ratios))
    return w, b


class Estimators(unittest.TestCase):
    def test_gae_matches_a_hand_computation(self):
        values = np.array([.5, .6, .2])
        np.testing.assert_allclose(learn.gae(values, 1., .5), [.1, 0., .8], atol=1e-12)
        # lambda 1 is the outcome minus each forecast, lambda 0 the one-step change.
        np.testing.assert_allclose(learn.gae(values, 1., 1.), 1 - values, atol=1e-12)
        np.testing.assert_allclose(learn.gae(values, 1., 0.), [.1, -.4, .8], atol=1e-12)
        np.testing.assert_allclose(learn.gae(values, 0., 1.), -values, atol=1e-12)
        self.assertEqual(len(learn.gae(np.zeros(0), 1., .9)), 0)
        # With round marks the trace only decays where the seat's next decision is in a later round.
        np.testing.assert_allclose(learn.gae(values, 1., .5, [True, False, True]), [.3, .4, .8], atol=1e-12)
        np.testing.assert_allclose(learn.gae(values, 1., .5, [False, True, True]), [.1, 0., .8], atol=1e-12)
        np.testing.assert_allclose(learn.gae(values, 1., .5, [False, False, True]), 1 - values, atol=1e-12)
        np.testing.assert_allclose(learn.gae(values, 1., .5, [True, True, True]), learn.gae(values, 1., .5), atol=1e-12)

    def test_wilson_interval(self):
        low, high = learn.wilson(0, 9)
        self.assertEqual(low, 0)
        self.assertAlmostEqual(high, .2991, places=3)
        low, high = learn.wilson(54, 108)
        self.assertAlmostEqual(low, .4072, places=3)
        self.assertAlmostEqual(high, .5928, places=3)
        self.assertEqual(learn.wilson(0, 0), (0., 1.))

    def test_shards_respect_the_memory_budget(self):
        games = [dict(bytes=n) for n in (4, 4, 9, 1, 1, 1)]
        self.assertEqual(learn.shards(games, 8), [[0, 1], [2], [3, 4, 5]])
        self.assertEqual(learn.shards(games, 1e9), [[0, 1, 2, 3, 4, 5]])

    def test_schedule_helpers(self):
        self.assertEqual(league.ranges('36-38,90,5-6'), [5, 6, 36, 37, 38, 90])
        self.assertEqual(league.apportion(dict(self=.4, past=.2, v1312=.4), 192), dict(self=77, past=38, v1312=77))
        self.assertEqual(sum(league.apportion(dict(self=1, past=1, v1312=1), 10).values()), 10)
        cfg = dict(league.CONFIG, bc=1., bc_decay=10, bc_floor=.2)
        self.assertEqual([round(league.bc_weight(cfg, it), 3) for it in (1, 6, 11, 50)], [1., .5, .2, .2])
        self.assertEqual(league.bc_weight(dict(league.CONFIG), 3), 0.)
        with self.assertRaises(ValueError):
            league.parse_mix('self=1,cloud=1')

    def test_counts_by_kind_are_summed_column_by_column(self):
        # A game of an earlier version of the worker has three columns: the others stay empty.
        tables = [dict(move=[4, 3, 1, 2, 4, 1, 2, 3], end=[1, 1, 1]), dict(move=[2, 2, 1, 2, 2, 2, 1, 2]), {}]
        self.assertEqual(league.by_kind(tables), dict(end=[1, 1, 1] + [0] * 9, move=[6, 5, 2, 4, 6, 3, 3, 5] + [0] * 4))
        # The present worker adds four columns for the command a seat of the learner would issue.
        self.assertEqual(league.by_kind([dict(move=[4, 3, 1, 2, 4, 1, 2, 3, 2, 3, 3, 4]), dict(move=[1] * 12)]),
                         dict(move=[5, 4, 2, 3, 5, 2, 3, 4, 3, 4, 4, 5]))
        rows = [dict(it=6, games=dict(teacher=dict(taught=dict(kinds=dict(move=[6, 5, 2, 4, 6, 3, 3, 5],
                                                                             end=[2, 2, 2, 2, 0, 0, 2, 2]))),
                                      self=dict()))]
        table = league.kinds_table(rows)
        self.assertIn('| all | 8 | 1.000 | 0.875 | 0.500 | 1.000 | 0.750 | 0.500 | 0.625 | 0.875 |', table)
        # The kind with the most misses comes first. A kind without units has no unit stage.
        self.assertEqual([line.split('|')[1].strip() for line in table[-4:-1]], ['all', 'move', 'end'])
        self.assertIn('| move | 6 | 0.750 | 0.833 | 0.333 | 1.000 | 0.667 | 0.500 | 0.500 | 0.833 |', table)
        self.assertIn('| end | 2 | 0.250 | 1.000 | 1.000 | 0.000 | 1.000 |  | 1.000 | 1.000 |', table)
        self.assertEqual(league.kinds_table([dict(it=1, games=dict(self=dict()))]), [])
        # Games that say what the learner would issue add four columns and a line on the turns. An iteration of
        # an earlier version in the same table does not dilute them.
        new = dict(it=7, games=dict(teacher=dict(taught=dict(
            commands=12, turns=4, starts=[3, 1], ends=[5, 2, 6],
            kinds=dict(move=[6, 6, 2, 4, 6, 3, 3, 5, 3, 4, 5, 6], end=[4, 4, 4, 4, 0, 0, 4, 4, 2, 2, 2, 2])))))
        table = league.kinds_table(rows + [new])
        self.assertIn('| kind | commands | share | on slate | agree | of misses | kind | unit | own | top 3 | '
                      'issued | next | later | its kind |', table)
        self.assertIn('| move | 12 | 0.667 | 0.917 | 0.333 | 1.000 | 0.667 | 0.500 | 0.500 | 0.833 | '
                      '0.500 | 0.667 | 0.833 | 1.000 |', table)
        self.assertIn('| all | 18 | 1.000 | 0.944 | 0.556 | 1.000 | 0.778 | 0.500 | 0.667 | 0.889 | '
                      '0.500 | 0.600 | 0.700 | 0.800 |', table)
        self.assertEqual(table[-1], '')
        self.assertIn('v13.12 moved in 3 of the 4 followed turns', table[-2])
        self.assertIn("the learner's command was a move in 1 = 0.333", table[-2])
        self.assertIn('In 2 turns = 0.500 the learner would have ended the turn while v13.12 went on', table[-2])
        self.assertIn('v13.12 gave 6 commands from those points on, 0.500 of all', table[-2])

    def test_the_first_rounds_of_a_seat_are_read_from_its_turns(self):
        # [round, units, gold, moves, recruits, commands] per turn. Seat 1 is out after round 11, seat 2 after 3.
        turns = lambda units, last=14: [[r, units + r, 10 * r, r % 3, r % 2, 5] for r in range(1, last + 1)]
        game = dict(rounds=14, winner=0, growth=[turns(5), turns(2, 11), turns(1, 3)])
        self.assertEqual(league.AFTER, 11)
        self.assertEqual(league.early(game, 0), dict(army=17, gold=120, moves=12, recruits=6, commands=55, out=0))
        self.assertEqual(league.early(game, 1), dict(army=0, gold=0, moves=12, recruits=6, commands=55, out=1))
        self.assertEqual(league.early(game, 2), dict(army=0, gold=0, moves=3, recruits=2, commands=15, out=1))
        # A game without these rows, a seat it does not have, and a seat that had won before that round.
        self.assertIsNone(league.early(dict(rounds=14, winner=0), 0))
        self.assertIsNone(league.early(game, 3))
        short = dict(rounds=9, winner=1, growth=[turns(5, 9), turns(5, 9)])
        self.assertIsNone(league.early(short, 1))
        self.assertEqual(league.early(short, 0)['out'], 1)
        seats = league.first_rounds([league.early(game, k) for k in range(4)])
        self.assertEqual((seats['seats'], seats['after']), (3, 11))
        self.assertAlmostEqual(seats['army'], 17 / 3)
        self.assertAlmostEqual(seats['moves'], 27 / 3)
        self.assertAlmostEqual(seats['out'], 2 / 3)
        self.assertIsNone(league.first_rounds([None, None]))

    def test_own_play_is_set_against_the_same_seat_of_the_control(self):
        seat = lambda army, moves: dict(army=army, gold=30, moves=moves, recruits=4, commands=60, out=int(not army))
        # (map, candidate, control). Sums of the difference in units per map: -12 of 2, -2 of 2, -9 of 1.
        pairs = [(0, seat(4, 10), seat(12, 40)), (0, seat(8, 20), seat(12, 40)), (1, seat(10, 30), seat(9, 20)),
                 (1, seat(9, 30), seat(12, 40)), (2, seat(0, 2), seat(9, 30)), (2, None, seat(9, 30)),
                 (3, seat(5, 5), None)]
        own = league.own_play(pairs)
        self.assertEqual((own['pairs'], own['after']), (5, 11))
        np.testing.assert_allclose(own['army'], [31 / 5, 54 / 5])
        np.testing.assert_allclose(own['moves'], [92 / 5, 170 / 5])
        np.testing.assert_allclose(own['out'], [1 / 5, 0])
        self.assertAlmostEqual(own['armyDiff'], -23 / 5)
        residuals = [-12 + 2 * 23 / 5, -2 + 2 * 23 / 5, -9 + 23 / 5]
        half = 4.303 * math.sqrt(3 / 2 * sum(r * r for r in residuals)) / 5
        np.testing.assert_allclose(own['armyCi'], [-23 / 5 - half, -23 / 5 + half], rtol=1e-4)
        self.assertIsNone(league.own_play([(0, None, seat(1, 1)), (1, seat(1, 1), None)]))
        # One map gives a difference without an interval, and nothing gives nothing.
        self.assertEqual(league.gap([(4, 3., 1.), (4, 1., 2.)]), (.5, None))
        self.assertEqual(league.gap([]), (None, None))

    def test_student_t_points(self):
        for df, point in ((1, 12.706), (2, 4.303), (4, 2.776), (5, 2.571), (10, 2.228), (35, 2.030), (10 ** 6, 1.960)):
            self.assertAlmostEqual(league.t975(df), point, delta=.004)
        self.assertEqual(league.t975(0), math.inf)

    def test_the_paired_difference_takes_each_map_as_one_unit(self):
        # (map, candidate won, control won). Sums per map: +1 of 2, -1 of 3, +1 of 4.
        rows = [(0, 1, 0), (0, 0, 0), (1, 0, 1), (1, 0, 0), (1, 1, 1), (2, 1, 0), (2, 1, 0), (2, 0, 1), (2, 0, 0)]
        stat = league.paired(rows)
        self.assertEqual((stat['n'], stat['maps']), (9, 3))
        self.assertAlmostEqual(stat['diff'], 1 / 9)
        residuals = [1 - 2 / 9, -1 - 3 / 9, 1 - 4 / 9]
        se = math.sqrt(3 / 2 * sum(r * r for r in residuals)) / 9
        self.assertAlmostEqual(stat['se'], se)
        np.testing.assert_allclose(stat['ci'], [1 / 9 - 4.303 * se, 1 / 9 + 4.303 * se])
        self.assertAlmostEqual(stat['resolves'], (4.303 + .8416) * se)
        self.assertEqual(stat['need']['0.05'], math.ceil(2.801564 ** 2 * se * se * 9 / .05 ** 2))
        self.assertGreater(stat['need']['0.02'], 6 * stat['need']['0.05'])
        # Eight maps of four seats. Seats that move together within a map say less than 32 independent seats
        # would (standard error 1 / sqrt(32) = 0.18). Seats that cancel within every map leave no spread.
        together = [(j, j % 2, 1 - j % 2) for j in range(8) for _ in range(4)]
        apart = [(j, (j + k) % 2, 1 - (j + k) % 2) for j in range(8) for k in range(4)]
        self.assertEqual(league.paired(together)['diff'], league.paired(apart)['diff'])
        self.assertAlmostEqual(league.paired(together)['se'], math.sqrt(8 / 7 * 128) / 32)
        self.assertEqual(league.paired(apart)['se'], 0)
        # Nothing changed: no spread, and no sample size follows from it. One map gives no interval.
        same = league.paired([(j, 1, 1) for j in range(5)])
        self.assertEqual((same['diff'], same['ci'], same['need']), (0, [0, 0], None))
        self.assertEqual(league.paired([(3, 1, 0), (3, 0, 0)])['ci'], None)
        self.assertEqual(league.paired([])['diff'], None)

    def test_dice_streams_are_fixed_by_seed_map_and_number(self):
        cfg = dict(league.CONFIG)
        self.assertEqual(league.dice(cfg, 7, 0), (cfg['eval_seed'] + 7, 0))
        streams = [league.dice(cfg, j, d) for j in range(40) for d in range(1, 9)]
        self.assertEqual(streams, [league.dice(dict(cfg), j, d) for j in range(40) for d in range(1, 9)])
        self.assertEqual(len({seed for seed, _ in streams}), 320)
        self.assertEqual(len({salt for _, salt in streams}), 320)
        self.assertTrue(all(0 < salt < 2 ** 32 for _, salt in streams))
        self.assertNotEqual(league.dice(dict(cfg, eval_seed=1), 7, 1)[1], league.dice(cfg, 7, 1)[1])

    def test_flips_between_dice_streams_are_counted_per_ordered_pair(self):
        game = lambda winner: dict(winner=winner)
        # Map 0 has two players and the winners 0, 1, 0. Map 1 has three and the winner 2 under every stream.
        base = {(0, 0): game(0), (0, 1): game(1), (0, 2): game(0), (1, 0): game(2), (1, 1): game(2), (1, 2): game(2)}
        flips = league.dice_only(base, [0, 1], 3)
        self.assertEqual(flips['streams'], 3)
        self.assertEqual(flips['2'], dict(maps=1, pairs=3, changed=2, lost=6, lostWon=4, won=6, wonLost=4, each=4 / 12))
        self.assertEqual(flips['3'], dict(maps=1, pairs=3, changed=0, lost=12, lostWon=0, won=6, wonLost=0, each=0))
        self.assertEqual(flips['all'], dict(maps=2, pairs=6, changed=2, lost=18, lostWon=4, won=12, wonLost=4,
                                            each=4 / 30))
        # A game that failed leaves its map with the pairs that remain.
        del base[0, 1]
        self.assertEqual(league.dice_only(base, [0, 1], 3)['2']['pairs'], 1)
        self.assertEqual(league.dice_only({}, [0, 1], 2)['all']['pairs'], 0)

    def test_confirmation_maps_never_reach_training(self):
        cfg = dict(league.CONFIG, train_maps='36-40,84', eval_maps='36')
        self.assertEqual(league.train_maps(cfg), [37, 38, 39, 40])
        with tempfile.TemporaryDirectory() as folder:
            for page in (0, 1, 900):
                (Path(folder) / f'page-{page}.json').write_text('{}')
            bank, league.BANK = league.BANK, Path(folder)
            try:
                self.assertEqual(league.bank_maps()[-1], league.CONFIRM_FROM + 35)
                self.assertEqual(league.train_maps(dict(league.CONFIG)), list(range(36, 72)))
                # A map whose page is not in the bank is refused before any game starts.
                league.registered([0, 71, league.CONFIRM_FROM])
                with self.assertRaisesRegex(ValueError, 'map 72 needs page 2'):
                    league.registered([71, 72, 73])
            finally:
                league.BANK = bank
        # Without a bank, as in the toy setup, nothing is refused.
        league.BANK, bank = Path(folder), league.BANK
        try:
            league.registered([5, 99999])
        finally:
            league.BANK = bank

    def test_the_game_list_is_reproducible_and_keeps_the_roles_apart(self):
        cfg = dict(league.CONFIG, games=60, mix='self=1,past=1,v1312=1,teacher=1')
        maps = list(range(36, 84))
        plan = lambda teach: league.schedule(cfg, 7, maps, 'now.json', ['a.json', 'b.json'], 'out', teach)
        tasks = plan(True)
        self.assertEqual(json.dumps(tasks, default=str), json.dumps(plan(True), default=str))
        self.assertEqual(len(tasks), 60)
        self.assertEqual(len({t['request']['out'] for t in tasks}), 60)
        for t in tasks:
            r = t['request']
            seats = r['seats']
            self.assertEqual(len(seats), 2 + r['j'] % 3)
            self.assertIn(r['j'], maps)
            self.assertTrue(0 < r['salt'] < 2 ** 32 and r['record'])
            if t['type'] == 'self':
                self.assertEqual(set(seats), {'learner'})
            elif t['type'] == 'teacher':
                self.assertEqual(set(seats), {'v1312'})
            elif t['type'] == 'v1312':
                self.assertEqual(sorted(set(seats)), ['learner', 'v1312'])
                self.assertEqual(seats.count('learner'), 1)
            else:
                self.assertEqual(sorted(set(seats)), ['frozen', 'learner'])
                self.assertIn(r['frozen'], ('a.json', 'b.json'))
            self.assertEqual(r['teach'], 'v1312' in seats)
            self.assertEqual((r['greedy'], r['choose']), (False, 'flat'))
        # Without imitation no v13.12 seat is followed and teacher-only games are dropped.
        quiet = plan(False)
        self.assertEqual({t['type'] for t in quiet}, {'self', 'past', 'v1312'})
        self.assertFalse(any(t['request']['teach'] for t in quiet))
        # follow teacher: v13.12 is followed in the games it plays alone, and nowhere else. The games are the same.
        cfg = dict(cfg, follow='teacher', hint=1, collect_greedy=1, choose='kind')
        mixed = plan(True)
        self.assertEqual([t['request']['seats'] for t in mixed], [t['request']['seats'] for t in tasks])
        self.assertEqual([t['request']['seed'] for t in mixed], [t['request']['seed'] for t in tasks])
        for t in mixed:
            r = t['request']
            self.assertEqual(r['teach'], t['type'] == 'teacher')
            self.assertEqual((r['greedy'], r['choose'], r['hint']), (True, 'kind', True))
        self.assertNotEqual(json.dumps(tasks, default=str),
                            json.dumps(league.schedule(cfg, 8, maps, 'now.json', ['a.json'], 'out', True), default=str))


class Gradient(unittest.TestCase):
    def test_every_matrix_against_independent_finite_differences(self):
        cases = [dict(clip=.15, entropy=.07, vf=.5, bc=.8, policy=True, teacher_value=False),
                 dict(clip=.15, entropy=.07, vf=.3, bc=.8, policy=True, teacher_value=True),
                 dict(clip=.15, entropy=.07, vf=.5, bc=1.3, policy=False, teacher_value=False),
                 dict(clip=.15, entropy=0., vf=.5, bc=0., policy=True, teacher_value=False)]
        # With and without the head that weighs the adviser's command.
        for trust, terms in [(t, c) for t in (False, True) for c in cases]:
            w, b = fixture(trust)
            self.assertEqual('T' in w, trust)
            with self.subTest(trust=trust, **terms):
                stats, grads = learn.gradient(w, b, **terms)
                self.assertAlmostEqual(stats['loss'], objective(w, b, **terms), delta=1e-12)
                self.assertEqual(grads.keys(), w.keys())
                eps = 1e-6
                for key, matrix in w.items():
                    numeric = np.zeros_like(matrix)
                    for index in np.ndindex(matrix.shape):
                        keep = matrix[index]
                        matrix[index] = keep + eps
                        high = objective(w, b, **terms)
                        matrix[index] = keep - eps
                        low = objective(w, b, **terms)
                        matrix[index] = keep
                        numeric[index] = (high - low) / (2 * eps)
                    np.testing.assert_allclose(grads[key], numeric, rtol=2e-6, atol=2e-8, err_msg=key)

    def test_options_taken_in_parts_give_the_loss_and_gradient_of_one_padded_batch(self):
        rng = np.random.default_rng(404)
        S, A, H, D = 5, 4, 3, 2
        def game(seats):
            # seats: (frames, kind of the seat). Slates of two to twelve commands, a hint on half the frames.
            n = sum(length for length, _ in seats)
            count = rng.integers(2, 13, n)
            kind = np.concatenate([np.full(length, mode, np.uint8) for length, mode in seats])
            chosen = rng.integers(0, count)
            hint = np.where((kind == learn.TEACHER) | (rng.random(n) < .5), rng.integers(0, count), learn.NONE)
            hint = np.where(kind == learn.TEACHER, chosen, hint)
            start, tracks = 0, []
            for length, _ in seats:
                tracks.append(np.arange(start, start + length))
                start += length
            g = dict(S=S, A=A, kind=kind, count=count, offset=np.concatenate(([0], np.cumsum(count)[:-1])),
                     hint=hint, z=(rng.random(n) < .5).astype(float), norm=rng.normal(size=n), tracks=tracks)
            a = dict(state=rng.normal(size=(n, S)), h0=rng.normal(size=(n, H)) * .3, chosen=chosen,
                     logp=-rng.random(n) * 2 - .1, value=rng.random(n), feat=rng.normal(size=(int(count.sum()), A)),
                     bias=rng.normal(size=int(count.sum())) * .3)
            return g, a
        made = [game([(7, learn.POLICY), (9, learn.TEACHER)]), game([(11, learn.TEACHER)]),
                game([(4, learn.POLICY), (6, learn.POLICY), (5, learn.TEACHER)])]
        games, arrays = [g for g, _ in made], {i: a for i, (_, a) in enumerate(made)}
        wins = learn.windows(games, [0, 1, 2], 4)
        self.assertEqual(sorted(len(idx) for _, idx in wins), [1, 1, 2, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4])
        frames = sum(len(idx) for _, idx in wins)
        cases = [dict(clip=.15, entropy=.07, vf=.5, bc=.8, policy=True, teacher_value=False),
                 dict(clip=.15, entropy=.07, vf=.3, bc=1.3, policy=False, teacher_value=True),
                 dict(clip=.3, entropy=0., vf=.5, bc=0., policy=True, teacher_value=True)]
        for trust, terms in [(t, c) for t in (False, True) for c in cases]:
            w = {k: v.astype(float) for k, v in learn.init(41, s=S, a=A, hidden=H, action=D).items()}
            w['K'] *= 6
            if trust:
                w['T'] = np.array([[1.9], [-2.6], [1.4], [3.1]])
            batch = learn.make_batch(games, arrays, wins, H, np.float64)
            stats, grads = learn.gradient(w, batch, **terms)
            _, _, _, logp, value = learn.forward(w, batch)
            sel = np.take_along_axis(logp, batch['action'][..., None], axis=2)[..., 0]
            real = batch['active'] > 0
            far = (np.abs(sel - batch['old'])[real].max(), np.abs(value - batch['v0'])[real].max())
            # One frame a part, a few frames a part, everything in one part.
            for rows in (1, 30, 10 ** 6):
                with self.subTest(trust=trust, rows=rows, **terms):
                    parts, part_grads, drift = learn.wide(w, games, arrays, wins, H, rows, dtype=np.float64, **terms)
                    self.assertEqual(parts.keys(), stats.keys())
                    self.assertEqual(parts['frames'], frames)
                    for key in stats:
                        self.assertAlmostEqual(parts[key], stats[key], delta=1e-10, msg=key)
                    self.assertEqual(part_grads.keys(), grads.keys())
                    for key in grads:
                        np.testing.assert_allclose(part_grads[key], grads[key], rtol=1e-9, atol=1e-12, err_msg=key)
                    np.testing.assert_allclose(drift, far, rtol=1e-12)
        # The windows alone, without their options, for the recurrent pass.
        bare = learn.make_batch(games, arrays, wins, H, np.float64, options=False)
        self.assertEqual((bare['f'].size, bare['bias'].size), (0, 0))
        np.testing.assert_array_equal(bare['x'], batch['x'])
        np.testing.assert_array_equal(bare['label'], batch['label'])

    def test_the_weight_of_the_hint_touches_only_learner_frames_with_a_hint(self):
        w, b = fixture(True)
        plain = {k: v for k, v in w.items() if k != 'T'}
        with_head, without = learn.forward(w, b)[3], learn.forward(plain, b)[3]
        changed = np.abs(with_head - without).max(axis=2) > 1e-9
        np.testing.assert_array_equal(changed, (b['shown'] * b['ppo'] * b['active']) > 0)
        # A head of zeros is the network without it, and the bound holds for any size.
        w['T'][:] = 0
        np.testing.assert_allclose(learn.forward(w, b)[3], without, atol=1e-12)
        w['T'][:] = 1e6
        lift = (learn.forward(w, b)[3] - without)[0, 0]
        self.assertLess(np.abs(lift).max(), 2 * learn.TRUST_LIMIT)
        model = learn.export({k: v.astype(np.float32) for k, v in fixture(True)[0].items()})
        self.assertEqual(len(model['weights']['T']), 4)
        back = learn.unpack(model)
        self.assertEqual(back['T'].shape, (4, 1))
        self.assertNotIn('T', learn.unpack(learn.export(learn.init(3, 4, 3, 3, 2))))
        self.assertEqual(learn.with_trust(learn.init(3, 4, 3, 3, 2))['T'].tolist(), [[0.]] * 4)

    def test_statistics_count_each_kind_of_frame_once(self):
        w, b = fixture()
        stats, _ = learn.gradient(w, b, clip=.15, entropy=.07, vf=.5, bc=.8)
        rows = list(frames(w, b))
        mine = [r for r in rows if b['ppo'][r[0], r[1]]]
        taught = [r for r in rows if b['shown'][r[0], r[1]]]
        self.assertEqual((stats['frames'], stats['learner'], stats['teacher'], stats['fit'], stats['shown']),
                         (9, 6, 3, 6, 6))
        self.assertAlmostEqual(stats['entropy'], sum(r[4] for r in mine), delta=1e-12)
        self.assertAlmostEqual(stats['nll'], -sum(r[6] for r in taught), delta=1e-12)
        self.assertEqual(stats['agree'], sum(r[5] == b['label'][r[0], r[1]] for r in taught))
        ratios = [math.exp(r[2] - b['old'][r[0], r[1]]) for r in mine]
        self.assertAlmostEqual(stats['kl'], sum(x - 1 - math.log(x) for x in ratios), delta=1e-12)
        self.assertEqual(stats['clipped'], 4)
        self.assertAlmostEqual(stats['brier'], sum((r[3] - b['target'][r[0], r[1]]) ** 2 for r in mine), delta=1e-12)

    def test_network_and_optimizer_match_the_archived_implementation(self):
        old, new = rl.init(1618, 13, 7, 6, 5), learn.init(1618, 13, 7, 6, 5)
        for key in old:
            np.testing.assert_array_equal(old[key], new[key])
        self.assertEqual(rl.export(old), learn.export(new))
        for key, value in learn.unpack(learn.export(new)).items():
            np.testing.assert_array_equal(value, new[key])
        rng = np.random.default_rng(5)
        noise = lambda *shape: rng.normal(size=shape).astype(np.float32)
        batch = dict(x=noise(2, 3, 13), h=noise(2, 6), f=noise(2, 3, 4, 7), bias=noise(2, 3, 4))
        batch['bias'][:, :, -1] = -1e9
        for a, c in zip(rl.forward(old, batch), learn.forward(new, batch)):
            np.testing.assert_array_equal(a, c)
        grads = {k: noise(*v.shape) for k, v in old.items()}
        first, second = {}, {}
        for _ in range(3):
            self.assertEqual(rl.update(old, first, grads, .01), learn.adam(new, second, grads, .01))
        for key in old:
            np.testing.assert_array_equal(old[key], new[key])
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            learn.save_optimizer(Path(folder) / 'optimizer.npz', second)
            loaded = learn.load_optimizer(Path(folder) / 'optimizer.npz')
        self.assertEqual(loaded['t'], 3)
        np.testing.assert_array_equal(loaded['mW'], second['mW'])


@unittest.skipUnless(NODE, 'node is not installed')
class Trainer(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.home, league.HOME = league.HOME, Path(self.folder.name)
        # The toy game has no archived reference games and no map bank, whether or not the handoff archive is
        # restored here.
        self.archive, league.ARCHIVE = league.ARCHIVE, Path(self.folder.name) / 'no-archive'
        self.bank, league.BANK = league.BANK, Path(self.folder.name) / 'no-bank'
        os.environ['MISTVALE_LEAGUE_WORKER'] = json.dumps([NODE, str(TOY)])

    def tearDown(self):
        league.HOME, league.ARCHIVE, league.BANK = self.home, self.archive, self.bank
        del os.environ['MISTVALE_LEAGUE_WORKER']
        self.folder.cleanup()

    def train(self, *options, run='toy', iterations=4):
        argv = ['train', '--run', run, '--workers', '2', '--iterations', str(iterations), '--games', '24',
                '--train_maps', '36-47', '--eval_maps', '0-5', '--hidden', '8', '--action', '6',
                '--batch', '8', '--steps', '8', '--lr', '0.02', *options]
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(argv)
        return league.HOME / run, out.getvalue()

    @staticmethod
    def marked(run, it):
        games = league.read_json(run / f'iter-{it:04d}' / 'games.json')
        return sum(g['toy']['marked'] for g in games) / sum(g['frames']['policy'] for g in games)

    def test_checkpoint_can_block_training_after_the_baseline(self):
        calls = []
        def stop(run, it, row, result):
            calls.append((it, row, result['v1312Greedy']['paired']))
            raise InterruptedError('review baseline')
        with contextlib.redirect_stdout(io.StringIO()), self.assertRaises(InterruptedError):
            league.main(['train', '--run', 'gate', '--workers', '1', '--iterations', '1',
                         '--train_maps', '36-47', '--eval_maps', '0-2', '--eval_rivals', 'v1312',
                         '--eval_greedy', '1', '--hidden', '8', '--action', '6'], checkpoint=stop)
        self.assertEqual(calls, [(0, None, 9)])
        self.assertFalse((league.HOME / 'gate' / 'iter-0001').exists())

    def test_rollouts_written_by_node_are_read_whole_and_in_part(self):
        out = Path(self.folder.name) / 'one.mvlg'
        model = Path(self.folder.name) / 'model.json'
        league.write_json(model, learn.export(learn.init(3, 6, 5, 8, 6)))
        request = league.play_request(37, 11, ['learner', 'v1312', 'learner'], model, 48, 'tempo', teach=True,
                                      record=True, out=out)
        reply = subprocess.run([NODE, str(TOY)], input=json.dumps({**request, 'id': 1}) + '\n{"op":"close"}\n',
                               capture_output=True, text=True, check=True).stdout.splitlines()
        self.assertTrue(json.loads(reply[0])['ready'])
        stats = json.loads(reply[1])['stats']
        header, full = learn.read_rollout(out)
        _, part = learn.read_rollout(out, full=False)
        n = stats['frames']['policy'] + stats['frames']['teacher']
        self.assertEqual((header['n'], header['S'], header['A'], header['H']), (n, 6, 5, 8))
        self.assertEqual(set(full), {'seat', 'round', 'kind', 'count', 'chosen', 'hint', 'raw', 'logp', 'value',
                                     'state', 'h0', 'bias', 'feat'})
        self.assertEqual(set(part), {'seat', 'round', 'kind', 'count', 'chosen', 'hint', 'raw', 'logp', 'value'})
        # A teacher frame points at the teacher's own command. These learner seats had no adviser.
        np.testing.assert_array_equal(full['hint'][full['seat'] == 1], full['chosen'][full['seat'] == 1])
        self.assertEqual(set(full['hint'][full['seat'] != 1]), {learn.NONE})
        for key in part:
            np.testing.assert_array_equal(part[key], full[key])
        self.assertEqual(full['feat'].shape, (int(full['count'].sum()), 5))
        self.assertEqual(sorted(set(full['kind'][full['seat'] == 1])), [learn.TEACHER])
        self.assertEqual(sorted(set(full['kind'][full['seat'] != 1])), [learn.POLICY])
        # The NumPy forward pass repeats the probabilities and forecasts of the worker.
        games = learn.survey([out], .9)
        wins = learn.windows(games, [0], 5)
        batch = learn.make_batch(games, {0: full}, wins, 8)
        _, _, _, logp, value = learn.forward(learn.unpack(league.read_json(model)), batch)
        chosen = np.take_along_axis(logp, batch['action'][..., None], axis=2)[..., 0]
        real = batch['active'] > 0
        self.assertEqual(int(real.sum()), n)
        self.assertLess(float(np.abs(chosen - batch['old'])[real].max()), 2e-5)
        self.assertLess(float(np.abs(value - batch['v0'])[real].max()), 2e-5)
        # Outcomes and advantages follow the seat of each frame.
        game = games[0]
        self.assertTrue(np.array_equal(game['z'], (game['seat'] == stats['winner']).astype(np.float32)))
        for idx in game['tracks']:
            later = np.append(np.diff(full['round'][idx]) > 0, True)
            self.assertTrue(0 < later.sum() < len(idx))
            expected = learn.gae(game['value'][idx].astype(float), float(game['z'][idx[0]]), .9, later)
            if game['kind'][idx[0]] == learn.POLICY:
                np.testing.assert_allclose(game['adv'][idx], expected, atol=1e-12)
            else:
                self.assertFalse(game['adv'][idx].any())

    def test_reinforcement_alone_learns_the_marked_action_and_resumes(self):
        run, text = self.train('--eval_every', '5', '--warmup', '1', '--pool_every', '2', '--kl_stop', '0.2',
                               '--kl_max', '0.5', '--mix', 'self=0.5,past=0.25,v1312=0.25', iterations=10)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        self.assertEqual([r['it'] for r in rows], list(range(1, 11)))
        self.assertTrue(all(r['failed'] == 0 and r['played'] == 24 for r in rows))
        self.assertFalse(rows[0]['fit']['policySignal'])     # forecast only during the warm-up
        self.assertTrue(all(r['fit']['policySignal'] and r['fit']['accepted'] for r in rows[1:]))
        self.assertTrue(all(r['fit']['teacherFrames'] == 0 for r in rows))
        self.assertTrue(all(r['fit']['before']['logpDrift'] < 2e-5 for r in rows))
        first, final = self.marked(run, 1), self.marked(run, 10)
        self.assertLess(first, .4)
        self.assertGreater(final, first + .25, text)
        evals = league.read_rows(run / 'eval.jsonl')
        self.assertEqual([e['it'] for e in evals], [0, 5, 10])
        self.assertEqual(evals[0]['initial']['n'], 18)
        self.assertGreater(evals[-1]['initial']['rate'], evals[0]['initial']['rate'])
        self.assertEqual(evals[-1]['v1312']['paired'], 18)
        self.assertEqual(len(league.read_json(run / 'pool.json')), 6)
        self.assertFalse(list((run / 'rollouts').glob('iter-*')))
        self.assertEqual(sorted(p.parent.name for p in run.glob('iter-*/optimizer.npz')), ['iter-0010'])
        # A second call continues after the last complete iteration with the stored options.
        before = (run / 'iter-0010' / 'policy.json').read_bytes()
        run, text = self.train(iterations=11)
        self.assertIn('resuming after iteration 10', text)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        self.assertEqual([r['it'] for r in rows], list(range(1, 12)))
        self.assertEqual((run / 'iter-0010' / 'policy.json').read_bytes(), before)
        self.assertEqual(league.read_json(run / 'config.json')['kl_max'], .5)
        # A changed option is recorded. STOP ends the run before the next iteration.
        (run / 'STOP').write_text('')
        run, text = self.train('--entropy', '0.02', iterations=13)
        self.assertIn('STOP file found', text)
        self.assertEqual(league.read_rows(run / 'metrics.jsonl')[-1]['changed'], dict(entropy=.02))
        self.assertFalse((run / 'iter-0012').exists())
        with self.assertRaises(ValueError), contextlib.redirect_stdout(io.StringIO()):
            league.main(['train', '--run', 'toy', '--hidden', '16'])
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['report', '--run', 'toy'])
        report = (run / 'report.md').read_text(encoding='utf8')
        self.assertIn('## Held-out evaluation', report)
        self.assertIn('## Iterations', report)
        self.assertEqual(Path(out.getvalue().strip()), run / 'report.md')
        # The feedback bundle holds the tables and logs of every run, and no rollout or checkpoint unless asked.
        (run / 'report.md').unlink()
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['bundle'])
            league.main(['bundle', '--run', 'toy,missing', '--policies', '1'])
        first, second = [Path(line) for line in out.getvalue().splitlines() if line.endswith('.zip')]
        with zipfile.ZipFile(first) as z:
            names = set(z.namelist())
            environment = json.loads(z.read('environment.json'))
            self.assertEqual(environment['runs'], ['toy'])
            self.assertEqual(sorted(environment['files']), [
                'scripts/mistvale-rl-league-cast-maps.mjs', 'scripts/mistvale-rl-league-cast-worker.mjs',
                'scripts/mistvale-rl-league-chances.mjs', 'scripts/mistvale-rl-league-choice.mjs',
                'scripts/mistvale-rl-league-features.mjs', 'scripts/mistvale-rl-league-guess.mjs',
                'scripts/mistvale-rl-league-guide-worker.mjs', 'scripts/mistvale-rl-league-ledger.mjs',
                'scripts/mistvale-rl-league-player-worker.mjs', 'scripts/mistvale-rl-league-playout-worker.mjs',
                'scripts/mistvale-rl-league-policy.mjs', 'scripts/mistvale-rl-league-replan-worker.mjs',
                'scripts/mistvale-rl-league-replan.mjs', 'scripts/mistvale-rl-league-rollout.mjs',
                'scripts/mistvale-rl-league-worker.mjs', 'scripts/mistvale-rl-league-worth.mjs',
                'scripts/mistvale_rl_league.py', 'scripts/mistvale_rl_league_cast.py',
                'scripts/mistvale_rl_league_guide.py', 'scripts/mistvale_rl_league_learn.py',
                'scripts/mistvale_rl_league_player.py', 'scripts/mistvale_rl_league_playouts.py',
                'scripts/mistvale_rl_league_replan.py', 'scripts/mistvale_rl_league_schedule.py',
                'scripts/mistvale_rl_league_value.py', 'scripts/mistvale_rl_league_worth.py',
                'tests/mistvale-rl-league-cast.test.mjs', 'tests/mistvale-rl-league-features.test.mjs',
                'tests/mistvale-rl-league-guide.test.mjs', 'tests/mistvale-rl-league-player.test.mjs',
                'tests/mistvale-rl-league-playouts.test.mjs', 'tests/mistvale-rl-league-replan.test.mjs',
                'tests/mistvale-rl-league-rollout.test.mjs', 'tests/mistvale-rl-league-toy-playouts.mjs',
                'tests/mistvale-rl-league-toy-worker.mjs', 'tests/test_mistvale_rl_league.py',
                'tests/test_mistvale_rl_league_cast.py', 'tests/test_mistvale_rl_league_guide.py',
                'tests/test_mistvale_rl_league_player.py', 'tests/test_mistvale_rl_league_playouts.py',
                'tests/test_mistvale_rl_league_replan.py', 'tests/test_mistvale_rl_league_schedule.py'])
            self.assertTrue(all(len(x) == 64 for x in environment['files'].values()))
            self.assertIn('iter 13', z.read('toy/train.log').decode() + 'iter 13')
            self.assertEqual(len(z.read('toy/metrics.jsonl').splitlines()), len(league.read_rows(run / 'metrics.jsonl')))
        self.assertTrue({'environment.json', 'code.diff', 'toy/config.json', 'toy/metrics.jsonl', 'toy/eval.jsonl',
                         'toy/report.md', 'toy/train.log', 'toy/pool.json', 'toy/eval-control.json',
                         'toy/games/iter-0001.json', 'toy/games/iter-0011.json'} <= names)
        self.assertFalse([n for n in names if n.endswith(('.mvlg', 'policy.json', '.npz'))])
        with zipfile.ZipFile(second) as z:
            self.assertIn('toy/iter-0011-policy.json', z.namelist())

    def test_an_update_split_into_many_shards_still_learns(self):
        # A real batch does not fit the memory budget. Here about three toy games fit at a time.
        run, text = self.train('--eval_every', '0', '--warmup', '1', '--kl_stop', '0.2', '--kl_max', '0.5',
                               '--memory_gb', '0.00002', run='shards', iterations=10)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        self.assertTrue(all(r['fit']['shards'] > 3 for r in rows), [r['fit']['shards'] for r in rows])
        self.assertTrue(all(r['fit']['accepted'] and r['fit']['before']['logpDrift'] < 2e-5 for r in rows))
        # Every frame is used once in each epoch, whatever the number of shards.
        for r in rows:
            self.assertEqual(sum(h['steps'] for h in r['fit']['history']) > 0, True)
            self.assertEqual(r['fit']['frames'], r['fit']['learnerFrames'] + r['fit']['teacherFrames'])
        self.assertGreater(self.marked(run, 10), self.marked(run, 1) + .25, text)

    def test_imitation_moves_the_policy_towards_the_teacher(self):
        run, text = self.train('--eval_every', '0', '--warmup', '4', '--bc', '1', '--mix', 'v1312=0.5,teacher=0.5',
                               run='bc', iterations=4)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        self.assertTrue(all(r['fit']['teacherFrames'] > r['fit']['learnerFrames'] > 0 for r in rows))
        self.assertTrue(all(r['games']['teacher']['learnerSeats'] == 0 for r in rows))
        # Slates of this width go through the learner in one padded batch.
        self.assertTrue(all(r['fit']['batches']['parts'] == 0 < r['fit']['batches']['padded'] for r in rows))
        self.assertLess(rows[-1]['fit']['before']['nll'], rows[0]['fit']['before']['nll'] - .3, text)
        self.assertGreater(rows[-1]['games']['v1312']['taught']['agree'],
                           rows[0]['games']['v1312']['taught']['agree'] + .3)
        self.assertGreater(self.marked(run, 4), self.marked(run, 1) + .25)
        self.assertFalse((run / 'eval.jsonl').exists())

    def test_a_feature_set_gives_the_run_its_widths_and_stays_with_it(self):
        run, text = self.train('--eval_every', '0', '--warmup', '4', '--bc', '1', '--teacher_value', '1',
                               '--mix', 'teacher=1', '--features', 'plus', run='wide', iterations=4)
        # The toy worker's set `plus` has two more columns in the state and in every action.
        for it in (0, 4):
            model = league.read_json(run / f'iter-{it:04d}' / 'policy.json')
            self.assertEqual((model['features'], model['s'], model['a']), ('plus', 8, 7), it)
            self.assertEqual(len(model['weights']['W']), 8 * 8)
            self.assertEqual(len(model['weights']['F']), 7 * 6)
        self.assertIn('initial network from init(1618)', text)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        taught = [r['games']['teacher']['taught'] for r in rows]
        self.assertGreater(taught[-1]['agree'], taught[0]['agree'] + .25, text)
        # Every followed command is counted under its kind, stage by stage.
        for r, t in zip(rows, taught):
            count, natural, agree, kind, units, unit, own, top3, issued, following, later, same = t['kinds']['mark']
            frames = r['games']['teacher']['teacherFrames']
            self.assertEqual((count, natural, kind, units, own), (frames,) * 5)
            self.assertEqual(agree, unit)
            self.assertAlmostEqual(agree / frames, t['agree'], places=12)
            self.assertGreaterEqual(top3, agree)
            # A seat that takes the most likely command would issue the command wherever the two agree, and
            # a command of the same kind (marked or not) more often than that.
            self.assertEqual((issued, following, later), (agree,) * 3)
            self.assertTrue(issued <= same <= frames)
            self.assertEqual((t['issued'], t['next'], t['later']), (t['agree'],) * 3)
            self.assertEqual(t['turns'] * 2, frames)
        with contextlib.redirect_stdout(io.StringIO()):
            league.main(['report', '--run', 'wide'])
        report = (run / 'report.md').read_text(encoding='utf8')
        self.assertIn('## Commands of v13.12 by kind', report)
        self.assertIn('| mark |', report)
        # What the added columns asked of the engine is summed, and a refused forecast is reported.
        forecasts = [r['games']['teacher']['forecasts'] for r in rows]
        self.assertTrue(all(f['made'] == r['games']['teacher']['teacherFrames'] for f, r in zip(forecasts, rows)))
        refused = sum(f['failed'] for f in forecasts)
        self.assertGreater(refused, 0)
        self.assertIn('forecasts of the added columns failed', text)
        self.assertIn(f"Feature set `plus`, iterations 1 to 4: {sum(f['made'] for f in forecasts)} forecasts of "
                      f'exchanges, {refused} failed.', report)
        self.assertEqual(league.columns_note(rows, 'plus')[1], '')
        self.assertEqual(league.columns_note([dict(it=1, games=dict(self=dict(time={})))], 'base'), [])
        # A run keeps the set it started with, and the worker must know the set.
        with self.assertRaisesRegex(ValueError, 'features'):
            self.train('--features', 'base', run='wide', iterations=5)
        with self.assertRaisesRegex(ValueError, "no feature set 'other'"):
            self.train('--features', 'other', run='unknown', iterations=1)
        # A sealed network is not given as the start of a run with a feature set.
        sealed, _ = self.train('--eval_every', '0', run='sealed', iterations=1)
        model = league.read_json(sealed / 'iter-0001' / 'policy.json')
        self.assertNotIn('features', model)
        self.assertEqual((model['s'], model['a']), (6, 5))
        with self.assertRaisesRegex(ValueError, 'does not have the feature set'):
            self.train('--features', 'plus', '--init', str(sealed / 'iter-0001' / 'policy.json'), run='mixed',
                       iterations=1)
        # The evaluation reads the set from the policy file.
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['eval', '--run', 'wide', '--workers', '2', '--eval_rivals', 'v1312', '--eval_greedy', '1'])
        self.assertIn('vs v1312Greedy:', out.getvalue())

    def test_hints_teach_the_learner_on_its_own_positions(self):
        run, text = self.train('--eval_every', '0', '--warmup', '2', '--hint', '1', '--bc', '1', '--mix', 'self=1',
                               run='hint', iterations=5)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        # No seat of v13.12 is followed: every label sits on a frame of the learner itself.
        self.assertTrue(all(r['fit']['teacherFrames'] == 0 and r['fit']['hinted'] == 1 for r in rows))
        self.assertTrue(all(r['games']['self']['hints']['covered'] == 1 for r in rows))
        self.assertLess(rows[-1]['fit']['before']['nll'], rows[0]['fit']['before']['nll'] - .3, text)
        self.assertGreater(rows[-1]['fit']['followed'], rows[0]['fit']['followed'] + .25)
        self.assertGreater(self.marked(run, 5), self.marked(run, 1) + .25)
        games = league.read_json(run / 'iter-0001' / 'games.json')
        self.assertTrue(all(g['hint'] and g['mentor'] == 0 for g in games))
        # Without a mentor the network has no separate weight for the hint: it must learn the command itself.
        self.assertNotIn('T', league.read_json(run / 'iter-0005' / 'policy.json')['weights'])

    def test_a_seat_that_does_not_draw_is_corrected_on_its_own_positions(self):
        # The toy games last six to nine rounds: read the seats when round 4 begins.
        after, league.AFTER = league.AFTER, 3
        self.addCleanup(setattr, league, 'AFTER', after)
        options = ['--mix', 'teacher=0.5,v1312=0.5', '--follow', 'teacher', '--hint', '1', '--collect_greedy', '1',
                   '--choose', 'kind', '--eval_alone', '1', '--bc', '1', '--teacher_value', '1', '--warmup', '4',
                   '--cap', '4096', '--rows', '40', '--eval_every', '2', '--eval_greedy', '1', '--eval_rivals', 'v1312']
        run, text = self.train(*options, run='own', iterations=4)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        games = league.read_json(run / 'iter-0001' / 'games.json')
        self.assertEqual({g['type'] for g in games}, {'teacher', 'v1312'})
        for g in games:
            self.assertEqual((g['greedy'], g['choose'], g['hint'], g['cap']), (True, 'kind', True, 4096))
            # v13.12 is followed in the games it plays alone. In the others its command for the learner's own
            # position is the label, at every decision of the learner.
            followed, mine = g['type'] == 'teacher', g['frames']['policy']
            self.assertEqual(g['taught']['commands'] > 0, followed)
            self.assertEqual(g['frames']['teacher'] > 0, followed)
            self.assertEqual((g['hints']['asked'], g['hints']['covered']), (0, 0) if followed else (mine, mine))
            self.assertEqual(len(g['growth']), g['players'])
        for r in rows:
            fit, mine, alone = r['fit'], r['games']['v1312'], r['games']['teacher']
            self.assertTrue(fit['accepted'] and not fit['policySignal'] and fit['hinted'] == 1)
            self.assertTrue(fit['learnerFrames'] > 0 and fit['teacherFrames'] > 0)
            # A batch has up to 8 windows of 8 frames with 3 to 5 commands each: more than 40 rows.
            self.assertGreater(fit['batches']['parts'], 0)
            self.assertLess(fit['before']['logpDrift'], 2e-5)
            self.assertLess(fit['before']['valueDrift'], 2e-5)
            self.assertEqual((mine['growth']['after'], mine['growth']['moves'], mine['growth']['commands']), (3, 6, 6))
            self.assertEqual(mine['growth']['seats'], mine['learnerSeats'])
            self.assertEqual(alone['reference']['seats'], sum(2 + g['j'] % 3 for g in league.read_json(
                run / f"iter-{r['it']:04d}" / 'games.json') if g['type'] == 'teacher'))
            self.assertNotIn('growth', alone)
            self.assertEqual((mine['hints']['repeat'], mine['hints']['ends'], mine['hints']['early']), (0, [0, 0], None))
            self.assertEqual(sum(offered for offered, _ in mine['hints']['kinds'].values()), mine['frames'])
            self.assertEqual(alone['taught']['turns'] * 2, alone['teacherFrames'])
        # A fresh network gives the marked command a third of the weight at most, so a seat that takes the
        # most likely kind never marks, and has the five units it started with. v13.12 gains one for nine
        # commands in ten.
        first, last = rows[0]['games']['v1312'], rows[-1]['games']['v1312']
        self.assertEqual((self.marked(run, 1), first['growth']['army']), (0, 5))
        self.assertTrue(10 < rows[0]['games']['teacher']['reference']['army'] < 11)
        self.assertLess(first['hints']['taken'], .1)
        self.assertGreater(self.marked(run, 4), .8, text)
        self.assertGreater(last['growth']['army'], 9.5)
        self.assertGreater(last['hints']['taken'], .8)
        self.assertGreater(rows[-1]['fit']['followed'], .8)
        self.assertLess(rows[-1]['fit']['before']['nll'], rows[0]['fit']['before']['nll'] - .3)
        self.assertIn('own play after 3 rounds: units 5.0 (v13.12 10.', text)
        # The evaluation plays without the command of v13.12 at hand, and sets the learner's first rounds
        # against those of v13.12 in the same seat, map and dice.
        evals = league.read_rows(run / 'eval.jsonl')
        self.assertEqual([e['it'] for e in evals], [0, 2, 4])
        for e in evals:
            v = e['v1312Greedy']
            self.assertNotIn('taken', v)
            self.assertEqual((v['paired'], v['growth']['pairs'], v['growth']['after']), (18, 18, 3))
            self.assertEqual(v['growth']['moves'], [6, 6])
            self.assertEqual([len(row) for row in v['detail']], [11] * 18)
            np.testing.assert_allclose([np.mean([row[i] for row in v['detail']]) for i in (7, 8)], v['growth']['army'])
            self.assertTrue(v['growth']['armyCi'][0] <= v['growth']['armyDiff'] <= v['growth']['armyCi'][1])
            self.assertAlmostEqual(v['growth']['armyDiff'], v['growth']['army'][0] - v['growth']['army'][1])
        before, after = evals[0]['v1312Greedy'], evals[-1]['v1312Greedy']
        self.assertEqual((before['growth']['army'][0], before['wins']), (5, 0))
        self.assertLess(before['growth']['armyCi'][1], 0)
        self.assertGreater(after['growth']['army'][0], 9.5)
        self.assertGreater(after['wins'], 3)
        self.assertIn('| after 3 rounds: units 5.0 of 10.', text)
        cached = league.read_json(run / 'eval-control.json')
        self.assertTrue(all(len(game['growth']) == 2 + int(key.split('/')[0]) % 3 for key, game in cached.items()))
        with contextlib.redirect_stdout(io.StringIO()):
            league.main(['report', '--run', 'own'])
        report = (run / 'report.md').read_text(encoding='utf8')
        self.assertIn('## Own play in training games', report)
        self.assertIn('| it | seats | vs v13.12 | units | moves | recruits | commands | gold | out | advice | taken | '
                      'again | ended early | at limit |', report)
        self.assertRegex(report, r'\| 1 \| \d+ \| 0/\d+ \| 5\.0 of 10\.\d = 0\.4\d \| 6\.0 of 6\.0 = 1\.00 \|')
        self.assertRegex(report, r'\| 0 \| v1312Greedy \|.*\| 5\.0 of 10\.\d = 0\.4\d \| 6\.0 of 6\.0 = 1\.00 \|')
        self.assertIn('| issued | next | later | its kind |', report)
        self.assertIn('Turn by turn: v13.12 moved in 0 of the', report)
        # An evaluation by hand takes its own options and leaves those of the run alone. A control game cached
        # without the first rounds is played again, and a game that no longer repeats itself is reported.
        for game in cached.values():
            del game['growth']
        league.write_json(run / 'eval-control.json', cached)
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['eval', '--run', 'own', '--workers', '2', '--choose', 'flat', '--eval_alone', '0'])
        self.assertNotIn('WARNING', out.getvalue())
        self.assertIn('follows', out.getvalue())
        manual = league.read_rows(run / 'eval-manual.jsonl')[-1]
        self.assertEqual((manual['choose'], manual['hint'], manual['v1312Greedy']['growth']['pairs']), ('flat', 1, 18))
        self.assertIn('taken', manual['v1312Greedy'])
        self.assertEqual(league.read_json(run / 'config.json')['choose'], 'kind')
        again = league.read_json(run / 'eval-control.json')
        self.assertEqual({k: v['hash'] for k, v in again.items()}, {k: v['hash'] for k, v in cached.items()})
        self.assertTrue(all('growth' in game for game in again.values()))
        key = sorted(again)[0]
        del again[key]['growth']
        again[key]['hash'] = 'another game'
        league.write_json(run / 'eval-control.json', again)
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['eval', '--run', 'own', '--workers', '2'])
        self.assertEqual(out.getvalue().count('WARNING: control game'), 1)
        self.assertEqual(league.read_rows(run / 'eval-manual.jsonl')[-1]['hint'], 0)
        # A seat that does not draw gives no gradient of the policy: the run must stay imitation.
        with self.assertRaisesRegex(ValueError, 'collect_greedy 1 is for imitation alone'):
            self.train(*options, run='own', iterations=5)
        for bad in (['--choose', 'unit'], ['--cap', '4097'], ['--rows', '0'], ['--collect_greedy', '2'],
                    ['--eval_alone', '2'], ['--follow', 'learner']):
            with self.assertRaises(ValueError, msg=bad), contextlib.redirect_stdout(io.StringIO()):
                league.main(['train', '--run', 'bad', *bad])

    def test_a_mentor_starts_from_the_play_of_the_adviser(self):
        run, text = self.train('--eval_every', '2', '--mentor', '0.1', '--eval_greedy', '2', '--eval_rivals', 'v1312',
                               '--mix', 'self=0.4,past=0.2,v1312=0.4', '--pool_every', '1', '--warmup', '0',
                               run='mentor', iterations=2)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        # An untrained network already plays like the adviser, which marks nine times in ten.
        self.assertGreater(self.marked(run, 1), .75, text)
        for kind in ('self', 'past', 'v1312'):
            self.assertGreater(rows[0]['games'][kind]['hints']['taken'], .85)
        self.assertGreater(rows[0]['fit']['followed'], .85)
        self.assertTrue(all(r['fit']['before']['logpDrift'] < 2e-5 for r in rows))
        # The run owns a head for the weight of the hint. It starts at zero and is trained with the rest.
        first, last = (league.read_json(run / f'iter-{it:04d}' / 'policy.json')['weights']['T'] for it in (0, 2))
        self.assertEqual(first, [0.] * 9)
        self.assertGreater(max(abs(x) for x in last), 1e-4)
        evals = league.read_rows(run / 'eval.jsonl')
        self.assertEqual([e['it'] for e in evals], [0, 2])
        self.assertTrue(all(e['v1312Greedy']['greedy'] and not e['v1312']['greedy'] and 'initial' not in e
                            for e in evals))
        # Without sampling the fresh network takes every hint. With sampling it leaves about one in ten.
        self.assertEqual(evals[0]['v1312Greedy']['taken'], 1)
        self.assertTrue(.8 < evals[0]['v1312']['taken'] < 1)
        self.assertEqual(evals[0]['v1312Greedy']['paired'], 18)
        detail = evals[0]['v1312Greedy']['detail']
        self.assertEqual(len(detail), 18)
        self.assertEqual(sorted({row[0] for row in detail}), [0, 1, 2, 3, 4, 5])
        self.assertEqual((sum(row[2] for row in detail), sum(row[3] for row in detail)),
                         (evals[0]['v1312Greedy']['wins'], evals[0]['v1312Greedy']['base']))
        with contextlib.redirect_stdout(io.StringIO()):
            league.main(['report', '--run', 'mentor'])
        report = (run / 'report.md').read_text(encoding='utf8')
        self.assertIn('| 0 | v1312Greedy |', report)
        self.assertIn('| 2 | v1312 |', report)
        with self.assertRaises(ValueError), contextlib.redirect_stdout(io.StringIO()):
            league.main(['train', '--run', 'bad', '--mentor', '1'])

    def test_a_full_batch_starts_no_further_game(self):
        run, text = self.train('--eval_every', '0', '--max_frames', '400', run='budget', iterations=2)
        rows = [r for r in league.read_rows(run / 'metrics.jsonl') if 'it' in r]
        for r in rows:
            self.assertEqual(r['planned'], 24)
            self.assertLess(r['played'], 24)
            self.assertEqual(r['failed'], 0)
            # Every game that started is learned from. Two workers finish at most one game past the budget.
            self.assertGreaterEqual(r['fit']['frames'], 400)
            self.assertLess(r['fit']['frames'], 400 + 2 * 72)
            self.assertEqual(sum(g['n'] for g in r['games'].values()), r['played'])
            self.assertEqual(len(league.read_json(run / f"iter-{r['it']:04d}" / 'games.json')), r['played'])
            # The games start in a random order, so a short batch still holds several kinds of game.
            self.assertGreater(len(r['games']), 1)
        self.assertIn('frames was reached after', text)
        self.assertFalse((run / 'errors.jsonl').exists())
        with self.assertRaises(ValueError), contextlib.redirect_stdout(io.StringIO()):
            league.main(['train', '--run', 'bad', '--max_frames', '-1'])

    def test_games_start_in_the_given_order_until_the_batch_is_full(self):
        game = lambda j: dict(request=league.play_request(j, 1, ['v1312'] * (2 + j % 3), None, 16, 'tempo'))
        pool = league.Pool(1, Path(self.folder.name) / 'logs')
        try:
            seen = []
            def enough(stats):
                seen.append(stats['j'])
                return len(seen) == 2
            results = pool.run([game(j) for j in (36, 37, 38, 39)], order=[3, 1, 0, 2], enough=enough)
            self.assertEqual(seen, [39, 37])
            self.assertEqual([s and s['j'] for s, _ in results], [None, 37, None, 39])
            self.assertEqual([e for _, e in results], [league.SKIPPED, None, league.SKIPPED, None])
            # Without a stop rule every game is played, in any order.
            results = pool.run([game(j) for j in (36, 37, 38)], order=[2, 0, 1])
            self.assertEqual([s['j'] for s, _ in results], [36, 37, 38])
        finally:
            pool.close()

    def test_failed_games_are_reported_and_too_many_stop_the_run(self):
        run, text = self.train('--eval_every', '0', '--train_maps', '36-40,999', run='flaky', iterations=1)
        row = league.read_rows(run / 'metrics.jsonl')[-1]
        self.assertEqual((row['played'], row['failed']), (20, 4))
        self.assertIn('Toy failure', league.read_rows(run / 'errors.jsonl')[0]['errors'][0])
        with self.assertRaisesRegex(RuntimeError, '20%'):
            self.train('--eval_every', '0', '--train_maps', '36,999', run='broken', iterations=1)

    def test_closing_the_pool_stops_a_running_batch(self):
        # What Ctrl+C does: the pool is closed while its threads still wait for games.
        pool = league.Pool(2, Path(self.folder.name) / 'logs', timeout=60)
        silent = dict(request=league.play_request(998, 1, ['learner'] * 4, None, 16, 'tempo'))
        results = []
        thread = threading.Thread(target=lambda: results.append(pool.run([silent] * 6)))
        thread.start()
        time.sleep(.5)
        began = time.time()
        pool.close(grace=3)
        thread.join(30)
        self.assertFalse(thread.is_alive())
        self.assertLess(time.time() - began, 15)
        # No worker was started again and no further game was handed out.
        self.assertTrue(all(node.proc.poll() is not None for node in pool.nodes))
        self.assertEqual([stats for stats, _ in results[0]], [None] * 6)
        self.assertEqual(pool.run([silent]), [(None, 'No worker was left to play this game')])

    def test_a_worker_that_grew_too_large_is_replaced_after_its_game(self):
        game = dict(request=league.play_request(36, 1, ['v1312'] * 2, None, 16, 'tempo'))
        for limit, renewed in ((0, True), (10 ** 6, False)):
            pool = league.Pool(1, Path(self.folder.name) / 'logs', recycle_mb=limit)
            try:
                first = pool.nodes[0].proc.pid
                (stats, error), = pool.run([game])
                self.assertIsNone(error)
                self.assertGreater(stats['rss'], 10)
                self.assertEqual(pool.nodes[0].proc.pid != first, renewed)
                self.assertIsNone(pool.run([game])[0][1])
            finally:
                pool.close()

    def test_text_that_is_not_a_reply_is_kept_out_of_the_protocol(self):
        noisy = Path(self.folder.name) / 'noisy.mjs'
        noisy.write_text("console.log('loading');console.log('[1,2]');await import(%s)\n" % json.dumps(TOY.as_uri()),
                         encoding='utf8')
        pool = league.Pool(1, Path(self.folder.name) / 'logs', command=[NODE, str(noisy)])
        try:
            self.assertEqual(pool.info['S'], 6)
        finally:
            pool.close()
        log = (Path(self.folder.name) / 'logs' / 'worker-0.log').read_text(encoding='utf8')
        self.assertEqual(log.splitlines(), ['loading', '[1,2]'])

    def test_a_silent_or_dead_worker_is_replaced(self):
        run, text = self.train('--eval_every', '0', '--train_maps', '36-45,997,998', '--game_timeout', '2',
                               run='stuck', iterations=2)
        rows = league.read_rows(run / 'metrics.jsonl')
        self.assertEqual([(r['played'], r['failed']) for r in rows], [(20, 4), (20, 4)])
        errors = ' '.join(e for row in league.read_rows(run / 'errors.jsonl') for e in row['errors'])
        self.assertIn('TimeoutError', errors)
        self.assertIn('exited with code 3', errors)

    def test_preflight_measures_speed_and_checks_the_learner(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            code = league.main(['preflight', '--workers', '2'])
        report = league.read_json(league.HOME / 'preflight' / 'preflight.json')
        # The archived reference games are not part of the toy setup.
        self.assertEqual(code, 1)
        self.assertEqual([c['name'] for c in report['checks'] if not c['ok']], ['archive replay'], out.getvalue())
        self.assertEqual([(r['kind'], r['cap']) for r in report['speed']],
                         [('self', 128), ('self', 256), ('self', 512), ('follow', 128), ('follow', 256),
                          ('follow', 512), ('v1312', 256), ('mentor self', 128), ('mentor v1312', 128),
                          ('hint self', 256), ('hint v1312', 256)])
        self.assertTrue(all(r['games'] == 3 and r['failed'] == 0 for r in report['speed']))
        by = {(r['kind'], r['cap']): r for r in report['speed']}
        self.assertEqual(by[('follow', 128)]['taught']['inMenu'], 1)
        self.assertGreater(by[('mentor self', 128)]['hints']['taken'], .85)
        self.assertLess(by[('hint self', 256)]['hints']['taken'], .6)
        self.assertNotIn('hints', by[('self', 128)])
        self.assertEqual([r['arm'] for r in report['plans']], ['mentor', 'imitation', 'reinforcement'])
        for row in report['plans']:
            self.assertEqual(row['workers'], 2)
            self.assertAlmostEqual(row['collectSeconds'], row['games'] * row['secondsPerGame'] / 2)
        self.assertTrue(all(48 <= r['games'] <= 384 and r['games'] % 12 == 0 for r in report['plans']))
        self.assertLess(report['learner']['logpDrift'], 2e-5)
        self.assertGreater(report['learner']['frames'], 400)
        # The mentor games use a network whose weight for the hint is not zero.
        self.assertLess(report['learnerMentor']['logpDrift'], 2e-5)
        self.assertGreater(report['learnerMentor']['frames'], 100)
        self.assertEqual([c['name'] for c in report['checks'] if c['ok']],
                         [f'a mentor seat without an opinion replays v13.12 on map {j}{dice}'
                          for j in (36, 37, 38) for dice in ('', ' under other dice')] +
                         ['learner reproduces worker probabilities', 'learner reproduces the weight of the hint'])
        self.assertEqual([c['name'] for c in report['checks'] if not c['ok']], ['archive replay'])
        self.assertFalse(list((league.HOME / 'preflight').rglob('*.mvlg')))

    def test_evaluation_command_scores_a_given_policy(self):
        run, _ = self.train('--eval_every', '0', iterations=1)
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['eval', '--run', 'toy', '--workers', '2', '--maps', '0-2', '--rivals', 'initial',
                         '--policy', str(run / 'iter-0001' / 'policy.json')])
        row = json.loads(out.getvalue().splitlines()[-1])
        self.assertEqual(row['initial']['n'], 9)
        self.assertEqual({k: v['n'] for k, v in row['initial']['byPlayers'].items()}, {'2': 2, '3': 3, '4': 4})
        self.assertNotIn('v1312', row)
        # Options of an evaluation do not change the stored run.
        before = (run / 'config.json').read_bytes()
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['eval', '--run', 'toy', '--workers', '2', '--maps', '0-2', '--rivals', 'initial',
                         '--cap', '64', '--eval_greedy', '1'])
        row = json.loads(out.getvalue().splitlines()[-1])
        self.assertEqual((row['cap'], row['initialGreedy']['greedy'], 'initial' in row), (64, True, False))
        self.assertEqual((run / 'config.json').read_bytes(), before)

    def evaluate(self, *options, run='dice'):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['eval', '--run', run, '--workers', '2', '--rivals', 'v1312', *options])
        return json.loads(out.getvalue().splitlines()[-1]), out.getvalue()

    def test_an_evaluation_under_several_dice_streams_is_paired_stream_by_stream(self):
        run, _ = self.train('--eval_every', '0', '--mentor', '0.1', '--warmup', '0', '--pool_every', '1',
                            '--mix', 'self=0.4,past=0.2,v1312=0.4', run='dice', iterations=1)
        fresh = str(run / 'iter-0000' / 'policy.json')
        row, text = self.evaluate('--maps', '0-5', '--eval_dice', '3', '--eval_greedy', '2', '--policy', fresh)
        self.assertEqual((row['dice'], row['overlap'], len(row['sha256'])), (3, 0, 64))
        self.assertNotIn('WARNING', text)
        # 18 seats under three dice streams, each against v13.12 in the same seat, map and stream.
        greedy, sampled = row['v1312Greedy'], row['v1312']
        for item in (greedy, sampled):
            self.assertEqual((item['n'], item['paired'], item['dice'], item['maps'], item['failed']), (54, 54, 3, 6, 0))
            self.assertEqual(sorted({d[6] for d in item['detail']}), [0, 1, 2])
            self.assertEqual((sum(d[2] for d in item['detail']), sum(d[3] for d in item['detail'])),
                             (item['wins'], item['base']))
            self.assertEqual(item['wins'] - item['base'], item['gains'] - item['drops'])
            self.assertAlmostEqual(item['diff'], (item['gains'] - item['drops']) / 54)
            self.assertEqual(sum(c['paired'] for c in item['byPlayers'].values()), 54)
            self.assertEqual(sum(c['gains'] for c in item['byPlayers'].values()), item['gains'])
        # Exactly one seat of each control game wins.
        self.assertEqual(greedy['base'], 18)
        # Under every stream the fresh network takes each hint and repeats the game of v13.12.
        self.assertEqual((greedy['same'], greedy['gains'], greedy['drops'], greedy['diff'], greedy['diffCi']),
                         (54, 0, 0, 0, [0, 0]))
        self.assertEqual((league.verdict(greedy), greedy['need'], greedy['resolves']), ('same games', None, None))
        # With sampling it leaves some hints, so games part from the control and seats flip both ways.
        self.assertLess(sampled['same'], 54)
        self.assertGreater(sampled['gains'] + sampled['drops'], 0)
        low, high = sampled['diffCi']
        self.assertTrue(low < sampled['diff'] < high and sampled['resolves'] > 0)
        self.assertGreater(sampled['need']['0.02'], sampled['need']['0.05'])
        # v13.12 against itself: three streams of six maps, and what the change of stream alone does.
        cache = league.read_json(run / 'eval-control.json')
        self.assertEqual(sorted(cache), sorted(f'{j}/7340033' + tail for j in range(6) for tail in ('', '/1', '/2')))
        self.assertTrue(any(cache[f'{j}/7340033']['hash'] != cache[f'{j}/7340033/1']['hash'] for j in range(6)))
        noise = greedy['noise']
        self.assertEqual(noise, sampled['noise'])
        self.assertEqual((noise['streams'], noise['all']['maps'], noise['all']['pairs']), (3, 6, 18))
        self.assertEqual(noise['all']['lostWon'], noise['all']['wonLost'])
        self.assertGreater(noise['all']['changed'], 0)
        self.assertIn('(dice alone +', text)
        self.assertIn('same games', text)
        self.assertIn(f"v1312: finds a true difference of {sampled['resolves']:.3f} four times in five. With 3 dice "
                      f"streams a map, 5 points need {sampled['need']['0.05']} seat-games", text)
        # One stream is the default. The control still has a second one for the dice alone.
        row, _ = self.evaluate('--maps', '0-2', '--policy', fresh)
        self.assertEqual((row['v1312']['n'], row['v1312']['dice'], row['v1312']['noise']['streams']), (9, 1, 2))
        self.assertEqual(row['v1312']['noise']['all']['pairs'], 3)
        # Maps that training games of the run have used are counted and flagged.
        row, text = self.evaluate('--maps', '0-2,36-38', '--policy', fresh)
        self.assertEqual(row['overlap'], 3)
        self.assertIn('WARNING: 3 of 6 maps were used by training games', text)
        with contextlib.redirect_stdout(io.StringIO()):
            league.main(['report', '--run', 'dice'])
        report = (run / 'report.md').read_text(encoding='utf8')
        self.assertIn('## Evaluations by hand', report)
        self.assertIn('| iter-0000 | 0-5 | 0 | v1312Greedy | 3 | 18/54 |', report)
        self.assertIn('| iter-0000 | 0-2,36-38 | 3 | v1312 | 1 |', report)
        self.assertIn('| +0.000 | +0.000 to +0.000 |  | same games | 54 |', report)
        with self.assertRaises(ValueError), contextlib.redirect_stdout(io.StringIO()):
            league.main(['eval', '--run', 'dice', '--eval_dice', '0'])

    def test_confirmation_maps_are_for_eval_alone_and_every_look_is_kept(self):
        first = str(league.CONFIRM_FROM)
        for option in ('--train_maps', '--eval_maps'):
            with self.assertRaises(ValueError), contextlib.redirect_stdout(io.StringIO()):
                league.main(['train', '--run', 'bad', option, f'{first}-{league.CONFIRM_FROM + 5}'])
        run, _ = self.train('--eval_every', '0', run='dice', iterations=1)
        maps = f'{first}-{league.CONFIRM_FROM + 2}'
        row, text = self.evaluate('--maps', maps)
        self.assertIn('3 confirmation maps, looked at 0 times before', text)
        row, text = self.evaluate('--maps', maps, '--eval_dice', '2')
        self.assertIn('3 confirmation maps, looked at 1 times before', text)
        looks = league.read_rows(league.HOME / 'confirm.jsonl')
        self.assertEqual([(r['run'], r['maps'], r['dice'], r['v1312']['n']) for r in looks],
                         [('dice', maps, 1, 9), ('dice', maps, 2, 18)])
        self.assertEqual(looks[1]['v1312']['diff'], row['v1312']['diff'])
        self.assertEqual(looks[1]['sha256'], row['sha256'])
        # The development maps leave no entry.
        self.evaluate('--maps', '0-2')
        self.assertEqual(len(league.read_rows(league.HOME / 'confirm.jsonl')), 2)
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['bundle'])
        with zipfile.ZipFile(out.getvalue().splitlines()[-1]) as z:
            self.assertIn('confirm.jsonl', z.namelist())

    def test_noise_shows_what_the_dice_alone_do(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['noise', '--workers', '2', '--maps', '0-11', '--dice', '5', '--block', '6'])
        text = out.getvalue()
        report = league.read_json(league.HOME / 'noise' / 'noise.json')
        self.assertEqual((report['streams'], report['maps'], report['games'], report['failed']), (5, 12, 60, 0))
        flips = report['flips']
        self.assertEqual({k: v['maps'] for k, v in flips.items() if k != 'streams'}, {'all': 12, '2': 4, '3': 4, '4': 4})
        self.assertEqual((flips['all']['pairs'], flips['2']['pairs']), (120, 40))
        # In each pair of streams one seat wins under the first: 20 ordered pairs of 12 maps.
        self.assertEqual((flips['all']['won'], flips['all']['lost']), (240, 20 * 36 - 240))
        self.assertEqual(flips['all']['lostWon'], flips['all']['wonLost'])
        self.assertTrue(0 < flips['all']['changed'] < 120)
        # Two blocks of six maps under five reference streams: ten evaluations of 18 seat-games in which the
        # candidate is v13.12 itself, each of its seats from a game under dice of its own.
        aa = report['aa']
        self.assertEqual((aa['block'], aa['seats'], aa['comparisons'], len(aa['rows'])), (6, 18, 10, 10))
        self.assertEqual(sorted({(r['first'], r['stream']) for r in aa['rows']}), [(j, a) for j in (0, 6) for a in range(5)])
        for r in aa['rows']:
            self.assertAlmostEqual(r['diff'], (r['gains'] - r['drops']) / 18)
            self.assertLessEqual(r['ci'][0], r['ci'][1])
        self.assertAlmostEqual(aa['largest'], max(abs(r['diff']) for r in aa['rows']))
        self.assertEqual(aa['outside'], sum(r['ci'][0] > 0 or r['ci'][1] < 0 for r in aa['rows']))
        self.assertEqual(list(report['need']), ['0.1', '0.05', '0.03', '0.02', '0.01'])
        self.assertEqual(report['need']['0.05'], math.ceil(2.801564 ** 2 * report['variance'] / .05 ** 2))
        self.assertIn('all maps: other dice, other winner in', text)
        self.assertIn('v13.12 as its own candidate, 10 evaluations of 18 seat-games', text)
        self.assertIn('seat-games to find a true difference: 10% ', text)
        # A second call plays nothing: every game is on file.
        before = (league.HOME / 'noise' / 'eval-control.json').read_bytes()
        with contextlib.redirect_stdout(io.StringIO()):
            league.main(['noise', '--workers', '1', '--maps', '0-11', '--dice', '5', '--block', '6'])
        self.assertEqual((league.HOME / 'noise' / 'eval-control.json').read_bytes(), before)
        self.assertEqual(league.read_json(league.HOME / 'noise' / 'noise.json')['flips'], flips)
        # Two streams give the flips alone.
        with contextlib.redirect_stdout(io.StringIO()):
            league.main(['noise', '--workers', '1', '--maps', '0-2', '--dice', '2'])
        small = league.read_json(league.HOME / 'noise' / 'noise.json')
        self.assertEqual((small['games'], small['flips']['all']['pairs'], 'aa' in small, 'need' in small),
                         (6, 3, False, False))
        with contextlib.redirect_stdout(io.StringIO()) as out:
            league.main(['bundle'])
        with zipfile.ZipFile(out.getvalue().splitlines()[-1]) as z:
            self.assertTrue({'noise/noise.json', 'noise/eval-control.json'} <= set(z.namelist()))
        with self.assertRaises(ValueError), contextlib.redirect_stdout(io.StringIO()):
            league.main(['noise', '--maps', '0-2', '--dice', '1'])


if __name__ == '__main__':
    unittest.main()
