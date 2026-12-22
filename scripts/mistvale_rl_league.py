"""League trainer for the recurrent Mistvale policy.

  python scripts/mistvale_rl_league.py preflight
  python scripts/mistvale_rl_league.py train --run NAME [options]
  python scripts/mistvale_rl_league.py eval --run NAME [--policy FILE] [--maps M] [--eval_dice K]
  python scripts/mistvale_rl_league.py noise
  python scripts/mistvale_rl_league.py report --run NAME
  python scripts/mistvale_rl_league.py bundle

Many Node workers play complete games in parallel. One NumPy learner updates
the policy from all of them. Each batch mixes self-play, games against earlier
checkpoints and games against v13.12. Progress is measured on SEARCH maps that
no training game uses. See training/mistvale/evolution/INLET-RL-LEAGUE.md.

One game says little: with the same players, other combat dice change the
winner of almost half the maps. An evaluation therefore compares each seat
with v13.12 in the same seat, map and dice, gives the difference with an
interval over maps, and shows next to it what a change of dice alone does.
--eval_dice K plays every map under K dice streams. `noise` measures the dice
alone. See training/mistvale/EVALUATION-RULES.md.

--hint 1 asks v13.12 for its own command at every learner decision. The
command is always on the slate and becomes the target of the imitation loss
(--bc). --mentor SHARE also lets the prior follow that command except for the
given share, so the run starts from the play of v13.12. Such a run also learns
how much weight that command gets in each position (the head T of the network).

--features NAME gives the network the inputs of a named feature set
(scripts/mistvale-rl-league-features.mjs). `base` is the sealed encoder, the
only one the browser actor reads. A run keeps the set it started with.

--cap is the number of commands offered at a decision. From 2048 on almost
every decision offers the whole menu. A batch with more than --rows offered
commands goes through the learner in parts. --choose kind lets a seat that
does not draw take the most likely kind of command first and then the most
likely command of that kind. --collect_greedy 1 makes the learner seats of
training games such seats (imitation only). --follow teacher follows v13.12
in the games it plays alone, whatever the other games carry. --eval_alone 1
evaluates the learner without the command of v13.12 at hand. Every game
reports what each seat did in its first rounds, and an evaluation compares
that with v13.12 in the same seat.
"""
import argparse
from datetime import datetime
import hashlib
import json
import math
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
# Maps of the pages 900 to 999 are confirmation maps. No training game and no evaluation during training
# uses them: only `eval --maps`, which keeps a record of every look at them.
CONFIRM_FROM = 900 * 36
TYPES = ('self', 'past', 'v1312', 'teacher')
SKIPPED = 'Not started: the batch was full'

# Every option can be given on the first run. On a resume, an option that is
# given replaces the stored value and the change is written to the log.
CONFIG = dict(
    seed=20261219, prior='tempo', cap=128, hidden=128, action=64, init='', features='base',
    games=192, mix='self=0.4,past=0.2,v1312=0.4', warm_mix='', salt=1, follow='auto', hint=0, mentor=0.,
    choose='flat', collect_greedy=0,
    train_maps='', eval_maps=EVAL_MAPS, eval_every=5, eval_seed=7340033, eval_rivals='v1312,initial',
    eval_greedy=0, eval_dice=1, eval_alone=0, warmup=3, bc=0., bc_decay=0, bc_floor=0., teacher_value=0,
    lam=.9, clip=.2, entropy=.01, vf=.5, epochs=3, steps=16, batch=64, lr=3e-4, max_norm=.65,
    kl_stop=.03, kl_max=.06, memory_gb=4., rows=262144, max_frames=200000, pool_every=5, pool_size=24,
    keep_rollouts=0)
FIXED = ('seed', 'hidden', 'action', 'init', 'features')
WAYS = ('flat', 'kind')  # how a seat that does not draw takes its command, see choose() in the policy module
# The first rounds of a seat that the own-play figures describe: its units and gold when round AFTER + 1 begins,
# and its moves, recruits and commands until then.
AFTER = 11


def now():
    return datetime.now().strftime('%H:%M:%S')


def memory_gb(free=False):
    """Installed memory in GB, or the part that is free now. None where it cannot be read."""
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
            return (status.free if free else status.total) / 2 ** 30
        return os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_AVPHYS_PAGES' if free else 'SC_PHYS_PAGES') / 2 ** 30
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
                # On Windows the stdout pipe may close just before the process
                # handle is signalled. A worker can also close stdout and hang.
                try:
                    code = self.proc.wait(timeout=1.)
                except subprocess.TimeoutExpired:
                    raise RuntimeError(f'Worker {self.index} closed stdout, see {self.log.name}') from None
                raise RuntimeError(f'Worker {self.index} exited with code {code}, see {self.log.name}')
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
                 greedy=False, hint=False, mentor=0., choose='flat'):
    return dict(op='play', j=int(j), seed=int(seed), salt=int(salt), cap=int(cap), prior=prior, seats=seats,
                learner=str(learner) if learner else None, frozen=str(frozen) if frozen else None,
                teach=bool(teach), record=bool(record), greedy=bool(greedy), hint=bool(hint), mentor=float(mentor),
                choose=choose, out=str(out) if out else None)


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
            # follow teacher: only the games that v13.12 plays alone are followed.
            follow = teach and 'v1312' in seats and (cfg['follow'] != 'teacher' or kind == 'teacher')
            tasks.append(dict(type=kind, request=play_request(
                j, seed, seats, learner, cfg['cap'], cfg['prior'], salt, frozen, follow, True,
                Path(out) / f'{len(tasks):05d}.mvlg', greedy=bool(cfg['collect_greedy']), hint=bool(cfg['hint']),
                mentor=cfg['mentor'], choose=cfg['choose'])))
    return tasks


def merge(counts):
    """Sum dictionaries of counts."""
    out = {}
    for item in counts:
        for key, n in item.items():
            out[key] = out.get(key, 0) + n
    return dict(sorted(out.items()))


def by_kind(tables):
    """Sum the per-kind counts of followed commands. See `taught.kinds` in the worker for the columns.

    Games of an earlier version have the first eight columns only: the others then stay at zero.
    """
    out = {}
    for table in tables:
        for kind, counts in table.items():
            row = out.setdefault(kind, [0] * 12)
            for i, n in enumerate(counts[:12]):
                row[i] += n
    return dict(sorted(out.items()))


def early(game, k):
    """What seat k did in the first AFTER rounds of a game, from the `growth` rows of the worker.

    army / gold: its units and gold when round AFTER + 1 began, 0 for a seat that was out by then. moves,
    recruits, commands: those of the rounds before. None when the game does not say, or when the seat had won
    before that round.
    """
    turns = game.get('growth') or []
    if k >= len(turns):
        return None
    at = next((r for r in turns[k] if r[0] == AFTER + 1), None)
    if at is None and game['rounds'] <= AFTER and game['winner'] == k:
        return None
    first = [r for r in turns[k] if r[0] <= AFTER]
    return dict(army=at[1] if at else 0, gold=at[2] if at else 0, moves=sum(r[3] for r in first),
                recruits=sum(r[4] for r in first), commands=sum(r[5] for r in first), out=int(at is None))


