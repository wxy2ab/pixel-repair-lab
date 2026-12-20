"""One Windows training queue for the December 2026 Mistvale handoff.

Run with --start only on the host owning the Options panel. After diagnosing
a stopped D run, --resume-d-from N resumes only that saved iteration's successor.
Output lives under rl-league/queue. A STOP file there requests a checkpoint stop.
"""
import argparse
import ctypes
import hashlib
import os
import shutil
import subprocess
import time
import traceback
import zipfile
from datetime import datetime
from pathlib import Path

import numpy as np

import mistvale_rl_league as league

HOME = league.HOME
QUEUE = HOME / 'queue'
ARENA = league.EVOLUTION / 'rl' / 'options-arena-ff9c4b00525b7901180d8e577d75479ef89fc0c38b7ff9936c9bcb0fe91337b3'
MAPS = '36-83,90-323'
SMOKE, MENTOR, IMITATE = 'smoke', 'mentor-a', 'imitate-a'
RUNS = (SMOKE, MENTOR, IMITATE)
NOISE_MAPS = '0-215'
CONFIRM_MAPS = '32400-32615'
PAGES = range(900, 906)


def status(phase, **fields):
    row = dict(time=datetime.now().isoformat(timespec='seconds'), pid=os.getpid(), phase=phase, **fields)
    league.write_json(QUEUE / 'status.json', row)
    league.append_json(QUEUE / 'history.jsonl', row)
    print(league.dumps(row), flush=True)


def available_gib():
    """Use the lower of available physical memory and remaining commit."""
    fields = (ctypes.c_ulonglong * 8)()
    fields[0] = ctypes.sizeof(fields)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(fields)):
        raise OSError('GlobalMemoryStatusEx failed')
    return min(fields[2], fields[4]) / 2**30


def safe_boundary():
    if (QUEUE / 'STOP').exists():
        raise InterruptedError('Queue STOP requested')
    if shutil.disk_usage(HOME).free < 10 * 2**30:
        raise RuntimeError('Less than 10 GiB of disk space remains')


def options_complete(folder):
    # No evaluation scores, rows or game contents are inputs to this queue.
    return ((folder / 'report.json').is_file() and not (folder / 'trainer.pid').exists()
            and len(list(folder.glob('done-*.json'))) == 360
            and len(list((folder / 'games').glob('*.json.gz'))) == 1440)


def wait_for_slot(name, minimum):
    while True:
        safe_boundary()
        free = available_gib()
        if free >= minimum:
            status(name, availableGiB=round(free, 2))
            return
        status('waiting-memory', next=name, neededGiB=minimum, availableGiB=round(free, 2))
        time.sleep(30)


def batch_size(plan, workers):
    # As in preflight, cap at 10 minutes of collection or ~120k decisions.
    target = min(600 * workers / max(1e-9, plan['secondsPerGame']),
                 120000 / max(1, plan['framesPerGame']))
    return max(48, min(384, 12 * round(target / 12)))


def validate_eval(name, it, result):
    expected = 18 if name == SMOKE else 108
    if 'v1312Greedy' not in result:
        raise RuntimeError('Missing greedy comparison')
    for key, cell in result.items():
        if cell['failed'] or cell['n'] != expected or cell['paired'] != expected:
            raise RuntimeError(f'Incomplete evaluation {name} {it} {key}')
    g = result['v1312Greedy']
    if it == 0 and name in (SMOKE, MENTOR):
        if g['gains'] + g['drops'] > 3:
            raise RuntimeError('Initial mentor does not reproduce the baseline')
        if g['same'] != expected or g['taken'] < 1:
            print(f"Check initial mentor: {g['same']}/{expected} identical, follows {g['taken']}", flush=True)


def invoke(args, **kwargs):
    print(f'[{league.now()}] league {subprocess.list2cmdline(args)}', flush=True)
    return league.main(args, **kwargs)


def bundle():
    before = set(HOME.glob('feedback-*.zip'))
    invoke(['bundle', '--policies', '1'])
    target, = set(HOME.glob('feedback-*.zip')) - before
    # The ordinary bundle has the tables and policy. Include the host-only
    # schedule, its log (including noise and finds) and the previous stop.
    with zipfile.ZipFile(target, 'a', zipfile.ZIP_DEFLATED) as z:
        for file in ('started.json', 'history.jsonl', 'queue.log', 'queue.err', 'failure.txt',
                     'before-d5/queue.log', 'before-d5/queue.err', 'before-d5/failure.txt',
                     'd4-diagnosis/replayed.json',
                     'replay-pr64/replay.json', 'before-pr64-20261219-203841/queue.err',
                     'before-pr64-20261219-203841/mentor-a/eval.jsonl'):
            if (QUEUE / file).is_file():
                z.write(QUEUE / file, 'queue/' + file)
        for source in (Path(__file__), league.ROOT / 'tests/test_mistvale_rl_league_schedule.py',
                       league.EVOLUTION / 'INLET-RL-SCHEDULE.md'):
            if source.is_file():
                z.write(source, source.relative_to(league.ROOT).as_posix())
    with zipfile.ZipFile(target) as z:
        if z.testzip() is not None:
            raise RuntimeError(f'Bundle failed verification: {target}')
    print('Review bundle verified locally', flush=True)
    return target.name


