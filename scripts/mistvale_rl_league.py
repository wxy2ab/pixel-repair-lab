"""League trainer for the recurrent Mistvale policy.

  python scripts/mistvale_rl_league.py preflight
  python scripts/mistvale_rl_league.py train --run NAME [options]
  python scripts/mistvale_rl_league.py eval --run NAME [--policy FILE]
  python scripts/mistvale_rl_league.py report --run NAME
  python scripts/mistvale_rl_league.py bundle

Many Node workers play complete games in parallel. One NumPy learner updates
the policy from all of them. Each batch mixes self-play, games against earlier
checkpoints and games against v13.12. Progress is measured on SEARCH maps that
no training game uses. See training/mistvale/evolution/INLET-RL-LEAGUE.md.

--hint 1 asks v13.12 for its own command at every learner decision. The
command is always on the slate and becomes the target of the imitation loss
(--bc). --mentor SHARE also lets the prior follow that command except for the
given share, so the run starts from the play of v13.12. Such a run also learns
how much weight that command gets in each position (the head T of the network).
"""
import argparse
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import platform
import queue
import shutil
import subprocess
import sys
import threading
import time
import zipfile

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mistvale_rl_league_learn as learn

ROOT = Path(__file__).resolve().parents[1]
EVOLUTION = ROOT / 'training' / 'mistvale' / 'evolution'
HOME = EVOLUTION / 'rl-league'
BANK = EVOLUTION / 'inlet-selfplay-bank'
ARCHIVE = EVOLUTION / 'rl' / '698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc'
WORKER = [os.environ.get('MISTVALE_NODE', 'node'), '--import', './scripts/mistvale-evolution-input-cache.mjs',
          'scripts/mistvale-rl-league-worker.mjs']
EVAL_MAPS = '0-35'      # held out: no training game uses these SEARCH maps
PROBE_MAPS = '84-89'    # the probes of the earlier experiments, also never trained on
TYPES = ('self', 'past', 'v1312', 'teacher')
SKIPPED = 'Not started: the batch was full'

# Every option can be given on the first run. On a resume, an option that is
# given replaces the stored value and the change is written to the log.
CONFIG = dict(
    seed=20261219, prior='tempo', cap=128, hidden=128, action=64, init='',
    games=192, mix='self=0.4,past=0.2,v1312=0.4', warm_mix='', salt=1, follow='auto', hint=0, mentor=0.,
    train_maps='', eval_maps=EVAL_MAPS, eval_every=5, eval_seed=7340033, eval_rivals='v1312,initial',
    eval_greedy=0, warmup=3, bc=0., bc_decay=0, bc_floor=0., teacher_value=0,
    lam=.9, clip=.2, entropy=.01, vf=.5, epochs=3, steps=16, batch=64, lr=3e-4, max_norm=.65,
    kl_stop=.03, kl_max=.06, memory_gb=4., max_frames=200000, pool_every=5, pool_size=24, keep_rollouts=0)
FIXED = ('seed', 'hidden', 'action', 'init')


def now():
    return datetime.now().strftime('%H:%M:%S')


def memory_gb():
    """Installed memory in GB, or None where it cannot be read."""
    try:
        if os.name == 'nt':
            import ctypes
            class Status(ctypes.Structure):
                _fields_ = [('length', ctypes.c_ulong), ('load', ctypes.c_ulong)] + \
                           [(name, ctypes.c_ulonglong) for name in
                            ('total', 'free', 'pageTotal', 'pageFree', 'virtualTotal', 'virtualFree', 'extended')]
            status = Status()
            status.length = ctypes.sizeof(Status)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status))
            return status.total / 2 ** 30
        return os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_PHYS_PAGES') / 2 ** 30
    except (AttributeError, OSError, ValueError):
        return None


def plain(x):
    if isinstance(x, np.integer):
        return int(x)
    if isinstance(x, np.floating):
        return float(x)
    if isinstance(x, np.ndarray):
        return x.tolist()
    if isinstance(x, Path):
        return str(x)
    raise TypeError(type(x))


def dumps(data):
    def clean(x):
        # A statistic that is not finite is stored as null.
        if isinstance(x, dict):
            return {str(k): clean(v) for k, v in x.items()}
        if isinstance(x, (list, tuple)):
            return [clean(v) for v in x]
        if isinstance(x, (float, np.floating)):
            return float(x) if np.isfinite(x) else None
        return x
    return json.dumps(clean(data), default=plain, allow_nan=False, separators=(',', ':'))


def write_json(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + f'.{os.getpid()}.tmp')
    tmp.write_text(dumps(data) + '\n', encoding='utf8')
    learn.swap(tmp, path)


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf8'))


def append_json(path, row):
    with open(path, 'a', encoding='utf8') as file:
        file.write(dumps(row) + '\n')


def read_rows(path):
    path = Path(path)
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding='utf8').splitlines() if line.strip()]


def ranges(text):
    """'36-83,90-215' -> sorted list of map numbers."""
    out = set()
    for part in filter(None, (p.strip() for p in str(text).split(','))):
        low, _, high = part.partition('-')
        out.update(range(int(low), int(high or low) + 1))
    return sorted(out)


def bank_maps():
    pages = sorted(int(p.stem.split('-')[1]) for p in BANK.glob('page-*.json'))
    return [j for page in pages for j in range(page * 36, page * 36 + 36)]


def parse_mix(text):
    mix = {}
    for part in filter(None, (p.strip() for p in text.split(','))):
        name, _, share = part.partition('=')
        if name not in TYPES:
            raise ValueError(f'Unknown game type {name}')
        mix[name] = float(share)
    if not mix or min(mix.values()) < 0 or sum(mix.values()) <= 0:
        raise ValueError('Invalid mix')
    return mix


def apportion(mix, games):
    """Largest-remainder split of a whole number of games."""
    total = sum(mix.values())
    exact = {k: games * v / total for k, v in mix.items()}
    counts = {k: int(x) for k, x in exact.items()}
    for k in sorted(exact, key=lambda k: counts[k] - exact[k])[:games - sum(counts.values())]:
        counts[k] += 1
    return counts


class Node:
    """One persistent game worker. A reader thread makes every reply subject to a timeout."""

    def __init__(self, index, logs, command):
        self.index, self.logs, self.command = index, Path(logs), command
        self.proc = None
        self.start()

    def start(self):
        self.logs.mkdir(parents=True, exist_ok=True)
        self.log = open(self.logs / f'worker-{self.index}.log', 'ab')
        self.proc = subprocess.Popen(self.command, cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=self.log, text=True, encoding='utf-8')
        self.lines = queue.Queue()
        threading.Thread(target=self._pump, args=(self.proc, self.lines), daemon=True).start()
        self.info = self._receive(600)
        if not self.info.get('ready'):
            raise RuntimeError(f'Worker {self.index} did not start: {self.info}')

    @staticmethod
    def _pump(proc, lines):
        try:
            for line in proc.stdout:
                lines.put(line)
        except (OSError, ValueError):
            pass  # the pipe was closed while the worker was being stopped
        lines.put(None)

    def _receive(self, timeout):
        while True:
            try:
                line = self.lines.get(timeout=timeout)
            except queue.Empty:
                raise TimeoutError(f'Worker {self.index} gave no reply in {timeout} s') from None
            if line is None:
                raise RuntimeError(f'Worker {self.index} exited with code {self.proc.poll()}, see {self.log.name}')
            try:
                reply = json.loads(line)
            except ValueError:
                reply = None
            if isinstance(reply, dict):
                return reply
            # Anything else on stdout is not a reply. It is kept with the worker's messages.
            self.log.write(line.encode('utf8', 'replace'))

    def call(self, request, timeout):
        self.proc.stdin.write(json.dumps(request) + '\n')
        self.proc.stdin.flush()
        while True:
            reply = self._receive(timeout)
            if reply.get('id') == request['id']:
                return reply

    def kill(self):
        if self.proc and self.proc.poll() is None:
            self.proc.kill()
        if self.proc:
            self.proc.wait()
            for pipe in (self.proc.stdin, self.proc.stdout):
                try:
                    pipe.close()
                except (OSError, ValueError):
                    pass
        self.log.close()

    def restart(self):
        self.kill()
        self.start()

    def release(self):
        """Ask the worker to leave. It exits after the game it is playing."""
        if self.proc and self.proc.poll() is None:
            try:
                self.proc.stdin.write('{"op":"close"}\n')
                self.proc.stdin.flush()
                # Release the Windows readline pipe before waiting for Node.
                self.proc.stdin.close()
            except (OSError, ValueError):
                pass

    def close(self, wait=20.):
        self.release()
        if self.proc and self.proc.poll() is None:
            try:
                self.proc.wait(timeout=wait)
            except subprocess.TimeoutExpired:
                pass
        self.kill()