FIRST = ('army', 'gold', 'moves', 'recruits', 'commands', 'out')


def first_rounds(seats):
    """Means over seats of what early() returns."""
    seats = [x for x in seats if x]
    if not seats:
        return None
    return dict(seats=len(seats), after=AFTER, **{key: sum(x[key] for x in seats) / len(seats) for key in FIRST})


def gap(rows):
    """Mean of mine - theirs with a 95% interval that takes each map as one unit. rows: (map, mine, theirs)."""
    n, sums = len(rows), {}
    for j, mine, theirs in rows:
        cell = sums.setdefault(j, [0., 0])
        cell[0] += mine - theirs
        cell[1] += 1
    if not n:
        return None, None
    diff = sum(x for x, _ in sums.values()) / n
    if len(sums) < 2:
        return diff, None
    var = len(sums) / (len(sums) - 1) * sum((x - diff * m) ** 2 for x, m in sums.values()) / n ** 2
    half = t975(len(sums) - 1) * math.sqrt(var)
    return diff, [diff - half, diff + half]


def own_play(pairs):
    """The first rounds of a candidate next to those of v13.12 in the same seat, map and dice.

    pairs: (map, candidate, control) from early(). Each figure is [candidate, control]. armyDiff: the mean
    difference in units with its interval over maps.
    """
    both = [(j, a, b) for j, a, b in pairs if a and b]
    if not both:
        return None
    out = dict(pairs=len(both), after=AFTER)
    for key in FIRST:
        out[key] = [sum(a[key] for _, a, _ in both) / len(both), sum(b[key] for _, _, b in both) / len(both)]
    out['armyDiff'], out['armyCi'] = gap([(j, a['army'], b['army']) for j, a, b in both])
    return out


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
        # Counted by frame, whether or not a full rollout kept the frame.
        frames = sum(c[0] for s in games for c in s['taught'].get('kinds', {}).values()) or item['teacherFrames']
        if taught['commands']:
            item['taught'] = dict(commands=taught['commands'], covered=taught['covered'] / taught['commands'],
                                  natural=taught['natural'] / max(1, frames), agree=taught['agree'] / max(1, frames),
                                  nll=taught['nll'] / max(1, frames),
                                  missed=merge(s['taught'].get('missed', {}) for s in games),
                                  kinds=by_kind(s['taught'].get('kinds', {}) for s in games))
            turns = sum(s['taught'].get('turns', 0) for s in games)
            if turns:
                # The command a seat of the learner would issue at each step of v13.12, read without regard to
                # the order of a turn. See `taught` in the worker.
                kinds = item['taught']['kinds'].values()
                total = lambda key: [sum(x) for x in zip(*(s['taught'][key] for s in games if key in s['taught']))]
                item['taught'].update(
                    turns=turns, issued=sum(c[8] for c in kinds) / max(1, frames),
                    next=sum(c[9] for c in kinds) / max(1, frames), later=sum(c[10] for c in kinds) / max(1, frames),
                    starts=total('starts'), ends=total('ends'))
        dropped = sum(s['frames'].get('dropped', 0) for s in games)
        if dropped:
            item['dropped'] = dropped
        # Forecasts of exchanges that the columns of a feature set asked the engine for, and how many it refused.
        made = [s.get('features') or {} for s in games]
        if any(x.get('duels') for x in made):
            item['forecasts'] = dict(made=sum(x.get('duels', 0) for x in made),
                                     failed=sum(x.get('failed', 0) for x in made))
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
            if any('repeat' in s['hints'] for s in games):
                # repeat: advice the learner had just declined in the same turn. kinds: [offered, taken].
                # ends: [turns the learner chose to end, those where the advice was another command], and
                # early: the second as a share of the first.
                kinds = {}
                for s in games:
                    for k, (offered, taken) in s['hints'].get('kinds', {}).items():
                        cell = kinds.setdefault(k, [0, 0])
                        cell[0] += offered
                        cell[1] += taken
                ends = [sum(s['hints'].get('ends', [0, 0])[i] for s in games) for i in range(2)]
                item['hints'].update(repeat=sum(s['hints'].get('repeat', 0) for s in games) / shown,
                                     kinds=dict(sorted(kinds.items())), ends=ends,
                                     early=ends[1] / ends[0] if ends[0] else None)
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
        # The first rounds of the learner's seats, and of the seats of v13.12 in the same games.
        for key, role in (('growth', 'learner'), ('reference', 'v1312')):
            seats = first_rounds(early(s, k) for s in games for k, r in enumerate(s['seats']) if r == role)
            if seats:
                item[key] = seats
        out[kind] = item
    return out


def t975(df):
    """The 97.5% point of Student's t."""
    if df < 1:
        return math.inf
    if df < 5:
        return (12.706, 4.303, 3.182, 2.776)[int(df) - 1]
    z = 1.959964
    return (z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2)
            + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3))


def paired(rows):
    """Difference in win rate between a candidate and its control, with a 95% interval over maps.

    rows: (map, candidate won, control won), one per seat-game. A row can also hold two win rates, each over
    several games. The seat-games of a map share the terrain and those of a dice stream share the control
    game, so a map is the unit: the variance comes from the sums per map, and the interval uses Student's t
    for the number of maps.

    resolves: the true difference that an evaluation of this size finds four times in five.
    need: seat-games, with as many per map as here, that would find a true difference of 5 or 2 points.
    """
    n, sums = len(rows), {}
    for j, mine, theirs in rows:
        cell = sums.setdefault(j, [0, 0])
        cell[0] += float(mine) - float(theirs)
        cell[1] += 1
    out = dict(n=n, maps=len(sums), diff=sum(s for s, _ in sums.values()) / n if n else None,
               se=None, ci=None, resolves=None, need=None)
    if len(sums) > 1:
        var = len(sums) / (len(sums) - 1) * sum((s - out['diff'] * m) ** 2 for s, m in sums.values()) / n ** 2
        se, t = math.sqrt(var), t975(len(sums) - 1)
        out.update(se=se, ci=[out['diff'] - t * se, out['diff'] + t * se])
        if var > 0:
            # Without any spread, as when every game repeats its control, the sample says nothing about size.
            out.update(resolves=(t + .8416) * se,
                       need={str(d): math.ceil((1.959964 + .8416) ** 2 * var * n / d ** 2) for d in (.05, .02)})
    return out


