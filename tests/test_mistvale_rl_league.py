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
        # Without imitation no v13.12 seat is followed and teacher-only games are dropped.
        quiet = plan(False)
        self.assertEqual({t['type'] for t in quiet}, {'self', 'past', 'v1312'})
        self.assertFalse(any(t['request']['teach'] for t in quiet))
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
        # The toy game has no archived reference games, whether or not the handoff archive is restored here.
        self.archive, league.ARCHIVE = league.ARCHIVE, Path(self.folder.name) / 'no-archive'
        os.environ['MISTVALE_LEAGUE_WORKER'] = json.dumps([NODE, str(TOY)])

    def tearDown(self):
        league.HOME, league.ARCHIVE = self.home, self.archive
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
                'scripts/mistvale-rl-league-policy.mjs', 'scripts/mistvale-rl-league-rollout.mjs',
                'scripts/mistvale-rl-league-worker.mjs', 'scripts/mistvale_rl_league.py',
                'scripts/mistvale_rl_league_learn.py', 'tests/mistvale-rl-league-rollout.test.mjs',
                'tests/mistvale-rl-league-toy-worker.mjs', 'tests/test_mistvale_rl_league.py'])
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
        self.assertLess(rows[-1]['fit']['before']['nll'], rows[0]['fit']['before']['nll'] - .3, text)
        self.assertGreater(rows[-1]['games']['v1312']['taught']['agree'],
                           rows[0]['games']['v1312']['taught']['agree'] + .3)
        self.assertGreater(self.marked(run, 4), self.marked(run, 1) + .25)
        self.assertFalse((run / 'eval.jsonl').exists())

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
        self.assertTrue(all(48 <= r['games'] <= 384 and r['games'] % 12 == 0 for r in report['plans']))
        self.assertLess(report['learner']['logpDrift'], 2e-5)
        self.assertGreater(report['learner']['frames'], 400)
        # The mentor games use a network whose weight for the hint is not zero.
        self.assertLess(report['learnerMentor']['logpDrift'], 2e-5)
        self.assertGreater(report['learnerMentor']['frames'], 100)
        self.assertEqual([c['name'] for c in report['checks'] if c['ok']],
                         [f'a mentor seat without an opinion replays v13.12 on map {j}' for j in (36, 37, 38)] +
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


if __name__ == '__main__':
    unittest.main()