class Pool:
    def __init__(self, count, logs, timeout=900, command=None, recycle_mb=3000):
        command = command or json.loads(os.environ.get('MISTVALE_LEAGUE_WORKER', 'null')) or WORKER
        self.timeout, self.nodes, errors, self.closed = timeout, [None] * count, [], False
        self.recycle_mb = recycle_mb  # a worker that reports more memory than this is replaced after its game
        def boot(i):
            try:
                self.nodes[i] = Node(i, logs, command)
            except Exception as error:
                errors.append(error)
        threads = [threading.Thread(target=boot, args=(i,), daemon=True) for i in range(count)]
        try:
            self._wait(threads)
        except BaseException:
            self.close()
            raise
        if errors:
            self.close()
            raise errors[0]
        self.info = self.nodes[0].info

    @staticmethod
    def _wait(threads):
        for t in threads:
            t.start()
        for t in threads:
            while t.is_alive():
                t.join(.5)  # a wait with a limit lets Ctrl+C through on Windows

    def run(self, tasks, label='', enough=None, order=None):
        """Play the tasks. Returns one (stats, error) pair per task, in the order of the tasks.

        Games start in `order`, a list of task indexes, by default as listed. `enough` is called with the
        statistics of each finished game. Once it returns True no further game starts: the games under way
        are finished, and every task that never started has the error SKIPPED.
        """
        todo = queue.Queue()
        for i in (range(len(tasks)) if order is None else order):
            todo.put((int(i), tasks[int(i)]))
        results = [None] * len(tasks)
        lock, state = threading.Lock(), dict(done=0, shown=time.time(), start=time.time(), full=False)
        def work(node):
            while not self.closed and not state['full']:
                try:
                    i, task = todo.get_nowait()
                except queue.Empty:
                    return
                alive = True
                try:
                    reply = node.call({**task['request'], 'id': i}, self.timeout)
                    result = (reply['stats'], None) if reply.get('ok') else (None, reply.get('error', 'unknown'))
                    renew = bool(reply.get('ok')) and reply['stats'].get('rss', 0) > self.recycle_mb
                except Exception as error:
                    result = (None, f'{type(error).__name__}: {error}')
                    if self.closed:
                        return  # the pool is being stopped: no new worker, no further game
                    renew = True
                if renew:
                    try:
                        node.restart()
                    except Exception as failure:
                        print(f'[{now()}] worker {node.index} could not restart: {failure}', flush=True)
                        alive = False
                with lock:
                    results[i] = result
                    state['done'] += 1
                    if enough and result[0] is not None and not state['full'] and enough(result[0]):
                        state['full'] = True
                    if time.time() - state['shown'] > 60:
                        state['shown'] = time.time()
                        print(f"[{now()}]   {label} {state['done']}/{len(tasks)} games, "
                              f"{time.time() - state['start']:.0f} s", flush=True)
                if not alive:
                    return
        self._wait([threading.Thread(target=work, args=(n,), daemon=True) for n in self.nodes])
        left = (None, SKIPPED if state['full'] else 'No worker was left to play this game')
        return [r or left for r in results]

    def close(self, grace=20.):
        """Stop every worker. All of them are asked first, then they share one grace period."""
        self.closed = True
        nodes = [n for n in self.nodes if n]
        for node in nodes:
            node.release()
        deadline = time.time() + grace
        for node in nodes:
            node.close(max(0., deadline - time.time()))


def play_request(j, seed, seats, learner, cap, prior, salt=0, frozen=None, teach=False, record=False, out=None,
                 greedy=False, hint=False, mentor=0.):
    return dict(op='play', j=int(j), seed=int(seed), salt=int(salt), cap=int(cap), prior=prior, seats=seats,
                learner=str(learner) if learner else None, frozen=str(frozen) if frozen else None,
                teach=bool(teach), record=bool(record), greedy=bool(greedy), hint=bool(hint), mentor=float(mentor),
                out=str(out) if out else None)


def bc_weight(cfg, it):
    if cfg['bc'] <= 0:
        return 0.
    if not cfg['bc_decay']:
        return cfg['bc']
    return max(cfg['bc_floor'], cfg['bc'] * (1 - (it - 1) / cfg['bc_decay']))


def schedule(cfg, it, maps, learner, rivals, out, teach):
    """The games of one iteration. The same seed and iteration give the same list."""
    rng = np.random.default_rng([cfg['seed'], it])
    deck = [int(j) for j in rng.permutation(maps)]
    tasks = []
    warm = it <= cfg['warmup'] and cfg['warm_mix']
    for kind, count in apportion(parse_mix(cfg['warm_mix'] if warm else cfg['mix']), cfg['games']).items():
        if kind == 'teacher' and not teach:
            continue  # nothing would be recorded
        for _ in range(count):
            j = deck[len(tasks) % len(deck)]
            players = 2 + j % 3
            seed = int(rng.integers(1, 2 ** 31 - 1))
            salt = int(rng.integers(1, 2 ** 32)) if cfg['salt'] else 0
            frozen = None
            if kind == 'self':
                seats = ['learner'] * players
            elif kind == 'teacher':
                seats = ['v1312'] * players
            else:
                other = 'v1312' if kind == 'v1312' else 'frozen'
                mine = 1 if kind == 'v1312' else int(rng.integers(1, players))
                seats = [other] * players
                for k in rng.permutation(players)[:mine]:
                    seats[int(k)] = 'learner'
                if kind == 'past':
                    frozen = rivals[int(rng.integers(len(rivals)))]
            follow = teach and 'v1312' in seats
            tasks.append(dict(type=kind, request=play_request(
                j, seed, seats, learner, cfg['cap'], cfg['prior'], salt, frozen, follow, True,
                Path(out) / f'{len(tasks):05d}.mvlg', hint=bool(cfg['hint']), mentor=cfg['mentor'])))
    return tasks


def merge(counts):
    """Sum dictionaries of counts."""
    out = {}
    for item in counts:
        for key, n in item.items():
            out[key] = out.get(key, 0) + n
    return dict(sorted(out.items()))


