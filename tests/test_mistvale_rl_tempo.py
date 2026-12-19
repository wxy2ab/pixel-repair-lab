"""Audit the SEARCH schedule and saved on-policy inputs without running an arena."""
import contextlib
import gzip
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import mistvale_rl_tempo as tempo
from mistvale_rl_fit import dataset, evaluate, unpack
from mistvale_rl_trust import _measure


class Schedule(unittest.TestCase):
    def test_disjoint_balanced_and_deterministic(self):
        self.assertEqual(tempo.HOLD, (84, 85, 86))
        used = set()
        for i in range(36):
            tasks = tempo.schedule(i)
            self.assertEqual(tasks, tempo.schedule(i))
            self.assertEqual([j % 3 for j, _ in tasks], [0, 1, 2])
            for j, seed in tasks:
                self.assertIn(j, range(108, 216) if i else (60, 61, 62))
                self.assertNotIn(j, tempo.HOLD)
                self.assertNotIn(j, used)
                self.assertEqual(seed, 20771 + j + 65537 * i)
                used.add(j)
        self.assertEqual(len(used), 108)
        for invalid in (84, 107, 216):
            with patch.object(tempo, 'full', return_value=invalid), self.assertRaises(ValueError):
                tempo.schedule(1)
        for limit in (0, 37):
            with self.assertRaises(ValueError):
                tempo.main(Mock(version=tempo.START.name), limit)

    def test_registered_search_terrain_is_disjoint(self):
        bank = tempo.HOME.parent / 'inlet-selfplay-bank'
        if not (bank / 'page-1.json').exists():
            self.skipTest('SEARCH manifests are not installed')
        train = [j for i in range(36) for j, _ in tempo.schedule(i)]
        terrain = {}
        for page in (1, 2, 3, 4, 5):
            m = tempo.read(bank / f'page-{page}.json')['manifest']
            self.assertEqual((m['split'], m['index']), ('search', page))
            for k, row in enumerate(m['maps']):
                j = page * 36 + k
                self.assertEqual((row['i'], row['players']), (468000 + j, 2 + j % 3))
                terrain[j] = row['terrain']
        self.assertEqual(len({terrain[j] for j in train + list(tempo.HOLD)}), 111)

    def test_real_pilot_log_probabilities_and_targets(self):
        if not (tempo.FIRST / 'plan.json').exists():
            self.skipTest('Frozen SEARCH pilot is not installed')
        paths = [tempo.FIRST / 'tempo' / str(j) for j, _ in tempo.schedule(0)]
        model = tempo.read(tempo.START / 'initial.json')
        rows, parts = dataset(paths, model, False)
        old = unpack(model)
        metrics = evaluate(old, parts)
        self.assertEqual(metrics['n'], 593)
        self.assertLess(max(metrics['logpDrift'], metrics['valueDrift']), 1e-4)
        labels = []
        bank = tempo.HOME.parent / 'inlet-selfplay-bank'
        maps = tempo.read(bank / 'page-1.json')['manifest']['maps']
        for path, (j, seed) in zip(paths, tempo.schedule(0)):
            item = tempo.read(path / 'episode.json')
            meta = item['meta']
            self.assertEqual((meta['actor'], meta['j'], meta['seed'], meta['terrain']),
                             ('tempo', j, seed, maps[j % 36]['terrain']))
            self.assertEqual(item['stats']['winner'], item['data']['result']['winner'])
            with gzip.open(path / 'observations.gz') as f:
                for line in f:
                    frame = json.loads(line)
                    k, r, action = item['data']['trace'][frame['i']]
                    self.assertEqual((k, r), (frame['k'], frame['r']))
                    self.assertEqual(frame['options'][frame['chosen']], action)
                    labels.append(float(k == item['stats']['winner']))
        self.assertEqual(sum(labels), 253)
        self.assertEqual([row[4] for row in rows], labels)
        # A corrupted conditional action logp must fail even for identical weights.
        self.assertEqual(_measure(old, old, parts[:1], True)['kl'], 0)
        first = list(parts[0][0])
        first[5] += .02
        with self.assertRaisesRegex(ValueError, 'Parent predictions'):
            _measure(old, old, [[tuple(first), *parts[0][1:]]], True)