def dice(cfg, j, d):
    """Seed of the learner's draws and salt of the combat dice for stream d of map j. Stream 0 is the map's own."""
    if not d:
        return cfg['eval_seed'] + j, 0
    word = hashlib.sha256(f"{cfg['eval_seed']}/{j}/{d}".encode()).digest()
    return cfg['eval_seed'] + j + 1000003 * d, int.from_bytes(word[:4], 'little') or 1


def dice_only(base, maps, streams):
    """What a change of dice alone does: v13.12 on every seat, each pair of dice streams of each map.

    Under 'all' and under each number of players. pairs / changed: pairs of streams, and those with another
    winner. lost / won: seats that lost or won under the first stream of an ordered pair. lostWon / wonLost:
    those of them that won or lost under the second. The two counts are equal by construction. each: the
    chance that a seat lost under one stream and won under the other. A candidate of the strength of v13.12
    whose games leave the control at once gains about n * each of n seats and drops as many.
    """
    out = {}
    for j in maps:
        players = 2 + j % 3
        games = [base[j, d] for d in range(streams) if (j, d) in base]
        for key in ('all', str(players)):
            row = out.setdefault(key, dict(maps=0, pairs=0, changed=0, lost=0, lostWon=0, won=0, wonLost=0))
            row['maps'] += len(games) > 1
            for a, first in enumerate(games):
                for b, second in enumerate(games):
                    if a == b:
                        continue
                    row['pairs'] += a < b
                    row['changed'] += a < b and first['winner'] != second['winner']
                    for k in range(players):
                        before, after = first['winner'] == k, second['winner'] == k
                        row['lost'] += not before
                        row['lostWon'] += not before and after
                        row['won'] += before
                        row['wonLost'] += before and not after
    for row in out.values():
        row['each'] = row['lostWon'] / max(1, row['lost'] + row['won'])
    return dict(streams=streams, **{k: {a: (float(b) if a == 'each' else int(b)) for a, b in row.items()}
                                    for k, row in sorted(out.items())})


def control(pool, cfg, run, maps, streams=1, growth=False):
    """v13.12 on every seat, under each dice stream. Cached: this game does not depend on the policy.

    growth: a game cached without the first rounds of its seats is played again, and must repeat itself.
    """
    path = Path(run) / 'eval-control.json'
    cache = read_json(path) if path.exists() else {}
    key = lambda j, d: f"{j}/{cfg['eval_seed']}" + (f'/{d}' if d else '')
    missing = [(j, d) for j in maps for d in range(streams)
               if key(j, d) not in cache or (growth and 'growth' not in cache[key(j, d)])]
    for at in range(0, len(missing), 256):
        part = missing[at:at + 256]
        tasks = [dict(request=play_request(j, dice(cfg, j, d)[0], ['v1312'] * (2 + j % 3), None, cfg['cap'],
                                           cfg['prior'], dice(cfg, j, d)[1])) for j, d in part]
        for (j, d), (stats, error) in zip(part, pool.run(tasks, 'control')):
            if stats:
                before = cache.get(key(j, d))
                if before and before['hash'] != stats['hash']:
                    print(f'[{now()}] WARNING: control game {j} of dice stream {d} no longer repeats itself: the '
                          'engine, the maps or v13.12 have changed since it was first played', flush=True)
                cache[key(j, d)] = dict(winner=stats['winner'], reason=stats['reason'], rounds=stats['rounds'],
                                        hash=stats['hash'], **({'growth': stats['growth']} if 'growth' in stats else {}))
            else:
                print(f'[{now()}] control game {j} of dice stream {d} failed: {error}', flush=True)
        # Saved part by part, so that a stopped run keeps the games it has played.
        write_json(path, cache)
    return {(j, d): cache[key(j, d)] for j in maps for d in range(streams) if key(j, d) in cache}


def evaluate(pool, cfg, run, policy, initial, maps=None, rivals=None):
    """One learner seat against the same rival on every other seat, for each seat of each map.

    The learner is given what it has in training: with hint or mentor the command of v13.12 is on its slate.
    eval_alone 1 takes that away, so the learner plays as it would without v13.12 at hand.
    eval_greedy 0 samples the learner's commands as in training, 1 takes its command without drawing (in the
    way `choose` names), 2 does both.
    A result is stored under the rival's name, with `Greedy` appended for the second kind.
    eval_dice plays every seat of every map under that many dice streams.
    growth: the first rounds of the learner next to those of v13.12 in the same seat, see own_play().
    """
    maps = maps if maps is not None else ranges(cfg['eval_maps'])
    rivals = rivals or [r for r in cfg['eval_rivals'].split(',') if r]
    modes = {0: (False,), 1: (True,), 2: (False, True)}[cfg['eval_greedy']]
    streams = cfg['eval_dice']
    hint, mentor = (False, 0.) if cfg['eval_alone'] else (bool(cfg['hint']), cfg['mentor'])
    # v13.12 against itself is played under at least two streams: the second one shows what dice alone do.
    base = control(pool, cfg, run, maps, max(2, streams), growth=True) if 'v1312' in rivals else {}
    noise = dice_only(base, maps, max(2, streams)) if base else None
    tasks = []
    for greedy in modes:
        for rival in rivals:
            if rival not in ('v1312', 'initial'):
                raise ValueError(f'Unknown rival {rival}')
            for j in maps:
                players = 2 + j % 3
                for d in range(streams):
                    seed, salt = dice(cfg, j, d)
                    for k in range(players):
                        seats = ['v1312' if rival == 'v1312' else 'frozen'] * players
                        seats[k] = 'learner'
                        tasks.append(dict(rival=rival, greedy=greedy, j=j, k=k, d=d, players=players,
                                          request=play_request(
                                              j, seed, seats, policy, cfg['cap'], cfg['prior'], salt,
                                              frozen=initial if rival == 'initial' else None, greedy=greedy,
                                              hint=hint, mentor=mentor, choose=cfg['choose'])))
    results = pool.run(tasks, 'eval')
    won = lambda t, s: s['winner'] == t['k']
    # The same seat, map and dice with v13.12 in the learner's place.
    theirs = lambda t: base[t['j'], t['d']]['winner'] == t['k']
    out = {}
    for greedy in modes:
        for rival in rivals:
            rows = [(t, s, e) for t, (s, e) in zip(tasks, results) if (t['rival'], t['greedy']) == (rival, greedy)]
            done = [(t, s) for t, s, _ in rows if s]
            both = [(t, s) for t, s in done if (t['j'], t['d']) in base] if rival == 'v1312' else []
            def cell(games):
                wins = sum(won(t, s) for t, s in games)
                item = dict(n=len(games), wins=wins, rate=wins / max(1, len(games)), ci=learn.wilson(wins, len(games)))
                if rival == 'v1312':
                    pairs = [(won(t, s), theirs(t)) for t, s in games if (t['j'], t['d']) in base]
                    item.update(base=sum(b for _, b in pairs), gains=sum(a and not b for a, b in pairs),
                                drops=sum(b and not a for a, b in pairs), paired=len(pairs))
                return item
            item = cell(done)
            item.update(failed=len(rows) - len(done), timeouts=sum(s['reason'] == 'timeout' for _, s in done),
                        forced=sum(s['forced'] for _, s in done),
                        rounds=float(np.mean([s['rounds'] for _, s in done])) if done else None, greedy=greedy,
                        dice=streams, maps=len(maps),
                        byPlayers={str(p): cell([(t, s) for t, s in done if t['players'] == p]) for p in (2, 3, 4)})
            if rival == 'v1312':
                stat = paired([(t['j'], won(t, s), theirs(t)) for t, s in both])
                item.update(same=sum(s['hash'] == base[t['j'], t['d']]['hash'] for t, s in both),
                            diff=stat['diff'], diffCi=stat['ci'], resolves=stat['resolves'], need=stat['need'],
                            noise=noise)
            asked = sum(s['hints']['covered'] for _, s in done)
            if asked:
                item['taken'] = sum(s['hints']['taken'] for _, s in done) / asked
            # The first rounds of the learner's seat, and of v13.12 in that seat of the control game.
            mine = lambda t, s: early(s, t['k'])
            other = lambda t: early(base[t['j'], t['d']], t['k']) if (t['j'], t['d']) in base else None
            growth = own_play([(t['j'], mine(t, s), other(t)) for t, s in both])
            if growth:
                item['growth'] = growth
            # One row per seat-game: map, seat, won, v13.12 won in that seat, rounds, how the game ended, dice,
            # then units when round AFTER + 1 began and moves before it, each for the learner and for v13.12.
            field = lambda x, key: x[key] if x else None
            item['detail'] = [[t['j'], t['k'], int(won(t, s)), int(theirs(t)) if (t['j'], t['d']) in base else None,
                               s['rounds'], s['reason'], t['d'], field(mine(t, s), 'army'), field(other(t), 'army'),
                               field(mine(t, s), 'moves'), field(other(t), 'moves')] for t, s in done]
            errors = [e for _, s, e in rows if not s]
            if errors:
                item['error'] = errors[0][:2000]
            out[rival + ('Greedy' if greedy else '')] = item
    return out