def rollup(rows):
    """Outcome statistics of finished games, per game type."""
    out = {}
    for kind in sorted({t['type'] for t, _ in rows}):
        games = [s for t, s in rows if t['type'] == kind]
        item = dict(n=len(games), timeouts=sum(s['reason'] == 'timeout' for s in games),
                    draws=sum(s['reason'] == 'draw' for s in games),
                    rounds=float(np.mean([s['rounds'] for s in games])),
                    seconds=float(np.mean([s['ms'] for s in games])) / 1000,
                    frames=sum(s['frames']['policy'] for s in games),
                    teacherFrames=sum(s['frames']['teacher'] for s in games),
                    forced=sum(s['forced'] for s in games), rssMb=max(s.get('rss', 0) for s in games))
        seats = wins = 0
        par, by = 0., {}
        for s in games:
            for k, role in enumerate(s['seats']):
                if role != 'learner':
                    continue
                seats += 1
                wins += s['winner'] == k
                par += 1 / s['players']
                cell = by.setdefault(str(s['players']), [0, 0])
                cell[0] += s['winner'] == k
                cell[1] += 1
        # `par` is the number of wins expected if every seat were equally strong.
        item.update(learnerSeats=seats, learnerWins=wins, par=par, byPlayers=by)
        taught = {k: sum(s['taught'][k] for s in games) for k in ('commands', 'covered', 'natural', 'agree', 'nll')}
        frames = item['teacherFrames']
        if taught['commands']:
            item['taught'] = dict(commands=taught['commands'], covered=taught['covered'] / taught['commands'],
                                  natural=taught['natural'] / max(1, frames), agree=taught['agree'] / max(1, frames),
                                  nll=taught['nll'] / max(1, frames),
                                  missed=merge(s['taught'].get('missed', {}) for s in games))
        asked = sum(s['hints']['asked'] for s in games)
        if asked:
            # covered: the command of v13.12 could be offered. foreign: it came from outside the learner's menu.
            # natural: it was already on the sampled slate. taken: the learner chose it.
            shown = max(1, sum(s['hints']['covered'] for s in games))
            item['hints'] = dict(asked=asked, covered=shown / asked,
                                 foreign=sum(s['hints'].get('foreign', 0) for s in games) / asked,
                                 natural=sum(s['hints']['natural'] for s in games) / shown,
                                 taken=sum(s['hints']['taken'] for s in games) / shown,
                                 plans=sum(s['hints']['plans'] for s in games) / asked,
                                 outside=merge(s['hints'].get('outside', {}) for s in games),
                                 missed=merge(s['hints'].get('missed', {}) for s in games))
        decisions = sum(s['frames']['policy'] for s in games)
        if decisions:
            kinds = {}
            for s in games:
                for k, n in s['kinds'].items():
                    kinds[k] = kinds.get(k, 0) + n
            item.update(menu=sum(s['menus']['sum'] for s in games) / decisions,
                        menuMax=max(s['menus']['max'] for s in games),
                        slate=sum(s['menus']['slate'] for s in games) / decisions,
                        kinds={k: n / decisions for k, n in sorted(kinds.items())})
        item['time'] = {k: sum(s['time'][k] for s in games) / 1000 for k in games[0]['time']}
        out[kind] = item
    return out


def control(pool, cfg, run, maps):
    """v13.12 on every seat. Cached: with no salt this game does not depend on the policy."""
    path = Path(run) / 'eval-control.json'
    cache = read_json(path) if path.exists() else {}
    key = lambda j: f"{j}/{cfg['eval_seed']}"
    missing = [j for j in maps if key(j) not in cache]
    if missing:
        tasks = [dict(request=play_request(j, cfg['eval_seed'] + j, ['v1312'] * (2 + j % 3), None,
                                           cfg['cap'], cfg['prior'])) for j in missing]
        for j, (stats, error) in zip(missing, pool.run(tasks, 'control')):
            if stats:
                cache[key(j)] = dict(winner=stats['winner'], reason=stats['reason'], rounds=stats['rounds'],
                                     hash=stats['hash'])
            else:
                print(f'[{now()}] control game {j} failed: {error}', flush=True)
        write_json(path, cache)
    return {j: cache[key(j)] for j in maps if key(j) in cache}


def evaluate(pool, cfg, run, policy, initial, maps=None, rivals=None):
    """One learner seat against the same rival on every other seat, for each seat of each map.

    The learner is given what it has in training: with hint or mentor the command of v13.12 is on its slate.
    eval_greedy 0 samples the learner's commands as in training, 1 takes its most likely command, 2 does both.
    A result is stored under the rival's name, with `Greedy` appended for the second kind.
    """
    maps = maps if maps is not None else ranges(cfg['eval_maps'])
    rivals = rivals or [r for r in cfg['eval_rivals'].split(',') if r]
    modes = {0: (False,), 1: (True,), 2: (False, True)}[cfg['eval_greedy']]
    base = control(pool, cfg, run, maps) if 'v1312' in rivals else {}
    tasks = []
    for greedy in modes:
        for rival in rivals:
            if rival not in ('v1312', 'initial'):
                raise ValueError(f'Unknown rival {rival}')
            for j in maps:
                players = 2 + j % 3
                for k in range(players):
                    seats = ['v1312' if rival == 'v1312' else 'frozen'] * players
                    seats[k] = 'learner'
                    tasks.append(dict(rival=rival, greedy=greedy, j=j, k=k, players=players, request=play_request(
                        j, cfg['eval_seed'] + j, seats, policy, cfg['cap'], cfg['prior'],
                        frozen=initial if rival == 'initial' else None, greedy=greedy, hint=bool(cfg['hint']),
                        mentor=cfg['mentor'])))
    results = pool.run(tasks, 'eval')
    out = {}
    for greedy in modes:
        for rival in rivals:
            rows = [(t, s, e) for t, (s, e) in zip(tasks, results) if (t['rival'], t['greedy']) == (rival, greedy)]
            done = [(t, s) for t, s, _ in rows if s]
            cell = lambda games: dict(
                n=len(games), wins=sum(s['winner'] == t['k'] for t, s in games),
                rate=sum(s['winner'] == t['k'] for t, s in games) / max(1, len(games)),
                ci=learn.wilson(sum(s['winner'] == t['k'] for t, s in games), len(games)))
            item = cell(done)
            item.update(failed=len(rows) - len(done), timeouts=sum(s['reason'] == 'timeout' for _, s in done),
                        forced=sum(s['forced'] for _, s in done),
                        rounds=float(np.mean([s['rounds'] for _, s in done])) if done else None, greedy=greedy,
                        byPlayers={str(p): cell([(t, s) for t, s in done if t['players'] == p]) for p in (2, 3, 4)})
            if rival == 'v1312':
                # The same seat, map and dice with v13.12 in the learner's place.
                paired = [(base[t['j']]['winner'] == t['k'], s['winner'] == t['k']) for t, s in done if t['j'] in base]
                item.update(base=sum(b for b, _ in paired), gains=sum(a and not b for b, a in paired),
                            drops=sum(b and not a for b, a in paired), paired=len(paired),
                            same=sum(s['hash'] == base[t['j']]['hash'] for t, s in done if t['j'] in base))
            asked = sum(s['hints']['covered'] for _, s in done)
            if asked:
                item['taken'] = sum(s['hints']['taken'] for _, s in done) / asked
            # One row per seat-game: map, seat, won, v13.12 won in that seat, rounds, how the game ended.
            item['detail'] = [[t['j'], t['k'], int(s['winner'] == t['k']),
                               int(base[t['j']]['winner'] == t['k']) if t['j'] in base else None,
                               s['rounds'], s['reason']] for t, s in done]
            errors = [e for _, s, e in rows if not s]
            if errors:
                item['error'] = errors[0][:2000]
            out[rival + ('Greedy' if greedy else '')] = item
    return out