class ControlFlow(unittest.TestCase):
    def setUp(self):
        stack = contextlib.ExitStack()
        self.addCleanup(stack.close)
        base = Path(stack.enter_context(tempfile.TemporaryDirectory()))
        stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
        stack.enter_context(patch.multiple(tempo, START=base/'engine', FIRST=base/'tempo-first',
            stamp=lambda: 'engine', revision=lambda: 'run', budget=Mock()))
        self.worker = Mock(version='engine')
        self.root = tempo.START / 'run'
        tempo.save(tempo.START / 'initial.json', {})
        tempo.save(tempo.FIRST / 'plan.json', {})
        tempo.save(tempo.FIRST / 'summary.json', [])
        for j, seed in tempo.schedule(0):
            self.episode(tempo.FIRST / 'tempo' / str(j), j, seed, 'first')

    def episode(self, dest, j, seed, revision, **changes):
        meta = dict(mode='ppo', j=j, start=1, seed=seed, cap=48, actor='tempo',
                    revision=revision, seat=None, greedy=False, terrain=f'terrain-{j}')
        meta.update(changes)
        stats = dict(n=1, kinds={}, winner=None, reason='timeout', forced=[])
        tempo.save(dest/'episode.json', dict(meta=meta, stats=stats,
                   data=dict(result=dict(remnantTurns=[0]*(2 + j % 3)))))
        if not (dest/'observations.gz').exists():
            (dest/'observations.gz').write_bytes(b'fake')
        return stats

    def reply(self, **changes):
        req = self.worker.send.call_args.args[0]
        if req['mode'] == 'rotation':
            return dict(n=9, wins=0, base=0, changed=0)
        return self.episode(Path(req['dir']), req['j'], req['seed'], req['revision'], **changes)

    def test_resume_and_rotations_do_not_feed_the_optimizer(self):
        self.worker.recv.side_effect = self.reply
        def step(start, dest, i, parent, paths):
            self.assertEqual([int(p.name) for p in paths], [j for j, _ in tempo.schedule(i)])
            self.assertEqual(parent, start/'initial.json' if not i else self.root/str(i-1)/'policy.json')
            tempo.save(dest/'policy.json', dict(i=i))
            return dest/'policy.json', []
        with patch.object(tempo, 'update', step):
            tempo.main(self.worker, 2)
            saved = (self.root/'1'/'result.json').read_bytes()
            self.worker.reset_mock()
            tempo.main(self.worker, 6)
            self.assertEqual((self.root/'1'/'result.json').read_bytes(), saved)
        requests = [call.args[0] for call in self.worker.send.call_args_list]
        rotations = [r for r in requests if r['mode'] == 'rotation']
        self.assertEqual([r['rival'] for r in rotations], ['initial', 'initial', 'v1312'])
        for info in rotations:
            self.assertEqual((info['maps'], info['seed']), (list(tempo.HOLD), 681926))
        train = [r['j'] for r in requests if r['mode'] == 'train']
        self.assertEqual(train, [j for i in range(1, 6) for j, _ in tempo.schedule(i)])

    def test_reject_mislabeled_samples_and_repeated_boards(self):
        for key, value in [('actor', 'other'), ('greedy', True), ('seat', 1),
                           ('mode', 'bc'), ('cap', 32), ('start', 2)]:
            with self.subTest(key=key):
                self.worker.recv.side_effect = lambda: self.reply(**{key: value})
                with self.assertRaisesRegex(ValueError, 'Mismatched receipt'):
                    tempo.collect(self.worker, self.root, self.root/key, 1, tempo.START/'initial.json')
        self.worker.recv.side_effect = lambda: self.reply(terrain='terrain-60')
        with patch.object(tempo, 'update', return_value=(tempo.START/'initial.json', [])) as update:
            with self.assertRaisesRegex(ValueError, 'Repeated training board'):
                tempo.main(self.worker, 2)
            update.assert_called_once()

    def test_stop_blocks_collection(self):
        (tempo.START/'STOP').touch()
        with patch.object(tempo, 'update') as update:
            tempo.main(self.worker, 6)
            update.assert_not_called()
        self.worker.send.assert_not_called()


class Protocol(unittest.TestCase):
    def test_worker_json_and_training_limits(self):
        # Run the actual worker loop against tiny local protocol doubles.
        # No production game, model, lock or archive is opened.
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            js = 'mistvale-rl-tempo-worker.mjs'
            (d/js).write_bytes((tempo.SCRIPTS/js).read_bytes())
            (d/'mistvale-evolution-inlet-ladder-arena-game.mjs').write_text(
                'export const runtime=()=>({close(){}})', encoding='utf8')
            (d/'mistvale-rl-tempo-run.mjs').write_text(
                'export const rollTempo=(_,r)=>({j:r.j})', encoding='utf8')
            (d/'mistvale-rl-tempo-match.mjs').write_text(
                'export function rotation(){console.log("debug");return {n:9}}', encoding='utf8')
            def run(*requests):
                return subprocess.run(['node', js], cwd=d, timeout=15, capture_output=True,
                    input=''.join(json.dumps(req)+'\n' for req in requests), text=True)
            job = dict(mode='train', seed=3, cap=48, j=108)
            ok = run(dict(mode='rotation', seed=4, maps=list(tempo.HOLD)), job, dict(close=True))
            self.assertEqual(ok.returncode, 0, ok.stderr)
            self.assertEqual([json.loads(line) for line in ok.stdout.splitlines()],
                             [dict(ready=True), dict(n=9), dict(j=108)])
            self.assertIn('debug', ok.stderr)
            for invalid in (dict(j=84), dict(j=216), dict(cap=32), dict(seed=.5), dict(mode='bc')):
                bad = run({**job, **invalid})
                self.assertNotEqual(bad.returncode, 0)
                self.assertEqual(json.loads(bad.stdout), dict(ready=True))


if __name__ == '__main__':
    unittest.main()
