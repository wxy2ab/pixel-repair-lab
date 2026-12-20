"""The host queue may inspect panel completion, but never its results."""
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import mistvale_rl_league_schedule as queue


class Schedule(unittest.TestCase):
    def test_no_reuse_of_probe_or_evaluation_maps(self):
        train = set(queue.league.ranges(queue.MAPS))
        self.assertEqual(train, set(range(36, 324)) - set(range(84, 90)))
        self.assertEqual([sum(j % 3 == k for j in train) for k in range(3)], [94] * 3)

    def test_batch_target_uses_the_training_worker_count(self):
        sample = {'secondsPerGame': 15, 'framesPerGame': 200}
        self.assertEqual(queue.batch_size(sample, 3), 120)
        self.assertEqual(queue.batch_size(sample, 6), 240)
        self.assertEqual(queue.batch_size(dict(sample, framesPerGame=1000), 6), 120)

    def test_gate_requires_closed_complete_panel_without_reading_results(self):
        with tempfile.TemporaryDirectory() as d, patch.object(Path, 'glob') as glob:
            panel = Path(d)
            self.assertFalse(queue.options_complete(panel))
            (panel / 'report.json').write_bytes(b'not JSON')
            pid = panel / 'trainer.pid'
            pid.touch()
            self.assertFalse(queue.options_complete(panel))
            glob.assert_not_called()
            pid.unlink()
            glob.side_effect = [range(360), range(1439), range(360), range(1440)]
            self.assertFalse(queue.options_complete(panel))
            self.assertTrue(queue.options_complete(panel))

    def test_incomplete_or_divergent_baseline_stops_before_training(self):
        row = dict(n=108, paired=108, failed=0, gains=0, drops=0, same=108, taken=1)
        queue.validate_eval(queue.MENTOR, 0, dict(v1312Greedy=row))
        for mismatch in (dict(paired=107), dict(failed=1), dict(gains=4)):
            with self.assertRaises(RuntimeError):
                queue.validate_eval(queue.MENTOR, 0, dict(v1312Greedy={**row, **mismatch}))
        queue.validate_eval(queue.IMITATE, 0, dict(v1312Greedy=dict(row, drops=15)))

    def test_failed_preflight_cannot_start_smoke(self):
        with tempfile.TemporaryDirectory() as d, patch.object(queue, 'HOME', Path(d)), \
                patch.object(queue, 'ARENA', Path(d)), patch.object(queue, 'status'), \
                patch.object(queue.league, 'bank_maps', return_value=list(range(324))), \
                patch.object(queue, 'options_complete', return_value=True), \
                patch.object(queue, 'wait_for_slot'), patch.object(queue.league, 'main', return_value=1) as main:
            with self.assertRaisesRegex(RuntimeError, 'Preflight failed'):
                queue.execute()
            self.assertEqual(main.call_count, 1)

    def test_checkpoint_stops_five_rejections(self):
        bad = dict(collectSeconds=10, fitSeconds=20, fit=dict(accepted=False))
        with patch.object(queue, 'status'), patch.object(queue.league, 'read_json', return_value=bad):
            with self.assertRaisesRegex(RuntimeError, 'rejected'):
                queue.checkpoint(Path('mentor-a'), 5, bad, None)
            with self.assertRaisesRegex(RuntimeError, '30 minutes'):
                queue.checkpoint(Path('mentor-a'), 1, dict(bad, fitSeconds=1801), None)

    def test_stop_and_disk_guards_at_a_safe_boundary(self):
        with tempfile.TemporaryDirectory() as d, patch.object(queue, 'QUEUE', Path(d)), \
                patch.object(queue.shutil, 'disk_usage') as usage:
            usage.return_value.free = 10 * 2**30
            queue.safe_boundary()
            usage.return_value.free -= 1
            with self.assertRaisesRegex(RuntimeError, '10 GiB'):
                queue.safe_boundary()
            (Path(d) / 'STOP').touch()
            with self.assertRaises(InterruptedError):
                queue.safe_boundary()

    def test_confirmation_only_after_positive_fixed_screen(self):
        report = dict(ok=True, speed=[dict(failed=0)],
                      plans=[dict(arm=arm, framesPerGame=500, secondsPerGame=20)
                             for arm in ('mentor', 'imitation')])
        with tempfile.TemporaryDirectory() as d, patch.object(queue, 'HOME', Path(d)), \
                patch.object(queue, 'ARENA', Path(d)), patch.object(queue, 'status') as status, \
                patch.object(queue, 'options_complete', return_value=True), \
                patch.object(queue.league, 'bank_maps', return_value=list(range(324))), \
                patch.object(queue, 'wait_for_slot'), patch.object(queue, 'bundle', return_value='review.zip'), \
                patch.object(queue, 'invoke', return_value=0), patch.object(queue, 'measure_noise') as noise, \
                patch.object(queue, 'register_confirmation') as register, patch.object(queue, 'train') as train, \
                patch.object(queue.league, 'read_json', return_value=report), \
                patch.object(queue, 'extra_eval') as evaluate:
            for verdict in ('within noise', 'below v13.12', 'same games', 'above v13.12'):
                with self.subTest(verdict=verdict):
                    for mock in (register, evaluate, train, noise):
                        mock.reset_mock()
                    evaluate.return_value = verdict, 'frozen'
                    queue.execute()
                    noise.assert_called_once()
                    expected = [('mentor-a', {})]
                    if verdict == 'above v13.12':
                        register.assert_called_once()
                        expected.append(('mentor-a', dict(confirm_sha='frozen')))
                    else:
                        register.assert_not_called()
                    self.assertEqual([(c.args[0], c.kwargs) for c in evaluate.call_args_list],
                                     expected + [('imitate-a', {})])
                    self.assertEqual([c.args[:4] for c in train.call_args_list],
                                     [('smoke', 2, 3, 24), ('mentor-a', 40, 4, 120), ('imitate-a', 30, 4, 120)])
                    status.assert_called_with('completed', feedback='review.zip')

    def test_registration_rejects_overlap_without_retry(self):
        with tempfile.TemporaryDirectory() as d, patch.object(queue.league, 'BANK', Path(d)), \
                patch.object(queue, 'wait_for_slot'), patch.object(queue, 'safe_boundary'), \
                patch.object(queue, 'HOME', Path(d)), patch.object(queue.subprocess, 'run') as register:
            item = dict(config=dict(seed=123), terrain='terrain')
            page = dict(manifest=dict(index=900, maps=[item] * 36))
            with patch.object(queue.league, 'read_json', side_effect=[dict(maps=[item])] * 3 + [page]):
                with self.assertRaisesRegex(RuntimeError, 'overlap'):
                    queue.register_confirmation()
                register.assert_called_once()

    def test_resume_d_uses_saved_optimizer_and_keeps_the_remaining_evaluations(self):
        league = queue.league
        worker = json.dumps(['node', str(league.ROOT / 'tests/mistvale-rl-league-toy-worker.mjs')])
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d, patch.dict(os.environ, MISTVALE_LEAGUE_WORKER=worker), \
                patch.object(queue, 'HOME', Path(d)), patch.object(queue, 'QUEUE', Path(d) / 'queue'), \
                patch.object(league, 'HOME', Path(d)), patch.object(league, 'BANK', Path(d) / 'no-bank'), \
                patch.object(league, 'ARCHIVE', Path(d) / 'no-archive'), patch.object(queue, 'available_gib', return_value=16), \
                patch.object(queue, 'safe_boundary'), contextlib.redirect_stdout(io.StringIO()):
            run = Path(d) / queue.IMITATE

            def interrupt(folder, it, row, result):
                queue.checkpoint(folder, it, row, result)
                if it == 4:
                    raise InterruptedError('simulated stop')

            with self.assertRaises(InterruptedError):
                league.main(['train', '--run', queue.IMITATE, '--workers', '2', '--games', '12',
                             '--iterations', '30', '--train_maps', queue.MAPS, '--hidden', '8', '--action', '6',
                             '--eval_every', '10', '--eval_greedy', '1', '--eval_rivals', 'v1312',
                             '--hint', '1', '--bc', '1', '--warmup', '30'], checkpoint=interrupt)
            queue.status('stopped', reason='simulated stop')
            config = (run / 'config.json').read_bytes()
            old = league.read_rows(run / 'metrics.jsonl')
            with self.assertRaisesRegex(RuntimeError, 'latest D'):
                queue.validate_d_checkpoint(3)
            saved = queue.validate_d_checkpoint(4)
            self.assertEqual(saved['optimizerSteps'], old[-1]['fit']['optimizerSteps'])
            with patch.object(league.learn, 'load_optimizer', return_value={'t': 0}):
                with self.assertRaisesRegex(RuntimeError, 'Adam step'):
                    queue.validate_d_checkpoint(4)
            queue.resume_d(saved)
            self.assertEqual((run / 'config.json').read_bytes(), config)
            rows = league.read_rows(run / 'metrics.jsonl')
            self.assertEqual(rows[:4], old)
            self.assertEqual([r['it'] for r in rows], list(range(1, 31)))
            self.assertEqual(rows[4]['fit']['optimizerSteps'],
                             saved['optimizerSteps'] + sum(s['steps'] for s in rows[4]['fit']['history']))
            self.assertEqual([r['it'] for r in league.read_rows(run / 'eval.jsonl')], [0, 10, 20, 30])
            final, = league.read_rows(run / 'eval-manual.jsonl')
            self.assertEqual((final['hint'], final['v1312']['paired'], final['v1312Greedy']['paired']), (0, 108, 108))
            status = league.read_json(queue.QUEUE / 'status.json')
            self.assertEqual(status['phase'], 'completed')
            self.assertTrue((Path(d) / status['feedback']).is_file())
            with self.assertRaisesRegex(RuntimeError, 'stopped'):
                queue.validate_d_checkpoint(4)

    def test_full_sample_sizes_and_review_bundle_with_toy_engine(self):
        league = queue.league
        worker = json.dumps(['node', str(league.ROOT / 'tests/mistvale-rl-league-toy-worker.mjs')])
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d, patch.dict(os.environ, MISTVALE_LEAGUE_WORKER=worker), \
                patch.object(queue, 'HOME', Path(d)), patch.object(queue, 'QUEUE', Path(d) / 'queue'), \
                patch.object(league, 'HOME', Path(d)), patch.object(league, 'BANK', Path(d) / 'no-bank'), \
                patch.object(league, 'ARCHIVE', Path(d) / 'no-archive'), patch.object(queue, 'available_gib', return_value=16), \
                patch.object(queue, 'safe_boundary'), contextlib.redirect_stdout(io.StringIO()):
            queue.measure_noise()
            for name, it in ((queue.MENTOR, 40), (queue.IMITATE, 30)):
                args = ['--mentor', '0.05'] if name == queue.MENTOR else ['--hint', '1']
                league.main(['train', '--run', name, '--iterations', '1', '--games', '12', '--workers', '2',
                             '--train_maps', '36-47', '--eval_every', '0', '--hidden', '8', '--action', '6', *args])
                run = Path(d) / name
                shutil.copytree(run / 'iter-0001', run / f'iter-{it:04d}')
            _, sha = queue.extra_eval(queue.MENTOR)
            with self.assertRaisesRegex(RuntimeError, 'same unseen'):
                queue.extra_eval(queue.MENTOR, confirm_sha='other')
            queue.extra_eval(queue.MENTOR, confirm_sha=sha)
            with self.assertRaisesRegex(RuntimeError, 'same unseen'):
                queue.extra_eval(queue.MENTOR, confirm_sha=sha)
            queue.extra_eval(queue.IMITATE)
            rows = league.read_rows(queue.QUEUE / 'history.jsonl')
            self.assertEqual([r['paired'] for r in rows if r['phase'] == 'evaluated'], [864, 1296, 108])
            with zipfile.ZipFile(Path(d) / queue.bundle()) as z:
                self.assertTrue({'noise/noise.json', 'confirm.jsonl', 'queue/history.jsonl',
                                 'mentor-a/eval-manual.jsonl', 'imitate-a/eval-manual.jsonl',
                                 'scripts/mistvale_rl_league_schedule.py'} <= set(z.namelist()))


if __name__ == '__main__':
    unittest.main()