def describe_eval(result):
    parts = []
    for rival, r in result.items():
        by = ' '.join(f"{p}p {c['wins']}/{c['n']}" for p, c in r['byPlayers'].items())
        extra = f" base {r['base']} +{r['gains']} -{r['drops']}" if 'base' in r else ''
        extra += f" follows {r['taken']:.3f}" if 'taken' in r else ''
        parts.append(f"vs {rival}: {r['wins']}/{r['n']} = {r['rate']:.3f} "
                     f"[{r['ci'][0]:.3f}, {r['ci'][1]:.3f}] ({by}){extra}")
    return '; '.join(parts)


def settle(run, args, save=True):
    """Stored configuration, overridden by the options given on this command line."""
    path = Path(run) / 'config.json'
    saved = read_json(path) if path.exists() else None
    cfg = {**CONFIG, **(saved or {})}
    given = {k: v for k, v in vars(args).items() if k in CONFIG and v is not None}
    changed = {k: v for k, v in given.items() if cfg[k] != v}
    if saved and any(k in FIXED for k in changed):
        raise ValueError(f'Cannot change {sorted(set(changed) & set(FIXED))} of an existing run')
    cfg.update(changed)
    parse_mix(cfg['mix'])
    if cfg['warm_mix']:
        parse_mix(cfg['warm_mix'])
    if cfg['prior'] not in ('tempo', 'muster', 'none') or cfg['follow'] not in ('auto', 'always', 'never'):
        raise ValueError('Invalid prior or follow option')
    if not 16 <= cfg['cap'] <= 1024 or cfg['games'] < 1 or cfg['pool_size'] < 2:
        raise ValueError('Expected 16 <= cap <= 1024, games >= 1 and pool_size >= 2')
    if not 0 <= cfg['mentor'] < 1 or not 0 < cfg['lam'] <= 1 or cfg['eval_greedy'] not in (0, 1, 2):
        raise ValueError('Expected 0 <= mentor < 1, 0 < lam <= 1 and eval_greedy 0, 1 or 2')
    if cfg['max_frames'] < 0 or cfg['memory_gb'] <= 0:
        raise ValueError('Expected max_frames >= 0 and memory_gb > 0')
    if save or not saved:
        write_json(path, cfg)
    return cfg, (changed if saved else {})


def train_maps(cfg):
    if cfg['train_maps']:
        maps = ranges(cfg['train_maps'])
    else:
        maps = bank_maps()
        if not maps:
            raise ValueError(f'No SEARCH maps in {BANK}. Restore the handoff archive or pass --train_maps.')
    held = set(ranges(cfg['eval_maps'])) | set(ranges(PROBE_MAPS))
    maps = [j for j in maps if j not in held]
    if not maps:
        raise ValueError('No training maps are left after removing the held-out ones')
    return maps


def first_policy(cfg, run, info):
    """iter-0000/policy.json: the given file, the archived initial network or fresh draws."""
    path = Path(run) / 'iter-0000' / 'policy.json'
    if path.exists():
        return path, 'existing'
    shape = dict(s=info['S'], a=info['A'], hidden=cfg['hidden'], action=cfg['action'])
    def store(model):
        if cfg['mentor'] > 0:
            # With a mentor the network also learns the weight of the adviser's command. It starts at zero.
            model['weights'].setdefault('T', [0.] * (cfg['hidden'] + 1))
        write_json(path, model)
    archived = ARCHIVE / 'initial.json'
    source = Path(cfg['init']) if cfg['init'] else archived if archived.exists() else None
    if source:
        model = read_json(source)
        if cfg['init'] or all(model.get(k) == v for k, v in shape.items()):
            if any(model.get(k) != v for k, v in shape.items()):
                raise ValueError(f'{source} does not have the shape {shape}')
            store(model)
            return path, str(source)
    store(learn.export(learn.init(1618, **shape)))
    return path, 'init(1618)'