def verdict(r):
    """Where the interval of the difference to v13.12 lies. One look in twenty is 'above' or 'below' by chance."""
    if r.get('paired') and r.get('same') == r['paired']:
        return 'same games'
    ci = r.get('diffCi')
    if not ci:
        return ''
    return 'above v13.12' if ci[0] > 0 else 'below v13.12' if ci[1] < 0 else 'within noise'


def describe_eval(result):
    parts = []
    for rival, r in result.items():
        by = ' '.join(f"{p}p {c['wins']}/{c['n']}" for p, c in r['byPlayers'].items())
        extra = f" base {r['base']} +{r['gains']} -{r['drops']}" if 'base' in r else ''
        if (r.get('noise') or {}).get('all', {}).get('pairs'):
            # The seats that a change of dice alone would win and lose in an evaluation of this size.
            flips = r['paired'] * r['noise']['all']['each']
            extra += f' (dice alone +{flips:.1f} -{flips:.1f})'
        if r.get('diffCi'):
            extra += f" diff {r['diff']:+.3f} [{r['diffCi'][0]:+.3f}, {r['diffCi'][1]:+.3f}]"
        if verdict(r):
            extra += f' {verdict(r)}'
        if r.get('resolves'):
            extra += f" resolves {r['resolves']:.3f}"
        extra += f" follows {r['taken']:.3f}" if 'taken' in r else ''
        if r.get('growth'):
            g = r['growth']
            extra += (f" | after {g['after']} rounds: units {g['army'][0]:.1f} of {g['army'][1]:.1f}, "
                      f"moves {g['moves'][0]:.1f} of {g['moves'][1]:.1f}")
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
    if cfg['prior'] not in ('tempo', 'muster', 'none') or \
            cfg['follow'] not in ('auto', 'always', 'never', 'teacher'):
        raise ValueError('Invalid prior or follow option')
    if cfg['choose'] not in WAYS or cfg['collect_greedy'] not in (0, 1) or cfg['eval_alone'] not in (0, 1):
        raise ValueError(f'Expected choose in {WAYS}, collect_greedy 0 or 1 and eval_alone 0 or 1')
    if not 16 <= cfg['cap'] <= 4096 or cfg['games'] < 1 or cfg['pool_size'] < 2:
        raise ValueError('Expected 16 <= cap <= 4096, games >= 1 and pool_size >= 2')
    if not 0 <= cfg['mentor'] < 1 or not 0 < cfg['lam'] <= 1 or cfg['eval_greedy'] not in (0, 1, 2):
        raise ValueError('Expected 0 <= mentor < 1, 0 < lam <= 1 and eval_greedy 0, 1 or 2')
    if cfg['max_frames'] < 0 or cfg['memory_gb'] <= 0 or cfg['rows'] < 1:
        raise ValueError('Expected max_frames >= 0, memory_gb > 0 and rows >= 1')
    if not 1 <= cfg['eval_dice'] <= 64:
        raise ValueError('Expected 1 <= eval_dice <= 64')
    if any(j >= CONFIRM_FROM for j in ranges(cfg['eval_maps']) + ranges(cfg['train_maps'])):
        raise ValueError(f'Maps from {CONFIRM_FROM} on are confirmation maps: only `eval --maps` may use them')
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
    maps = [j for j in maps if j not in held and j < CONFIRM_FROM]
    if not maps:
        raise ValueError('No training maps are left after removing the held-out ones')
    return maps


def trained_maps(run):
    """The maps of the training games this run has played."""
    return {g['j'] for path in Path(run).glob('iter-*/games.json') for g in read_json(path)}


def registered(maps):
    """Stop before any game when the bank holds pages but not those of every map asked for."""
    bank = set(bank_maps())
    missing = [j for j in maps if j not in bank]
    if bank and missing:
        raise ValueError(f'{len(missing)} maps are not in {BANK}: map {missing[0]} needs page {missing[0] // 36}. '
                         'Reserve the page first, see INLET-RL-LEAGUE.md.')