def checkpoint(run, it, row, result):
    if result is not None:
        validate_eval(run.name, it, result)
    status('checkpoint', run=run.name, iteration=it, evaluated=result is not None)
    if row:
        if row['collectSeconds'] + row['fitSeconds'] > 1800:
            raise RuntimeError('Collection and fit exceeded 30 minutes')
        if it >= 5 and not row['fit']['accepted']:
            recent = [league.read_json(run / f'iter-{j:04d}' / 'stats.json') for j in range(it - 4, it + 1)]
            if all(not item['fit']['accepted'] for item in recent):
                raise RuntimeError('Five consecutive rejected updates')
    if run.name == MENTOR and it == 10:
        bundle()
    safe_boundary()
    if available_gib() < 1.5:
        raise RuntimeError('Low available memory at checkpoint')


def train(name, iterations, workers, games, extra):
    safe_boundary()
    run = HOME / name
    if run.exists():
        raise FileExistsError(f'Run {name} already exists. Review before resuming manually.')
    status('training', run=name, workers=workers, games=games, iterations=iterations)
    args = ['train', '--run', name, '--workers', str(workers), '--memory_gb', '1.5',
            '--train_maps', MAPS, '--iterations', str(iterations), '--games', str(games),
            '--eval_rivals', 'v1312', *extra]
    invoke(args, checkpoint=checkpoint)
    check_finished(run, iterations)


def check_finished(run, iterations):
    if (run / 'STOP').exists() or not (run / f'iter-{iterations:04d}' / 'stats.json').is_file():
        raise InterruptedError(f'{run.name} stopped before the next task')
    if league.read_rows(run / 'eval.jsonl')[-1]['it'] != iterations:
        raise RuntimeError(f'Missing final evaluation for {run.name}')


def validate_d_checkpoint(it):
    run = HOME / IMITATE
    stopped = league.read_json(QUEUE / 'status.json')
    history = league.read_rows(QUEUE / 'history.jsonl')
    if not 0 < it < 30 or (run / 'STOP').exists() or stopped['phase'] != 'stopped' or history[-1] != stopped:
        raise RuntimeError('Expected a stopped D queue and no run STOP')
    previous = history[-2]
    if (previous['phase'], previous.get('run'), previous.get('iteration')) != ('checkpoint', IMITATE, it):
        raise RuntimeError('Not the latest D checkpoint')
    config = league.read_json(run / 'config.json')
    if (config['train_maps'] != MAPS or config['eval_maps'] != league.EVAL_MAPS or config['eval_every'] != 10
            or config['warmup'] != 30 or config['hint'] != 1 or config['bc'] != 1 or config['mentor'] != 0):
        raise RuntimeError('Unexpected imitation configuration')
    metrics = league.read_rows(run / 'metrics.jsonl')
    if ([r.get('it') for r in metrics] != list(range(1, it + 1))
            or sorted(run.glob('iter-*/stats.json')) != [run / f'iter-{i:04d}/stats.json' for i in range(1, it + 1)]):
        raise RuntimeError('D checkpoint history incomplete or already advanced')
    folder = run / f'iter-{it:04d}'
    row = league.read_json(folder / 'stats.json')
    if row != metrics[-1] or row['played'] != len(league.read_json(folder / 'games.json')):
        raise RuntimeError('D checkpoint disagrees with saved games or metrics')
    evals = league.read_rows(run / 'eval.jsonl')
    if [e['it'] for e in evals] != list(range(0, it + 1, 10)):
        raise RuntimeError('Missing scheduled D evaluation')
    for e in evals:
        validate_eval(IMITATE, e['it'], {'v1312Greedy': e['v1312Greedy']})
    rivals = league.read_json(run / 'pool.json')
    if rivals != [str(run / f'iter-{i:04d}/policy.json') for i in range(0, it + 1, config['pool_every'])]:
        raise RuntimeError('D opponent pool does not match the checkpoint')
    weights = league.learn.unpack(league.read_json(folder / 'policy.json'))
    adam = league.learn.load_optimizer(folder / 'optimizer.npz')
    if not adam['t'] or adam['t'] != row['fit']['optimizerSteps']:
        raise RuntimeError('Adam step does not match the checkpoint')
    for key, weight in weights.items():
        for value in (weight, adam['m' + key], adam['v' + key]):
            if value.shape != weight.shape or not np.isfinite(value).all():
                raise RuntimeError(f'Invalid network or Adam state for {key}')
    return dict(iteration=it, optimizerSteps=adam['t'], games=config['games'], workers=row['workers'],
                checksums={file: hashlib.sha256((folder / file).read_bytes()).hexdigest()
                           for file in ('policy.json', 'optimizer.npz')})