def train(args):
    run = HOME / args.run
    run.mkdir(parents=True, exist_ok=True)
    cfg, changed = settle(run, args)
    def log(text):
        line = f'[{now()}] {text}'
        print(line, flush=True)
        with open(run / 'train.log', 'a', encoding='utf8') as file:
            file.write(line + '\n')
    workers = args.workers or max(1, min(16, (os.cpu_count() or 2) - 1))
    maps, held = train_maps(cfg), ranges(cfg['eval_maps'])
    log(f'run {run}')
    log(f'{len(maps)} training maps, {len(held)} held-out maps, {workers} workers, config {json.dumps(cfg)}')
    if changed:
        log(f'changed options: {json.dumps(changed)}')
        append_json(run / 'metrics.jsonl', dict(event='config', time=datetime.now().isoformat(), changed=changed))
    pool = Pool(workers, run / 'logs', args.game_timeout)
    try:
        initial, source = first_policy(cfg, run, pool.info)
        done = sorted(int(p.parent.name[5:]) for p in run.glob('iter-*/stats.json'))
        last = done[-1] if done else 0
        current = run / f'iter-{last:04d}' / 'policy.json'
        weights = learn.unpack(read_json(current))
        opt = learn.load_optimizer(current.with_name('optimizer.npz')) if last else {}
        rivals = [Path(p) for p in read_json(run / 'pool.json')] if (run / 'pool.json').exists() else [initial]
        log(f'initial network from {source}, resuming after iteration {last}' if last else
            f'initial network from {source}')
        if not last and cfg['eval_every'] and not read_rows(run / 'eval.jsonl'):
            result = evaluate(pool, cfg, run, initial, initial)
            append_json(run / 'eval.jsonl', dict(it=0, time=datetime.now().isoformat(), **result))
            log(f'eval 0: {describe_eval(result)}')
        for it in range(last + 1, args.iterations + 1):
            if (run / 'STOP').exists():
                log('STOP file found')
                break
            bc = bc_weight(cfg, it)
            warm = it <= cfg['warmup']
            # With hints the learner's own positions carry the command of v13.12. Following is then optional.
            teach = cfg['follow'] == 'always' or (cfg['follow'] == 'auto' and bc > 0 and
                                                  not cfg['hint'] and not cfg['mentor'])
            folder = run / 'rollouts' / f'iter-{it:04d}'
            if folder.exists():
                shutil.rmtree(folder, ignore_errors=True)
            tasks = schedule(cfg, it, maps, current, rivals, folder, teach)
            # Games grow longer as play improves. Once the finished games hold the frame budget, no further
            # game starts. Games start in a random order, so no kind of game is preferred, and a game that
            # has started always counts, whatever its length.
            count = dict(frames=0)
            def enough(stats):
                count['frames'] += stats['frames']['policy'] + stats['frames']['teacher']
                return bool(cfg['max_frames']) and count['frames'] >= cfg['max_frames']
            order = np.random.default_rng([cfg['seed'], it, 3]).permutation(len(tasks))
            started = time.time()
            results = pool.run(tasks, f'iter {it}', enough, order)
            collect = time.time() - started
            begun = [(t, s, e) for t, (s, e) in zip(tasks, results) if e != SKIPPED]
            rows = [(t, s) for t, s, _ in begun if s]
            errors = [e for _, _, e in begun if e]
            if errors:
                log(f'{len(errors)} of {len(begun)} games failed. First error: {errors[0][:1500]}')
                append_json(run / 'errors.jsonl', dict(it=it, errors=errors[:5], count=len(errors)))
            if len(errors) > .2 * len(begun):
                raise RuntimeError('More than 20% of the games failed. See errors.jsonl and logs/.')
            if len(begun) < len(tasks):
                log(f"  the budget of {cfg['max_frames']} frames was reached after {len(begun)} of "
                    f'{len(tasks)} games, the others were not played')
            paths = [Path(t['request']['out']) for t, s in rows if s['bytes']]
            games = rollup(rows)
            started = time.time()
            report = learn.fit(weights, opt, paths, dict(
                lam=cfg['lam'], clip=cfg['clip'], entropy=cfg['entropy'], vf=cfg['vf'], bc=bc,
                teacher_value=bool(cfg['teacher_value']), policy=not warm, trust=not (warm and bc > 0),
                epochs=cfg['epochs'], steps=cfg['steps'], batch=cfg['batch'], lr=cfg['lr'],
                max_norm=cfg['max_norm'], kl_stop=cfg['kl_stop'], kl_max=cfg['kl_max'],
                memory=cfg['memory_gb'] * 1e9, threads=min(8, workers)),
                np.random.default_rng([cfg['seed'], it, 1]), log)
            fit_seconds = time.time() - started
            folder_out = run / f'iter-{it:04d}'
            write_json(folder_out / 'policy.json', learn.export(weights))
            learn.save_optimizer(folder_out / 'optimizer.npz', opt)
            write_json(folder_out / 'games.json', [dict(type=t['type'], **s) for t, s in rows])
            row = dict(it=it, time=datetime.now().isoformat(), collectSeconds=collect, fitSeconds=fit_seconds,
                       planned=len(tasks), played=len(rows), failed=len(errors), bc=bc, warm=warm, workers=workers,
                       megabytes=sum(s['bytes'] for _, s in rows) / 1e6, games=games, fit=report)
            # stats.json is written last and marks the iteration as complete.
            write_json(folder_out / 'stats.json', row)
            append_json(run / 'metrics.jsonl', row)
            previous, current = current, folder_out / 'policy.json'
            if last and previous.with_name('optimizer.npz').exists():
                previous.with_name('optimizer.npz').unlink()
            last = it
            if cfg['pool_every'] and it % cfg['pool_every'] == 0:
                rivals.append(current)
                if len(rivals) > cfg['pool_size']:
                    del rivals[1 + int(np.random.default_rng([cfg['seed'], it, 2]).integers(len(rivals) - 2))]
            write_json(run / 'pool.json', rivals)
            # A folder that a scanner still holds is removed after a later iteration.
            for old in sorted((run / 'rollouts').glob('iter-*'))[:-cfg['keep_rollouts'] or None]:
                shutil.rmtree(old, ignore_errors=True)
            log(describe_iteration(row))
            if cfg['eval_every'] and (it % cfg['eval_every'] == 0 or it == args.iterations):
                started = time.time()
                result = evaluate(pool, cfg, run, current, initial)
                append_json(run / 'eval.jsonl', dict(it=it, time=datetime.now().isoformat(),
                                                    seconds=time.time() - started, **result))
                log(f'eval {it}: {describe_eval(result)}')
        log('finished')
    finally:
        pool.close()


def describe_iteration(row):
    fit, parts = row['fit'], []
    for kind, g in row['games'].items():
        text = f"{kind} {g['n']}"
        if g['learnerSeats'] and kind != 'self':
            text += f" win {g['learnerWins']}/{g['learnerSeats']} (par {g['par']:.1f})"
        if g['timeouts']:
            text += f" timeout {g['timeouts']}"
        parts.append(text)
    last = fit['history'][-1] if fit['history'] else {}
    number = lambda x, digits=3: 'n/a' if x is None else f'{x:.{digits}f}'
    return (f"iter {row['it']}: {' | '.join(parts)} | frames {fit['learnerFrames']}+{fit['teacherFrames']} "
            f"| explained {number(fit.get('explained'))} entropy {number(fit['before']['entropy'])} "
            f"kl {number(fit['after']['kl'], 4)} clip {number(last.get('clipFraction'))} "
            f"nll {number(fit['after']['nll'])} agree {number(fit['after']['agree'])} "
            f"follows {number(fit.get('followed'))} | accepted {fit['accepted']} signal {fit['policySignal']} "
            f"| collect {row['collectSeconds']:.0f} s fit {row['fitSeconds']:.0f} s")


def evaluate_command(args):
    run = HOME / args.run
    run.mkdir(parents=True, exist_ok=True)
    # Options given here apply to this evaluation only. A stored run keeps its configuration.
    cfg, _ = settle(run, args, save=False)
    pool = Pool(args.workers or max(1, min(16, (os.cpu_count() or 2) - 1)), run / 'logs', args.game_timeout)
    try:
        initial, _ = first_policy(cfg, run, pool.info)
        policy = Path(args.policy) if args.policy else \
            max(run.glob('iter-*/stats.json'), default=initial).parent / 'policy.json'
        maps = ranges(args.maps) if args.maps else None
        result = evaluate(pool, cfg, run, policy, initial, maps, args.rivals.split(',') if args.rivals else None)
        row = dict(policy=str(policy), time=datetime.now().isoformat(), cap=cfg['cap'], prior=cfg['prior'],
                   hint=cfg['hint'], mentor=cfg['mentor'], maps=args.maps or cfg['eval_maps'], **result)
        append_json(run / 'eval-manual.jsonl', row)
        print(describe_eval(result))
        print(json.dumps(row, default=plain))
    finally:
        pool.close()