def first_policy(cfg, run, info):
    """iter-0000/policy.json: the given file, the archived initial network or fresh draws."""
    path = Path(run) / 'iter-0000' / 'policy.json'
    if path.exists():
        return path, 'existing'
    # A worker that knows no feature sets has the sealed widths only.
    widths = (info.get('sets') or {'base': dict(S=info['S'], A=info['A'])}).get(cfg['features'])
    if not widths:
        raise ValueError(f"The worker has no feature set {cfg['features']!r}")
    shape = dict(s=widths['S'], a=widths['A'], hidden=cfg['hidden'], action=cfg['action'])
    def store(model):
        if cfg['mentor'] > 0:
            # With a mentor the network also learns the weight of the adviser's command. It starts at zero.
            model['weights'].setdefault('T', [0.] * (cfg['hidden'] + 1))
        write_json(path, model)
    archived = ARCHIVE / 'initial.json'
    source = Path(cfg['init']) if cfg['init'] else archived if archived.exists() else None
    if source:
        model = read_json(source)
        same = model.get('features', 'base') == cfg['features'] and all(model.get(k) == v for k, v in shape.items())
        if cfg['init'] or same:
            if not same:
                raise ValueError(f"{source} does not have the feature set {cfg['features']!r} and the shape {shape}")
            store(model)
            return path, str(source)
    store(learn.export(learn.init(1618, **shape), cfg['features']))
    return path, 'init(1618)'


def train(args, checkpoint=None):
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
    if cfg['collect_greedy'] and args.iterations > cfg['warmup']:
        # The policy gradient needs commands that were drawn, with the probability they were drawn with.
        raise ValueError('collect_greedy 1 is for imitation alone: set warmup to at least the number of iterations')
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
        stored = read_json(current)
        if stored.get('features', 'base') != cfg['features']:
            raise ValueError(f"{current} has the feature set {stored.get('features', 'base')!r}, "
                             f"the run has {cfg['features']!r}")
        weights = learn.unpack(stored)
        opt = learn.load_optimizer(current.with_name('optimizer.npz')) if last else {}
        rivals = [Path(p) for p in read_json(run / 'pool.json')] if (run / 'pool.json').exists() else [initial]
        log(f'initial network from {source}, resuming after iteration {last}' if last else
            f'initial network from {source}')
        if not last and cfg['eval_every'] and not read_rows(run / 'eval.jsonl'):
            result = evaluate(pool, cfg, run, initial, initial)
            append_json(run / 'eval.jsonl', dict(it=0, time=datetime.now().isoformat(), **result))
            log(f'eval 0: {describe_eval(result)}')
            if checkpoint:
                checkpoint(run, 0, None, result)
        for it in range(last + 1, args.iterations + 1):
            if (run / 'STOP').exists():
                log('STOP file found')
                break
            bc = bc_weight(cfg, it)
            warm = it <= cfg['warmup']
            # With hints the learner's own positions carry the command of v13.12. Following is then optional.
            teach = cfg['follow'] in ('always', 'teacher') or (cfg['follow'] == 'auto' and bc > 0 and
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
                memory=cfg['memory_gb'] * 1e9, rows=cfg['rows'], threads=min(8, workers)),
                np.random.default_rng([cfg['seed'], it, 1]), log)
            fit_seconds = time.time() - started
            folder_out = run / f'iter-{it:04d}'
            write_json(folder_out / 'policy.json', learn.export(weights, cfg['features']))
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
            refused = sum((g.get('forecasts') or {}).get('failed', 0) for g in row['games'].values())
            if refused:
                log(f'{refused} forecasts of the added columns failed: those exchanges have empty columns')
            result = None
            if cfg['eval_every'] and (it % cfg['eval_every'] == 0 or it == args.iterations):
                started = time.time()
                result = evaluate(pool, cfg, run, current, initial)
                append_json(run / 'eval.jsonl', dict(it=it, time=datetime.now().isoformat(),
                                                    seconds=time.time() - started, **result))
                log(f'eval {it}: {describe_eval(result)}')
            if checkpoint:
                checkpoint(run, it, row, result)
        log('finished')
    finally:
        pool.close()


def own_rounds(games):
    """The first rounds of the learner in the training games of an iteration, and those of v13.12 to set them
    against: its seats in the games it plays alone, otherwise its seats in the learner's games."""
    mine = next((games[k]['growth'] for k in ('v1312', 'past', 'self') if 'growth' in games.get(k, {})), None)
    other = next((games[k]['reference'] for k in ('teacher', 'v1312') if 'reference' in games.get(k, {})), None)
    return mine, other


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
    mine, other = own_rounds(row['games'])
    own = ''
    if mine:
        versus = lambda key: f" (v13.12 {other[key]:.1f})" if other else ''
        own = (f" | own play after {mine['after']} rounds: units {mine['army']:.1f}{versus('army')} "
               f"moves {mine['moves']:.1f}{versus('moves')}")
    return (f"iter {row['it']}: {' | '.join(parts)} | frames {fit['learnerFrames']}+{fit['teacherFrames']} "
            f"| explained {number(fit.get('explained'))} entropy {number(fit['before']['entropy'])} "
            f"kl {number(fit['after']['kl'], 4)} clip {number(last.get('clipFraction'))} "
            f"nll {number(fit['after']['nll'])} agree {number(fit['after']['agree'])} "
            f"follows {number(fit.get('followed'))} | accepted {fit['accepted']} signal {fit['policySignal']} "
            f"| collect {row['collectSeconds']:.0f} s fit {row['fitSeconds']:.0f} s{own}")


def evaluate_command(args):
    run = HOME / args.run
    run.mkdir(parents=True, exist_ok=True)
    # Options given here apply to this evaluation only. A stored run keeps its configuration.
    cfg, _ = settle(run, args, save=False)
    maps = ranges(args.maps) if args.maps else ranges(cfg['eval_maps'])
    registered(maps)
    pool = Pool(args.workers or max(1, min(16, (os.cpu_count() or 2) - 1)), run / 'logs', args.game_timeout)
    try:
        initial, _ = first_policy(cfg, run, pool.info)
        policy = Path(args.policy) if args.policy else \
            max(run.glob('iter-*/stats.json'), default=initial).parent / 'policy.json'
        # A map that a training game of this run has used says nothing about maps the policy has not seen.
        overlap = sorted(set(maps) & trained_maps(run))
        if overlap:
            print(f'[{now()}] WARNING: {len(overlap)} of {len(maps)} maps were used by training games of this run',
                  flush=True)
        confirming = [j for j in maps if j >= CONFIRM_FROM]
        ledger = HOME / 'confirm.jsonl'
        if confirming:
            print(f'[{now()}] {len(confirming)} confirmation maps, looked at {len(read_rows(ledger))} times before',
                  flush=True)
        result = evaluate(pool, cfg, run, policy, initial, maps, args.rivals.split(',') if args.rivals else None)
        alone = bool(cfg['eval_alone'])
        row = dict(policy=str(policy), sha256=hashlib.sha256(policy.read_bytes()).hexdigest(),
                   time=datetime.now().isoformat(), cap=cfg['cap'], prior=cfg['prior'],
                   hint=0 if alone else cfg['hint'], mentor=0. if alone else cfg['mentor'], choose=cfg['choose'],
                   maps=args.maps or cfg['eval_maps'], dice=cfg['eval_dice'], overlap=len(overlap), **result)
        append_json(run / 'eval-manual.jsonl', row)
        if confirming:
            # Every look at the confirmation maps is kept: a candidate chosen among many looks is chosen on luck.
            brief = {k: {a: v.get(a) for a in ('n', 'wins', 'base', 'gains', 'drops', 'diff', 'diffCi')}
                     for k, v in result.items()}
            append_json(ledger, dict(time=row['time'], run=args.run, policy=row['policy'], sha256=row['sha256'],
                                     maps=row['maps'], dice=row['dice'], **brief))
        print(describe_eval(result))
        for key, item in result.items():
            if item.get('need'):
                print(f"{key}: finds a true difference of {item['resolves']:.3f} four times in five. "
                      f"With {cfg['eval_dice']} dice streams a map, 5 points need {item['need']['0.05']} seat-games "
                      f"and 2 points {item['need']['0.02']}; this evaluation has {item['paired']}.")
        print(json.dumps(row, default=plain))
    finally:
        pool.close()