def resume_d(saved):
    run = HOME / IMITATE
    wait_for_slot(IMITATE, 8)
    status('training', run=IMITATE, iterations=30, **saved)
    # train() reloads config.json, the pool and Adam. No hyperparameter overrides.
    invoke(['train', '--run', IMITATE, '--iterations', '30', '--workers', str(saved['workers'])],
           checkpoint=checkpoint)
    check_finished(run, 30)
    finish_d()


def measure_noise():
    wait_for_slot('noise', 8)
    invoke(['noise', '--workers', '4', '--maps', NOISE_MAPS, '--dice', '5', '--block', '36'])
    row = league.read_json(HOME / 'noise/noise.json')
    aa = row.get('aa', {})
    if (row['failed'] or row['games'] != 1080 or row['maps'] != 216 or row['streams'] != 5
            or aa.get('comparisons') != 30 or aa.get('seats') != 108):
        raise RuntimeError('Incomplete dice calibration')
    # Calibration is descriptive. Do not reroll or increase the sample.
    status('noise-finished', outside=aa['outside'], review=aa['outside'] > 4)


def extra_eval(name, *, confirm_sha=None):
    confirm = confirm_sha is not None
    diagnostic = name == IMITATE
    maps = CONFIRM_MAPS if confirm else league.EVAL_MAPS
    dice = 2 if confirm else 1 if diagnostic else 8
    expected = 1296 if confirm else 108 if diagnostic else 864
    policy = HOME / name / ('iter-0030' if diagnostic else 'iter-0040') / 'policy.json'
    digest = hashlib.sha256(policy.read_bytes()).hexdigest()
    if confirm and (name != MENTOR or digest != confirm_sha or (HOME / 'confirm.jsonl').exists()):
        raise RuntimeError('Confirmation requires the same unseen M40 policy')
    wait_for_slot('confirm' if confirm else 'evaluate-' + name, 8)
    log = HOME / name / 'eval-manual.jsonl'
    previous = len(league.read_rows(log))
    invoke(['eval', '--run', name, '--policy', str(policy), '--workers', '4', '--eval_rivals', 'v1312',
            '--maps', maps, '--eval_dice', str(dice), '--eval_greedy', '2' if diagnostic else '1',
            *(['--hint', '0'] if diagnostic else [])])
    result, = league.read_rows(log)[previous:]
    if (result['sha256'] != digest or result['overlap'] or result['dice'] != dice or result['maps'] != maps
            or (diagnostic and result['hint'] != 0)):
        raise RuntimeError(f'Unexpected policy or test panel for {name}')
    for key in (['v1312', 'v1312Greedy'] if diagnostic else ['v1312Greedy']):
        cell = result[key]
        if cell['failed'] or cell['paired'] != expected or cell['n'] != expected:
            raise RuntimeError(f'Incomplete final comparison for {name} {key}')
    if confirm:
        record, = league.read_rows(HOME / 'confirm.jsonl')
        if record['sha256'] != digest or record['maps'] != maps or record['dice'] != dice:
            raise RuntimeError('Missing or mismatched confirmation record')
    verdict = league.verdict(result['v1312Greedy'])
    status('evaluated', run=name, maps=maps, dice=dice, paired=expected, sha256=digest, verdict=verdict)
    return verdict, digest


def register_confirmation():
    # Only after the fixed 8-stream screen. No retry, replacement, or
    # sampling from a different bank if registration or validation fails.
    wait_for_slot('register-confirmation', 8)
    if (HOME / 'confirm.jsonl').exists() or any((league.BANK / f'page-{p}.json').exists() for p in PAGES):
        raise FileExistsError('Confirmation panel already allocated or evaluated')
    seeds, terrain = set(), set()
    # These newer DEV panels were registered after the bank's exclusion list.
    for folder in ('inlet-ladder-arena-panel', 'inlet-lance-harbor-panel', 'rl/options-panel'):
        for m in league.read_json(league.EVOLUTION / folder / 'manifest.json')['maps']:
            seeds.add(m['config']['seed'])
            terrain.add(m['terrain'])
    for page in PAGES:
        safe_boundary()
        command = [league.WORKER[0], 'scripts/mistvale-evolution-inlet-selfplay-bank.mjs', str(page)]
        print(subprocess.list2cmdline(command), flush=True)
        subprocess.run(command, cwd=league.ROOT, check=True)
        panel = league.read_json(league.BANK / f'page-{page}.json')['manifest']
        if panel['index'] != page or len(panel['maps']) != 36:
            raise RuntimeError(f'Invalid confirmation page {page}')
        for m in panel['maps']:
            if m['config']['seed'] in seeds or m['terrain'] in terrain:
                raise RuntimeError(f'Confirmation panel overlap on page {page}')
            seeds.add(m['config']['seed'])
            terrain.add(m['terrain'])
    status('registered', maps=CONFIRM_MAPS)