def preflight(args):
    """Check the installation against archived games, then measure speed and menu coverage."""
    out = HOME / 'preflight'
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True, exist_ok=True)
    started = time.time()
    pool = Pool(args.workers or max(1, min(4, (os.cpu_count() or 2) - 1)), out / 'logs', args.game_timeout)
    report = dict(time=datetime.now().isoformat(), python=sys.version.split()[0], numpy=np.__version__,
                  platform=platform.platform(), cpus=os.cpu_count(), memoryGb=memory_gb(),
                  node=pool.info.get('node'),
                  S=pool.info['S'], A=pool.info['A'], workers=len(pool.nodes),
                  startupSeconds=time.time() - started, checks=[], speed=[], plans=[])
    try:
        cfg = dict(CONFIG)
        initial, source = first_policy(cfg, out, pool.info)
        report['initial'] = source
        one = lambda **request: pool.run([dict(request=play_request(**request))])[0]
        def check(name, ok, **more):
            report['checks'].append(dict(name=name, ok=bool(ok), **more))
            print(f"[{now()}] {'ok  ' if ok else 'FAIL'} {name} {json.dumps(more, default=plain)}", flush=True)
        maps = ranges(args.maps)
        # With K = 0 the network has no opinion and only the prior decides.
        blank = learn.unpack(read_json(initial))
        blank['K'][:] = 0
        write_json(out / 'blank.json', learn.export(blank))
        # 1. Archived games must replay command for command.
        old = ARCHIVE / 'tempo-ppo-a9955d3b32140432219d' / '35'
        reference, model = old / 'vs-v1312' / 'v1312' / '84', old / 'trial-0' / 'policy.json'
        if (reference / 'control.json').exists() and (reference / 'seat-0.json').exists() and model.exists():
            v1312, mine = read_json(reference / 'control.json'), read_json(reference / 'seat-0.json')
            def replay(name, item, **request):
                stats, error = one(j=84, seed=mine['meta']['seed'], cap=48, prior='tempo', **request)
                check(name, stats and stats['hash'] == item['data']['hash'], expected=item['data']['hash'],
                      actual=stats and stats['hash'], taught=stats and stats['taught'],
                      hints=stats and stats['hints'], error=error)
            replay('archive replay control', v1312, seats=['v1312', 'v1312'], learner=None)
            replay('archive replay seat-0', mine, seats=['learner', 'v1312'], learner=model)
            replay('following v13.12 leaves the game unchanged', mine, seats=['learner', 'v1312'], learner=model,
                   teach=True, out=out / 'follow.mvlg')
            replay('a guided seat that takes every hint replays v13.12', v1312, seats=['learner', 'learner'],
                   learner=out / 'blank.json', greedy=True, mentor=1e-6)
        else:
            check('archive replay', False, error=f'Reference games not found under {old}')
        # A mentor run must start from the play of v13.12 on every kind of map: one seat with the blank network
        # and the prior of the mentor, taking its most likely command, against the game of v13.12 alone.
        pairs = []
        for j in maps:
            players = 2 + j % 3
            pairs.append(dict(request=play_request(j, 4242 + j, ['v1312'] * players, None, 128, 'tempo')))
            pairs.append(dict(request=play_request(j, 4242 + j, ['learner'] + ['v1312'] * (players - 1),
                                                   out / 'blank.json', 128, 'tempo', greedy=True, mentor=.05)))
        games = pool.run(pairs, 'mentor')
        for j, (alone, first), (guided, second) in zip(maps, games[::2], games[1::2]):
            check(f'a mentor seat without an opinion replays v13.12 on map {j}',
                  alone and guided and alone['hash'] == guided['hash'], rounds=alone and alone['rounds'],
                  hints=guided and guided['hints'], forced=guided and guided['forced'], error=first or second)
        # A second network whose head for the adviser's command is not zero, so that check 3 covers it.
        tutored = learn.with_trust(learn.unpack(read_json(initial)))
        tutored['T'][:] = np.random.default_rng(7).normal(size=tutored['T'].shape) * .1
        write_json(out / 'tutored.json', learn.export(tutored))
        # 2. Speed, menu sizes and how often the slate holds the command of v13.12.
        scenarios = [('self', cap, True, {}) for cap in (128, 256, 512)]
        scenarios += [('follow', cap, False, dict(teach=True)) for cap in (128, 256, 512)]
        scenarios += [('v1312', 256, False, {}),
                      ('mentor self', 128, True, dict(mentor=.05)), ('mentor v1312', 128, False, dict(mentor=.05)),
                      ('hint self', 256, True, dict(hint=True)), ('hint v1312', 256, False, dict(hint=True))]
        tasks = []
        for kind, cap, alone, extra in scenarios:
            for j in maps:
                players = 2 + j % 3
                seats = ['learner'] * players if alone else ['learner'] + ['v1312'] * (players - 1)
                tasks.append(dict(kind=kind, cap=cap, request=play_request(
                    j, 4242 + j, seats, out / 'tutored.json' if 'mentor' in extra else initial, cap, 'tempo',
                    record=True,
                    out=out / 'speed' / f"{kind.replace(' ', '-')}-{cap}-{j}.mvlg", **extra)))
        rows = [(t, s, e) for t, (s, e) in zip(tasks, pool.run(tasks, 'speed'))]
        for kind, cap, _, _ in scenarios:
            games = [s for t, s, _ in rows if (t['kind'], t['cap']) == (kind, cap) and s]
            failed = [e for t, s, e in rows if (t['kind'], t['cap']) == (kind, cap) and not s]
            if not games:
                check(f'speed {kind} cap {cap}', False, error=failed[0][:1500])
                continue
            decisions = sum(s['frames']['policy'] for s in games)
            row = dict(kind=kind, cap=cap, games=len(games), failed=len(failed),
                       seconds=float(np.mean([s['ms'] for s in games])) / 1000,
                       secondsMax=max(s['ms'] for s in games) / 1000,
                       decisions=decisions / len(games),
                       frames=sum(s['frames']['policy'] + s['frames']['teacher'] for s in games) / len(games),
                       megabytes=sum(s['bytes'] for s in games) / len(games) / 1e6,
                       menu=sum(s['menus']['sum'] for s in games) / max(1, decisions),
                       menuMax=max(s['menus']['max'] for s in games),
                       rounds=float(np.mean([s['rounds'] for s in games])),
                       timeouts=sum(s['reason'] == 'timeout' for s in games),
                       rssMb=max(s.get('rss', 0) for s in games),
                       time={k: sum(s['time'][k] for s in games) / 1000 / len(games) for k in games[0]['time']})
            taught = {k: sum(s['taught'][k] for s in games) for k in ('commands', 'covered', 'natural', 'agree', 'nll')}
            if taught['commands']:
                frames = max(1, sum(s['frames']['teacher'] for s in games))
                kinds = {}
                for s in games:
                    for k, counts in s['taught'].get('kinds', {}).items():
                        kinds[k] = [a + b for a, b in zip(kinds.get(k, [0, 0, 0]), counts)]
                row['taught'] = dict(commands=taught['commands'], inMenu=taught['covered'] / taught['commands'],
                                     onSlate=taught['natural'] / frames, agree=taught['agree'] / frames,
                                     nll=taught['nll'] / frames,
                                     menu=sum(s['taught'].get('menu', 0) for s in games) / frames,
                                     onSlateByKind={k: v[1] / max(1, v[0]) for k, v in sorted(kinds.items())},
                                     commandsByKind={k: v[0] for k, v in sorted(kinds.items())},
                                     missed=merge(s['taught'].get('missed', {}) for s in games))
            hints = {k: sum(s['hints'].get(k, 0) for s in games)
                     for k in ('asked', 'covered', 'natural', 'taken', 'plans', 'foreign')}
            if hints['asked']:
                # offered: the advice could be put on the slate. foreign: it came from outside the learner's menu.
                shown = max(1, hints['covered'])
                row['hints'] = dict(asked=hints['asked'], offered=hints['covered'] / hints['asked'],
                                    foreign=hints['foreign'] / hints['asked'],
                                    onSlate=hints['natural'] / shown, taken=hints['taken'] / shown,
                                    plans=hints['plans'] / hints['asked'],
                                    outside=merge(s['hints'].get('outside', {}) for s in games),
                                    missed=merge(s['hints'].get('missed', {}) for s in games))
            report['speed'].append(row)
            print(f'[{now()}] speed {json.dumps(row, default=plain)}', flush=True)
        # 3. The learner must reproduce the worker's probabilities on real frames of the same network.
        for name, key, model, mentor in (
                ('learner reproduces worker probabilities', 'learner', initial, False),
                ('learner reproduces the weight of the hint', 'learnerMentor', out / 'tutored.json', True)):
            paths = sorted(p for p in (out / 'speed').glob('*.mvlg')
                           if '-512-' not in p.name and p.name.startswith('mentor') == mentor)
            if not paths:
                continue
            weights = learn.unpack(read_json(model))
            began = time.time()
            try:
                fit = learn.fit(weights, {}, paths, dict(bc=1., epochs=1, memory=args.memory_gb * 1e9),
                                np.random.default_rng(1))
            except Exception as error:
                check(name, False, error=f'{type(error).__name__}: {error}')
            else:
                steps = sum(h['steps'] for h in fit['history'])
                report[key] = dict(
                    seconds=time.time() - began, steps=steps, frames=fit['frames'], shards=fit['shards'],
                    framesPerSecond=fit['frames'] / max(1e-9, time.time() - began),
                    logpDrift=fit['before']['logpDrift'], valueDrift=fit['before']['valueDrift'],
                    accepted=fit['accepted'], kl=fit['after']['kl'], explained=fit.get('explained'),
                    nllBefore=fit['before']['nll'], nllAfter=fit['after']['nll'], followed=fit.get('followed'))
                check(name, max(fit['before']['logpDrift'], fit['before']['valueDrift']) < 5e-4, **report[key])
        # 4. Batch sizes that keep one iteration near ten minutes of games and 120000 frames.
        speed = {(r['kind'], r['cap']): r for r in report['speed']}
        report['workerRssMb'] = max((r['rssMb'] for r in report['speed']), default=0)
        workers = max(1, min(16, (os.cpu_count() or 2) - 1))
        for arm, cap, parts in (('mentor', 128, {'mentor self': .5, 'mentor v1312': .5}),
                                ('imitation', 256, {'hint self': .5, 'hint v1312': .5}),
                                ('reinforcement', 256, {'self': .6, 'v1312': .4})):
            if any((kind, cap) not in speed for kind in parts):
                continue
            each = sum(share * speed[(kind, cap)]['seconds'] for kind, share in parts.items())
            frames = sum(share * speed[(kind, cap)]['frames'] for kind, share in parts.items())
            games = min(600 * workers / max(1e-9, each), 120000 / max(1., frames))
            games = int(max(48, min(384, 12 * round(games / 12))))
            report['plans'].append(dict(arm=arm, cap=cap, workers=workers, secondsPerGame=each, framesPerGame=frames,
                                        games=games, collectSeconds=games * each / workers, frames=games * frames))
        for row in report['plans']:
            print(f'[{now()}] plan {json.dumps(row, default=plain)}', flush=True)
    finally:
        pool.close()
    report['ok'] = all(c['ok'] for c in report['checks'])
    report['seconds'] = time.time() - started
    write_json(out / 'preflight.json', report)
    shutil.rmtree(out / 'speed', ignore_errors=True)
    try:
        (out / 'follow.mvlg').unlink(missing_ok=True)
    except OSError:
        pass  # the rollouts are scratch files
    print(f"[{now()}] preflight {'passed' if report['ok'] else 'FAILED'}: {out / 'preflight.json'}", flush=True)
    return 0 if report['ok'] else 1