def noise_command(args):
    """v13.12 against itself under several dice streams: how much of a result is dice.

    Writes noise/noise.json. flips: see dice_only. aa: evaluations in which the candidate is v13.12 itself.
    Each seat of the candidate comes from a game under dice of its own, as the seats of a real candidate do,
    and is compared with the reference stream of the map. Every block of maps under every reference stream is
    one such evaluation. outside: those whose interval leaves out zero, about one in twenty if the interval
    is honest. need: seat-games that find a true difference of that size four times in five when the
    candidate's games leave the control at once; a candidate that changes fewer games needs fewer.
    """
    out = HOME / 'noise'
    cfg = dict(CONFIG, eval_seed=args.eval_seed)
    maps = ranges(args.maps) if args.maps else [j for j in bank_maps() if j < CONFIRM_FROM]
    if not maps or args.dice < 2 or args.block < 2:
        raise ValueError('Expected maps, at least two dice streams and blocks of at least two maps')
    registered(maps)
    started = time.time()
    pool = Pool(args.workers or max(1, min(16, (os.cpu_count() or 2) - 1)), out / 'logs', args.game_timeout)
    try:
        base = control(pool, cfg, out, maps, args.dice)
    finally:
        pool.close()
    report = dict(time=datetime.now().isoformat(), seed=cfg['eval_seed'], streams=args.dice, maps=len(maps),
                  games=len(base), failed=len(maps) * args.dice - len(base), seconds=time.time() - started,
                  timeouts=sum(g['reason'] == 'timeout' for g in base.values()),
                  rounds=float(np.mean([g['rounds'] for g in base.values()])) if base else None,
                  flips=dice_only(base, maps, args.dice))
    whole = [j for j in maps if all((j, d) in base for d in range(args.dice))]
    if args.dice >= 5:
        def compare(block, a):
            # Seat k of the candidate is taken from stream a + 1 + k, the control from stream a.
            rows = [(j, base[j, (a + 1 + k) % args.dice]['winner'] == k, base[j, a]['winner'] == k)
                    for j in block for k in range(2 + j % 3)]
            return rows, paired(rows)
        blocks = [whole[at:at + args.block] for at in range(0, len(whole) - args.block + 1, args.block)]
        rows = []
        for block in blocks:
            for a in range(args.dice):
                games, stat = compare(block, a)
                rows.append(dict(first=block[0], stream=a, n=stat['n'],
                                 gains=sum(x and not y for _, x, y in games),
                                 drops=sum(y and not x for _, x, y in games), diff=stat['diff'], ci=stat['ci']))
        if rows:
            diffs = [r['diff'] for r in rows]
            report['aa'] = dict(
                block=args.block, seats=rows[0]['n'], comparisons=len(rows),
                gains=float(np.mean([r['gains'] for r in rows])), drops=float(np.mean([r['drops'] for r in rows])),
                sd=float(np.std(diffs)), largest=float(np.max(np.abs(diffs))),
                outside=sum(r['ci'][0] > 0 or r['ci'][1] < 0 for r in rows), rows=rows)
        if len(whole) > 1:
            every = [compare(whole, a)[1] for a in range(args.dice)]
            variance = float(np.mean([s['se'] ** 2 * s['n'] for s in every]))
            report.update(variance=variance, need={str(d): math.ceil((1.959964 + .8416) ** 2 * variance / d ** 2)
                                                   for d in (.1, .05, .03, .02, .01)})
    write_json(out / 'noise.json', report)
    for key, row in report['flips'].items():
        if key != 'streams' and row['pairs']:
            print(f"{'all maps' if key == 'all' else key + ' players'}: other dice, other winner in "
                  f"{row['changed']}/{row['pairs']} = {row['changed'] / row['pairs']:.3f}; a seat that lost wins "
                  f"{row['lostWon']}/{row['lost']} = {row['lostWon'] / max(1, row['lost']):.3f}; a seat that won "
                  f"loses {row['wonLost']}/{row['won']} = {row['wonLost'] / max(1, row['won']):.3f}", flush=True)
    if 'aa' in report:
        a = report['aa']
        print(f"v13.12 as its own candidate, {a['comparisons']} evaluations of {a['seats']} seat-games: on average "
              f"+{a['gains']:.1f} -{a['drops']:.1f} seats, difference sd {a['sd']:.3f}, largest {a['largest']:.3f}, "
              f"{a['outside']} intervals leave out zero", flush=True)
    if 'need' in report:
        print('seat-games to find a true difference: ' +
              ', '.join(f'{float(d):.0%} {n}' for d, n in report['need'].items()), flush=True)
    print(out / 'noise.json')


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
        # and the prior of the mentor, taking its most likely command, against the game of v13.12 alone. Once
        # under the map's own dice and once under the second dice stream of the evaluation, where other turns
        # reach the command limit of the menu (`forced`).
        pairs, names = [], []
        for j in maps:
            players = 2 + j % 3
            for salt, name in ((0, ''), (dice(cfg, j, 1)[1], ' under other dice')):
                names.append(f'a mentor seat without an opinion replays v13.12 on map {j}{name}')
                pairs.append(dict(request=play_request(j, 4242 + j, ['v1312'] * players, None, 128, 'tempo', salt)))
                pairs.append(dict(request=play_request(j, 4242 + j, ['learner'] + ['v1312'] * (players - 1),
                                                       out / 'blank.json', 128, 'tempo', salt, greedy=True,
                                                       mentor=.05)))
        games = pool.run(pairs, 'mentor')
        for name, (alone, first), (guided, second) in zip(names, games[::2], games[1::2]):
            check(name, alone and guided and alone['hash'] == guided['hash'], rounds=alone and alone['rounds'],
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
        workers = report['workers']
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
    # A figure of a candidate next to the same figure of v13.12.
    of = lambda pair: f'{pair[0]:.1f} of {pair[1]:.1f}' + (f' = {pair[0] / pair[1]:.2f}' if pair[1] else '')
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
    noise_file = HOME / 'noise' / 'noise.json'
    if noise_file.exists():
        n = read_json(noise_file)
        lines += ['## Dice alone', '',
                  f"v13.12 on every seat, {n['maps']} maps under {n['streams']} dice streams, {n['failed']} games "
                  'failed. A row compares two streams of a map.', '',
                  '| maps | pairs of streams | other winner | a seat that lost wins | a seat that won loses |',
                  '|---|---|---|---|---|']
        share = lambda a, b: f'{a}/{b} = {a / b:.3f}' if b else ''
        lines += [f"| {'all' if key == 'all' else key + ' players'} | {r['pairs']} | "
                  f"{share(r['changed'], r['pairs'])} | {share(r['lostWon'], r['lost'])} | "
                  f"{share(r['wonLost'], r['won'])} |" for key, r in n['flips'].items() if key != 'streams']
        if 'aa' in n:
            a = n['aa']
            lines += ['', f"v13.12 as its own candidate, {a['comparisons']} evaluations of {a['seats']} seat-games: "
                      f"on average +{a['gains']:.1f} -{a['drops']:.1f} seats, difference sd {a['sd']:.3f}, largest "
                      f"{a['largest']:.3f}, {a['outside']} intervals leave out zero."]
        if 'need' in n:
            lines += ['', 'Seat-games that find a true difference four times in five, for a candidate whose games '
                      'leave the control at once: ' + ', '.join(f'{float(d):.0%} {k}' for d, k in n['need'].items())
                      + '.']
        lines.append('')
    evals, manual = read_rows(run / 'eval.jsonl'), read_rows(run / 'eval-manual.jsonl')
    def table(rows, first):
        out = ['| ' + ' | '.join(first) + ' | rival | dice | wins | rate | 95% CI | 2p | 3p | 4p | base | gain | drop '
               '| dice alone | diff | 95% CI over maps | resolves | verdict | same | follows | timeouts | units '
               '| moves |',
               '|' + '---|' * (len(first) + 21)]
        for head, e in rows:
            for key in ('v1312', 'v1312Greedy', 'initial', 'initialGreedy'):
                v = e.get(key)
                if not v:
                    continue
                by = [f"{v['byPlayers'][p]['wins']}/{v['byPlayers'][p]['n']}" for p in ('2', '3', '4')]
                each = (v.get('noise') or {}).get('all', {})
                ci = v.get('diffCi')
                out.append('| ' + ' | '.join([
                    *head, key, str(v.get('dice', 1)), f"{v['wins']}/{v['n']}", number(v['rate']),
                    f"{v['ci'][0]:.3f}-{v['ci'][1]:.3f}", *by, str(v.get('base', '')), str(v.get('gains', '')),
                    str(v.get('drops', '')), f"{v['paired'] * each['each']:.1f}" if each.get('pairs') else '',
                    '' if v.get('diff') is None else f"{v['diff']:+.3f}",
                    f'{ci[0]:+.3f} to {ci[1]:+.3f}' if ci else '', number(v.get('resolves')), verdict(v),
                    str(v.get('same', '')), number(v.get('taken')), str(v['timeouts']),
                    *(of(v['growth'][k]) if v.get('growth') else '' for k in ('army', 'moves'))]) + ' |')
        return out + ['']
    legend = ('Greedy = the most likely command, otherwise sampled as in training. dice = dice streams per map. '
              'base = wins of v13.12 itself in the same seats, maps and dice. gain / drop = seats won or lost '
              'against that. dice alone = the seats that a change of dice alone wins, and loses, in an evaluation '
              'of this size. diff = (gain - drop) / seat-games, with an interval that takes each map as one unit. '
              'resolves = the true difference this evaluation finds four times in five. verdict = where that '
              'interval lies; among twenty looks one is above or below by chance. same = games identical to the '
              f'game of v13.12. follows = share of hints taken. units / moves = the units of the seat when round '
              f'{AFTER + 1} began and its moves in the rounds before, next to those of v13.12 in the same seat, map '
              'and dice, and the first as a share of the second.')
    if evals:
        lines += ['## Held-out evaluation', '', legend, '']
        lines += table([([str(e['it'])], e) for e in evals], ['it'])
    if manual:
        lines += ['## Evaluations by hand', '',
                  'Each call of `eval`. trained = maps of this evaluation that training games of the run have used.', '']
        lines += table([([Path(e['policy']).parent.name, str(e.get('maps', '')), str(e.get('overlap', ''))], e)
                        for e in manual], ['policy', 'maps', 'trained'])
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
        lines += own_table(rows)
        lines += kinds_table(rows[-5:])
        lines += columns_note(rows[-5:], cfg.get('features', 'base'))
        r = rows[-1]
        lines += ['## Last iteration in full', '', '```json', json.dumps(r, indent=1), '```', '']
    errors = read_rows(run / 'errors.jsonl')
    if errors:
        lines += ['## Errors', '', f'{sum(e["count"] for e in errors)} failed games in {len(errors)} iterations. '
                  'First error of the last one:', '', '```', errors[-1]['errors'][0][:3000], '```', '']
    (run / 'report.md').write_text('\n'.join(lines), encoding='utf8')
    print(run / 'report.md')


def own_table(rows):
    """The learner's own play in the training games of each iteration, next to v13.12."""
    out = []
    for r in rows:
        mine, other = own_rounds(r['games'])
        if not mine:
            continue
        pair = lambda key: f'{mine[key]:.1f}' + (f' of {other[key]:.1f}' if other else '') + \
            (f' = {mine[key] / other[key]:.2f}' if other and other[key] else '')
        hints = next((g['hints'] for g in r['games'].values() if 'hints' in g), {})
        number = lambda x: '' if x is None else f'{x:.3f}'
        wins = [(g['learnerWins'], g['learnerSeats']) for k, g in r['games'].items() if k == 'v1312']
        limit = sum(g['forced'] for k, g in r['games'].items() if k != 'teacher')
        out.append(f"| {r['it']} | {mine['seats']} | {'%d/%d' % wins[0] if wins else ''} | {pair('army')} | "
                   f"{pair('moves')} | {pair('recruits')} | {pair('commands')} | {pair('gold')} | "
                   f"{mine['out']:.2f} | {number(hints.get('covered'))} | {number(hints.get('taken'))} | "
                   f"{number(hints.get('repeat'))} | {number(hints.get('early'))} | {limit} |")
    if not out:
        return []
    return ['## Own play in training games', '',
            f'The seats the learner played itself: its units and gold when round {AFTER + 1} began (0 for a seat '
            f'that was out by then, which `out` counts), and its moves, recruits and commands in the {AFTER} rounds '
            'before. Each next to the same figure of v13.12, in the games it plays alone if the iteration has such '
            'games, otherwise in its seats of these games. Then, where the learner had the command of v13.12 for '
            'its own position at hand (the figures of one kind of game): advice = share of its decisions at which '
            'that command was on its menu; taken = share of those at which it issued the command; again = share at '
            'which the advice was the one it had just declined in the same turn; ended early = share of the turns '
            'it chose to end at which the advice was another command. at limit = turns that ran into the limit of '
            'commands.', '',
            '| it | seats | vs v13.12 | units | moves | recruits | commands | gold | out | advice | taken | again '
            '| ended early | at limit |',
            '|' + '---|' * 14, *out, '']


def kinds_table(rows):
    """Where imitation stands for each kind of command, over the given iterations."""
    games = [g for r in rows for g in r['games'].values()]
    kinds = by_kind((g.get('taught') or {}).get('kinds', {}) for g in games)
    total = sum(c[0] for c in kinds.values())
    if not total:
        return []
    misses = max(1, total - sum(c[2] for c in kinds.values()))
    share = lambda a, b: f'{a / b:.3f}' if b else ''
    # Games of an earlier version do not say what a seat of the learner would have issued.
    order = by_kind(g['taught']['kinds'] for g in games if (g.get('taught') or {}).get('turns'))
    lines = ['## Commands of v13.12 by kind', '',
             f"Followed commands of iterations {rows[0]['it']} to {rows[-1]['it']}, on games played before the update "
             'of their iteration. on slate = the command was on the sampled slate without being added. agree = it '
             'was the most likely command. of misses = share of all commands that were not. Then stage by stage: '
             'kind = the most likely command was of that kind; unit = among the offered commands of that kind, the '
             'most likely one belonged to the same unit; own = among those of that kind and unit, the most likely '
             'one was the command; top 3 = at most two commands were more likely.']
    if order:
        lines[-1] += (' Then the command a seat of the learner would issue in its place (`choose`): issued = it is '
                      'the command; next = or the one its unit gives next in that turn; later = or one given later '
                      'in that turn; its kind = it is of the same kind.')
    lines += ['', '| kind | commands | share | on slate | agree | of misses | kind | unit | own | top 3 |'
              + (' issued | next | later | its kind |' if order else ''), '|' + '---|' * (14 if order else 10)]
    every = lambda table: [sum(c[i] for c in table.values()) for i in range(12)]
    order = dict(order, all=every(order)) if order else {}
    for name, c in [('all', every(kinds))] + sorted(kinds.items(), key=lambda item: item[1][2] - item[1][0]):
        f = order.get(name, [0] * 12)
        lines.append(f"| {name} | {c[0]} | {share(c[0], total)} | {share(c[1], c[0])} | {share(c[2], c[0])} | "
                     f"{share(c[0] - c[2], misses)} | {share(c[3], c[0])} | {share(c[5], c[4])} | "
                     f"{share(c[6], c[0])} | {share(c[7], c[0])} |"
                     + (f" {share(f[8], f[0])} | {share(f[9], f[0])} | {share(f[10], f[0])} | {share(f[11], f[0])} |"
                        if order else ''))
    lines.append('')
    taught = [g['taught'] for g in games if (g.get('taught') or {}).get('turns')]
    if taught:
        turns, commands = sum(t['turns'] for t in taught), sum(t['commands'] for t in taught)
        starts = [sum(t['starts'][i] for t in taught) for i in range(2)]
        ends = [sum(t['ends'][i] for t in taught) for i in range(3)]
        lines += [f"Turn by turn: v13.12 moved in {starts[0]} of the {turns} followed turns, and at its first move "
                  f"the learner's command was a move in {starts[1]} = {share(starts[1], starts[0])}. In {ends[1]} "
                  f"turns = {share(ends[1], turns)} the learner would have ended the turn while v13.12 went on; "
                  f"v13.12 gave {ends[2]} commands from those points on, {share(ends[2], commands)} of all.", '']
    return lines


def columns_note(rows, name):
    """What the added columns of a feature set cost, over the given iterations."""
    games = [g for r in rows for g in r['games'].values()]
    made = sum((g.get('forecasts') or {}).get('made', 0) for g in games)
    if not made:
        return []
    failed = sum((g.get('forecasts') or {}).get('failed', 0) for g in games)
    spent = sum(g['time'].get('features', 0) for g in games)
    seats = sum(g['time'].get(k, 0) for g in games for k in ('learner', 'followed'))
    return [f"Feature set `{name}`, iterations {rows[0]['it']} to {rows[-1]['it']}: {made} forecasts of exchanges, "
            f'{failed} failed. The added columns took {spent:.0f} s of the {seats:.0f} s spent in the seats that '
            'use them.', '']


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


def environment(names):
    """The machine, the commit and the league code as it ran here, for a bundle of the given runs."""
    code = sorted(p for folder in ('scripts', 'tests') for p in (ROOT / folder).iterdir()
                  if p.is_file() and ('mistvale-rl-league' in p.name or 'mistvale_rl_league' in p.name))
    # Line endings are set aside, so that a local change shows.
    files = {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes().replace(b'\r\n', b'\n')).hexdigest()
             for p in code}
    return dict(time=datetime.now().isoformat(), python=sys.version, numpy=np.__version__, platform=platform.platform(),
                processor=platform.processor(), cpus=os.cpu_count(), memoryGb=memory_gb(), runs=names, files=files,
                node=shell(WORKER[0], '--version').strip(), commit=shell('git', 'rev-parse', 'HEAD').strip(),
                status=shell('git', 'status', '--short'))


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
    HOME.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('environment.json', dumps(environment(names)))
        # Any change the operator had to make to the league code.
        z.writestr('code.diff', shell('git', 'diff', 'HEAD', '--', 'scripts', 'tests'))
        # The dice alone, the games behind that table, and every look at the confirmation maps.
        for file in ('preflight/preflight.json', 'noise/noise.json', 'noise/eval-control.json', 'confirm.jsonl'):
            if (HOME / file).exists():
                z.write(HOME / file, file)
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


def main(argv=None, checkpoint=None):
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
    p = sub.add_parser('noise', help='v13.12 against itself under several dice streams', allow_abbrev=False)
    common(p, run=False)
    p.add_argument('--maps', default='', help='map numbers, default every registered map but the confirmation maps')
    p.add_argument('--dice', type=int, default=5, help='dice streams per map, at least 2 and 5 for the A/A table')
    p.add_argument('--block', type=int, default=36, help='maps of one A/A evaluation')
    p.add_argument('--eval_seed', type=int, default=CONFIG['eval_seed'])
    p.set_defaults(call=noise_command)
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
    if args.command == 'train' and checkpoint is not None:
        return train(args, checkpoint)
    return args.call(args)


if __name__ == '__main__':
    sys.exit(main())