def execute():
    if not ARENA.is_dir() or not set(league.ranges(MAPS)) <= set(league.bank_maps()):
        raise RuntimeError('This host does not own the required panel and training maps')
    if any((HOME / n).exists() for n in (*RUNS, 'preflight', 'noise')):
        raise FileExistsError('Existing experiment. Do not overwrite or restart it.')
    status('waiting-options')
    while not options_complete(ARENA):
        safe_boundary()
        time.sleep(15)
    wait_for_slot('preflight', 8)
    if invoke(['preflight', '--workers', '4', '--memory_gb', '1.5']):
        raise RuntimeError('Preflight failed')
    report = league.read_json(HOME / 'preflight/preflight.json')
    if not report['ok'] or any(t['failed'] for t in report['speed']):
        raise RuntimeError('Incomplete preflight')
    plans = {p['arm']: p for p in report['plans']}
    measure_noise()
    mentor = ['--mentor', '0.05', '--entropy', '0.002', '--mix', 'self=0.3,past=0.2,v1312=0.5']
    wait_for_slot(SMOKE, 6.5)
    train(SMOKE, 2, 3, 24, mentor + ['--warmup', '1', '--eval_every', '1', '--eval_maps', '0-5',
                                     '--eval_greedy', '2'])
    bundle()
    wait_for_slot(MENTOR, 8)
    train(MENTOR, 40, 4, batch_size(plans['mentor'], 4),
          mentor + ['--cap', '128', '--kl_stop', '0.015', '--kl_max', '0.03',
                    '--warmup', '3', '--eval_every', '5', '--eval_greedy', '1'])
    verdict, digest = extra_eval(MENTOR)
    bundle()
    if verdict == 'above v13.12':
        register_confirmation()
        extra_eval(MENTOR, confirm_sha=digest)
        bundle()
    else:
        status('confirmation-skipped', verdict=verdict)
    wait_for_slot(IMITATE, 8)
    train(IMITATE, 30, 4, batch_size(plans['imitation'], 4),
          ['--max_frames', '120000', '--hint', '1', '--bc', '1', '--cap', '256', '--warmup', '30',
           '--mix', 'self=0.4,past=0.1,v1312=0.5', '--eval_every', '10', '--eval_greedy', '1'])
    finish_d()


def finish_d():
    extra_eval(IMITATE)
    status('packaging')
    package = bundle()
    status('completed', feedback=package)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--start', action='store_true')
    mode.add_argument('--resume-d-from', type=int, metavar='N')
    args = parser.parse_args()
    if not args.start and args.resume_d_from is None:
        print(league.dumps(league.read_json(QUEUE / 'status.json')))
        return
    if os.name != 'nt' or os.getenv('MISTVALE_LEAGUE_WORKER'):
        raise RuntimeError('Expected the Windows training host and native workers')
    QUEUE.mkdir(parents=True, exist_ok=True)
    # Keep the original launch claim. Never let a recovery replay M or confirmation.
    saved = None
    if args.resume_d_from is not None:
        safe_boundary()
        saved = validate_d_checkpoint(args.resume_d_from)
        claim = QUEUE / f'resume-d-{args.resume_d_from:04d}.json'
    else:
        claim = QUEUE / 'started.json'
    with claim.open('x', encoding='utf8') as fp:
        details = saved or dict(maps=MAPS, noise=NOISE_MAPS, mentorDice=8, confirm=CONFIRM_MAPS, confirmDice=2)
        fp.write(league.dumps(dict(pid=os.getpid(), time=datetime.now().isoformat(), **details)))
    try:
        if saved:
            resume_d(saved)
        else:
            execute()
    except Exception as exc:
        (QUEUE / 'failure.txt').write_text(traceback.format_exc(), encoding='utf8')
        status('stopped', reason=str(exc))
        if (HOME / 'preflight').exists():
            bundle()
        raise


if __name__ == '__main__':
    main()