def report_command(args):
    """Write report.md: everything needed to judge a run without the raw files."""
    run = HOME / args.run
    cfg = read_json(run / 'config.json')
    rows = [r for r in read_rows(run / 'metrics.jsonl') if 'it' in r]
    number = lambda x, digits=3: '' if x is None else f'{x:.{digits}f}'
    lines = [f'# League run {args.run}', '', f'Written {datetime.now().isoformat(timespec="seconds")}', '',
             '## Configuration', '', '```json', json.dumps(cfg, indent=1), '```', '']
    preflight_file = HOME / 'preflight' / 'preflight.json'
    if preflight_file.exists():
        p = read_json(preflight_file)
        lines += ['## Preflight', '', f"passed {p['ok']}, node {p['node']}, python {p['python']}, numpy {p['numpy']}, "
                  f"cpus {p['cpus']}, memory {p.get('memoryGb')} GB, platform {p['platform']}, "
                  f"worker start {p['startupSeconds']:.0f} s, one worker up to {p.get('workerRssMb')} MB, "
                  f"learner {json.dumps(p.get('learner'))}", '']
        lines += [f"- {'ok' if c['ok'] else 'FAIL'}: {c['name']}" for c in p['checks']]
        lines += ['', 'v13.12 = commands of followed v13.12 seats, hint = advice of v13.12 at learner decisions.', '',
                  '| games | cap | s/game | max s | rounds | frames | menu | MB | v13.12 in menu | on slate | agree | '
                  'hint offered | from outside | on slate | taken |', '|' + '---|' * 15]
        for s in p['speed']:
            t, h = s.get('taught', {}), s.get('hints', {})
            lines.append(f"| {s['kind']} | {s['cap']} | {s['seconds']:.1f} | {s['secondsMax']:.1f} | "
                         f"{s['rounds']:.0f} | {s['frames']:.0f} | {s['menu']:.0f} | {s['megabytes']:.1f} | "
                         f"{number(t.get('inMenu'))} | {number(t.get('onSlate'))} | {number(t.get('agree'))} | "
                         f"{number(h.get('offered'))} | {number(h.get('foreign'))} | {number(h.get('onSlate'))} | "
                         f"{number(h.get('taken'))} |")
        lines += ['', '| arm | cap | workers | s/game | frames/game | games | collect s | frames |',
                  '|---|---|---|---|---|---|---|---|']
        lines += [f"| {r['arm']} | {r['cap']} | {r['workers']} | {r['secondsPerGame']:.1f} | "
                  f"{r['framesPerGame']:.0f} | {r['games']} | {r['collectSeconds']:.0f} | {r['frames']:.0f} |"
                  for r in p.get('plans', [])]
        lines.append('')
    evals = read_rows(run / 'eval.jsonl')
    if evals:
        lines += ['## Held-out evaluation', '',
                  'Greedy = the most likely command, otherwise sampled as in training. base = wins of v13.12 itself '
                  'in the same seats, maps and dice. gain / drop = seats won or lost against that. same = games '
                  'identical to the game of v13.12. follows = share of hints taken.', '',
                  '| it | rival | wins | rate | 95% CI | 2p | 3p | 4p | base | gain | drop | same | follows | timeouts |',
                  '|' + '---|' * 14]
        for e in evals:
            for key in ('v1312', 'v1312Greedy', 'initial', 'initialGreedy'):
                v = e.get(key)
                if not v:
                    continue
                by = [f"{v['byPlayers'][p]['wins']}/{v['byPlayers'][p]['n']}" for p in ('2', '3', '4')]
                lines.append('| ' + ' | '.join([
                    str(e['it']), key, f"{v['wins']}/{v['n']}", number(v['rate']),
                    f"{v['ci'][0]:.3f}-{v['ci'][1]:.3f}", *by, str(v.get('base', '')), str(v.get('gains', '')),
                    str(v.get('drops', '')), str(v.get('same', '')), number(v.get('taken')), str(v['timeouts'])]) + ' |')
        lines.append('')
    if rows:
        lines += ['## Iterations', '',
                  'nll / agree = the command of v13.12 under the updated policy. on slate = that command was on '
                  'the sampled slate without being added. follows = share of hints the learner took.', '',
                  '| it | planned | played | failed | timeouts | vs v13.12 | vs past (par) | frames | teacher | explained | '
                  'brier thirds | entropy | kl | clip | steps | nll | agree | on slate | follows | menu | accepted | '
                  'signal | collect s | fit s |', '|' + '---|' * 24]
        for r in rows:
            g, f = r['games'], r['fit']
            last = f['history'][-1] if f['history'] else {}
            v, p = g.get('v1312'), g.get('past')
            taught = next((g[k]['taught'] for k in ('v1312', 'teacher') if k in g and 'taught' in g[k]), None) or \
                next(({'natural': g[k]['hints']['natural']} for k in ('v1312', 'self', 'past')
                      if k in g and 'hints' in g[k]), {})
            menu = next((g[k]['menu'] for k in ('self', 'past', 'v1312') if k in g and 'menu' in g[k]), None)
            lines.append('| ' + ' | '.join([
                str(r['it']), str(r.get('planned', r['played'])), str(r['played']), str(r['failed']),
                str(sum(x['timeouts'] for x in g.values())),
                f"{v['learnerWins']}/{v['learnerSeats']}" if v else '',
                f"{p['learnerWins']}/{p['learnerSeats']} ({p['par']:.1f})" if p else '',
                str(f['learnerFrames']), str(f['teacherFrames']), number(f.get('explained')),
                '/'.join(number(x, 2) for x in f.get('brierThirds', [])), number(f['before']['entropy']),
                number(f['after']['kl'], 4), number(last.get('clipFraction')),
                str(sum(h['steps'] for h in f['history'])), number(f['after']['nll']), number(f['after']['agree']),
                number(taught.get('natural')), number(f.get('followed')), number(menu, 0), str(f['accepted']),
                str(f['policySignal']),
                f"{r['collectSeconds']:.0f}", f"{r['fitSeconds']:.0f}"]) + ' |')
        lines.append('')
        r = rows[-1]
        lines += ['## Last iteration in full', '', '```json', json.dumps(r, indent=1), '```', '']
    errors = read_rows(run / 'errors.jsonl')
    if errors:
        lines += ['## Errors', '', f'{sum(e["count"] for e in errors)} failed games in {len(errors)} iterations. '
                  'First error of the last one:', '', '```', errors[-1]['errors'][0][:3000], '```', '']
    (run / 'report.md').write_text('\n'.join(lines), encoding='utf8')
    print(run / 'report.md')


def bundle_command(args):
    """One zip with what a reviewer needs from the preflight and the runs: tables, logs and game statistics.

    No rollouts. With --policies 1 also the latest network of each run.
    """
    names = [n for n in args.run.split(',') if n] or sorted(p.parent.name for p in HOME.glob('*/config.json'))
    stamp, extra = datetime.now().strftime('%Y%m%d-%H%M%S'), 1
    target = HOME / f'feedback-{stamp}.zip'
    while target.exists():
        extra += 1
        target = HOME / f'feedback-{stamp}-{extra}.zip'
    def tail(path, lines):
        text = Path(path).read_text(encoding='utf8', errors='replace').splitlines()
        return '\n'.join(text[-lines:]) + '\n'
    def shell(*command):
        try:
            done = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding='utf-8',
                                  errors='replace', timeout=120)
            return (done.stdout + done.stderr)[-200000:]
        except Exception as error:
            return f'{type(error).__name__}: {error}'
    HOME.mkdir(parents=True, exist_ok=True)
    # The league code as it ran here, with line endings set aside, so that a local change shows.
    code = sorted(p for folder in ('scripts', 'tests') for p in (ROOT / folder).iterdir()
                  if p.is_file() and ('mistvale-rl-league' in p.name or 'mistvale_rl_league' in p.name))
    files = {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes().replace(b'\r\n', b'\n')).hexdigest()
             for p in code}
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('environment.json', dumps(dict(
            time=datetime.now().isoformat(), python=sys.version, numpy=np.__version__, platform=platform.platform(),
            processor=platform.processor(), cpus=os.cpu_count(), memoryGb=memory_gb(), runs=names, files=files,
            node=shell(WORKER[0], '--version').strip(), commit=shell('git', 'rev-parse', 'HEAD').strip(),
            status=shell('git', 'status', '--short'))))
        # Any change the operator had to make to the league code.
        z.writestr('code.diff', shell('git', 'diff', 'HEAD', '--', 'scripts', 'tests'))
        if (HOME / 'preflight' / 'preflight.json').exists():
            z.write(HOME / 'preflight' / 'preflight.json', 'preflight/preflight.json')
        for log in sorted((HOME / 'preflight' / 'logs').glob('worker-*.log')):
            if log.stat().st_size:
                z.writestr(f'preflight/logs/{log.name}', tail(log, 80))
        for name in names:
            run = HOME / name
            if not (run / 'config.json').exists():
                print(f'no run {name}', flush=True)
                continue
            if (run / 'metrics.jsonl').exists() or (run / 'eval.jsonl').exists():
                report_command(argparse.Namespace(run=name))
            for file in ('config.json', 'metrics.jsonl', 'eval.jsonl', 'eval-manual.jsonl', 'errors.jsonl',
                         'report.md', 'pool.json', 'eval-control.json'):
                if (run / file).exists():
                    z.write(run / file, f'{name}/{file}')
            if (run / 'train.log').exists():
                z.writestr(f'{name}/train.log', tail(run / 'train.log', 600))
            for log in sorted((run / 'logs').glob('worker-*.log')):
                if log.stat().st_size:
                    z.writestr(f'{name}/logs/{log.name}', tail(log, 80))
            # The statistics of every training game: outcome, length, commands by kind, hints.
            for games in sorted(run.glob('iter-*/games.json')):
                z.write(games, f'{name}/games/{games.parent.name}.json')
            done = sorted(run.glob('iter-*/stats.json'))
            if args.policies and done:
                z.write(done[-1].parent / 'policy.json', f'{name}/{done[-1].parent.name}-policy.json')
    print(target)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter,
                                     allow_abbrev=False)
    sub = parser.add_subparsers(dest='command', required=True)
    def common(p, run=True):
        if run:
            p.add_argument('--run', required=True, help=f'run name, a folder under {HOME}')
        p.add_argument('--workers', type=int, default=0, help='Node processes, default CPUs - 1 (at most 16)')
        p.add_argument('--game_timeout', type=float, default=900, help='seconds before a game is abandoned')
    def options(p):
        for key, value in CONFIG.items():
            p.add_argument('--' + key, type=type(value), default=None, help=f'default {value!r}')
    p = sub.add_parser('train', help='train or resume a run', allow_abbrev=False)
    common(p)
    options(p)
    p.add_argument('--iterations', type=int, default=200, help='stop after this iteration number')
    p.set_defaults(call=train)
    p = sub.add_parser('eval', help='evaluate one policy file on the held-out maps', allow_abbrev=False)
    common(p)
    options(p)
    p.add_argument('--policy', default='', help='policy.json, default the latest of the run')
    p.add_argument('--maps', default='', help='map numbers, default the eval maps of the run')
    p.add_argument('--rivals', default='', help='v1312,initial')
    p.set_defaults(call=evaluate_command)
    p = sub.add_parser('preflight', help='verify the installation and measure speed', allow_abbrev=False)
    common(p, run=False)
    p.add_argument('--maps', default='36-38', help='maps for the speed test')
    p.add_argument('--memory_gb', type=float, default=4.)
    p.set_defaults(call=preflight)
    p = sub.add_parser('report', help='write report.md for a run', allow_abbrev=False)
    p.add_argument('--run', required=True)
    p.set_defaults(call=report_command)
    p = sub.add_parser('bundle', help='zip the preflight, logs and tables of the runs for review', allow_abbrev=False)
    p.add_argument('--run', default='', help='run names separated by commas, default every run')
    p.add_argument('--policies', type=int, default=0, help='1 also packs the latest policy.json of each run')
    p.set_defaults(call=bundle_command)
    args = parser.parse_args(argv)
    return args.call(args)


if __name__ == '__main__':
    sys.exit(main())
