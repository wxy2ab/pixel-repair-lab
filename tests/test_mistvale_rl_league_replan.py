"""Checks for the player of round 7. No game engine is started.

The commands run with tests/mistvale-rl-league-toy-playouts.mjs, a stand-in worker whose openings and plans have known
chances to win. It chooses with the real scripts/mistvale-rl-league-choice.mjs, and its playouts are judged by the
network that the web game uses. The engine itself is checked by the preflight on the training machine.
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
import mistvale_rl_league_player as player
import mistvale_rl_league_playouts as playouts
import mistvale_rl_league_replan as replan

NODE = shutil.which('node')
TOY = ROOT / 'tests' / 'mistvale-rl-league-toy-playouts.mjs'
WORKERS = ('MISTVALE_PLAYER_WORKER', 'MISTVALE_REPLAN_WORKER')


def node(code, data):
    done = subprocess.run([NODE, '--input-type=module', '-e', code], cwd=ROOT, input=json.dumps(data), text=True,
                          capture_output=True, encoding='utf-8')
    if done.returncode:
        raise AssertionError(done.stderr)
    return json.loads(done.stdout)


class Rules(unittest.TestCase):
    NARROW = """import {readFileSync} from 'node:fs'
        import {narrow} from './scripts/mistvale-rl-league-choice.mjs'
        console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(({chance,hash,options,usual,steps,bonus})=>{
          const plays=[]
          const pick=narrow({options,usual,steps,bonus},(o,d)=>{
            const i=options.indexOf(o)
            plays.push([i,d,'look',chance[i][d],17,hash[i][d],1])
            return {chance:chance[i][d],hash:hash[i][d]}
          })
          return {pick,plays}
        })))"""

    def test_every_pick_can_be_found_again(self):
        """narrow() in JavaScript and in Python, on chances with many ties and twins."""
        rng, cases = np.random.default_rng(3), []
        for k in range(300):
            n = int(rng.integers(1, 9))
            chance = np.round(rng.random((n, 8)), 6) if k % 2 else rng.integers(0, 3, (n, 8)) / 10
            hash_ = [[f'{rng.integers(1 << 30):x}' for _ in range(8)] for _ in range(n)]
            if k % 3 == 0 and n > 3:        # the last option plays the games of the first, another one starts like it
                chance[-1], hash_[-1] = chance[0], list(hash_[0])
                chance[2, :2], hash_[2][:2] = chance[0, :2], hash_[0][:2]
            cases.append(dict(options=[f'o{i}' for i in range(n)], usual=f'o{k % n}', bonus=.03 if k % 5 else 0.,
                              steps=[[[0, 2], [3, 4], [2, 8]], [[0, 1], [4, 8]]][k % 7 == 0],
                              chance=np.asarray(chance).tolist(), hash=hash_))
        for case, row in zip(cases, node(self.NARROW, cases)):
            keys = [(p[0], p[1]) for p in row['plays']]
            self.assertEqual(len(set(keys)), len(keys))
            pick, used = replan.narrow(case['options'], case['usual'], case['steps'], case['bonus'], row['plays'])
            self.assertEqual((pick, used), (row['pick'], row['plays']))
        self.assertGreater(sum(r['pick'] != c['usual'] for c, r in zip(cases, node(self.NARROW, cases))), 100)

    def test_the_new_split_needs_fewer_playouts(self):
        """16 openings without twins: 32, 12 and 12 playouts. Before it were 64 and at least 16. Plans: 10, 6 and 8."""
        chance = lambda n: [[(i * 37 % 100 + d) / 200 for d in range(8)] for i in range(n)]
        hash_ = lambda n: [[f'{i}/{d}' for d in range(8)] for i in range(n)]
        cases = [dict(options=[f'o{i}' for i in range(n)], usual='o0', bonus=0, steps=steps, chance=chance(n),
                      hash=hash_(n)) for n, steps in ((16, replan.PLAN['lean']), (5, replan.PLAN['plans']))]
        rows = node(self.NARROW, cases)
        self.assertEqual([len(r['plays']) for r in rows], [56, 24])
        for case, row in zip(cases, rows):
            self.assertEqual(row['pick'], max(case['options'], key=lambda o: sum(case['chance'][int(o[1:])])))

    def test_the_seats_are_maps_that_nobody_has_looked_at(self):
        plan = replan.PLAN
        states = player.seats(plan)[:replan.COUNTS['trial']]
        maps = {s['j'] for s in states}
        # A map with four players comes back with another seat once all of them have come. So do 60 of the 180.
        self.assertEqual((len({s['name'] for s in states}), len(maps)), (540, 480))
        self.assertEqual({j // 36 for j in maps}, set(range(920, 935)))
        for used in (playouts.CONFIRM, playouts.PLAN['maps'], player.PLAN['maps']):
            self.assertFalse(maps & set(league.ranges(used)))
        for p in (2, 3, 4):
            self.assertLessEqual(abs(sum(2 + s['j'] % 3 == p for s in states) - 60 * p), 1)
        # Every use of dice has streams of its own.
        r = replan.request(plan, states[0], None)
        words = [*r['first'], *r['second'], *r['score'], *(w for x in r['dice'] for w in x),
                 *(w for x in r['worlds'] for y in x for w in y)]
        self.assertEqual((len(words), len(set(words))), (4 + 4 + 8 + 64 + 192,) * 2)

    def test_the_readings_follow_the_lines(self):
        def read(main=(0, -1), lean=(0, -1), played=540):
            stat = lambda diff, low: dict(diff=diff, ci=None if low is None else [low, 2 * diff - low])
            return replan.readings(dict(counts=dict(trial=played), trial=dict(table=dict(all=dict(
                main=stat(*main), lean=stat(*lean))))))
        self.assertEqual(read((.02, .0001))['player'], 'PASS')
        self.assertEqual(read((.02, -.0001))['player'], 'FAIL')
        self.assertEqual(read((.02, None))['player'], 'FAIL')
        self.assertEqual(read(lean=(-.005, -.0149))['lean'], 'PASS')
        self.assertEqual(read(lean=(-.005, -.0151))['lean'], 'FAIL')
        self.assertEqual(read((.02, .01), (0, 0), 485), dict(player='WAIT', lean='WAIT'))
        self.assertEqual(read((.02, .01), (0, 0), 486), dict(player='PASS', lean='PASS'))
        self.assertEqual(replan.readings(dict(counts=dict(trial=0))), {})
        for key, texts in replan.MEANING.items():
            self.assertTrue(all(texts.values()), key)

    def test_the_network_is_the_one_of_the_web_game(self):
        file = league.read_json(replan.NETWORK)
        fields = node("""import {boardFields,seatFields} from './scripts/mistvale-rl-league-ledger.mjs'
            console.log(JSON.stringify({board:boardFields,seat:seatFields}))""", None)
        self.assertEqual((file['board'], file['seat']), (fields['board'], fields['seat']))


class Commands(unittest.TestCase):
    """Every command against the toy. The records of round 6 come from the same toy."""
    COUNT = 60

    @classmethod
    def setUpClass(cls):
        cls.stage = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        cls.keep = league.HOME, league.BANK, player.PLAN, replan.PLAN, replan.COUNTS
        league.HOME, league.BANK = Path(cls.stage.name), Path(cls.stage.name) / 'no-bank'
        # A game of the toy lasts ten rounds or more, so the network has to value every playout.
        player.PLAN = dict(player.PLAN, look=6)
        replan.PLAN = dict(replan.PLAN, look=6, until=11)
        replan.COUNTS = dict(trial=cls.COUNT)
        for name in WORKERS:
            os.environ[name] = json.dumps([NODE, str(TOY)])
        old = league.HOME / 'r6'
        old.mkdir()
        league.write_json(old / 'preflight.json', dict(ok=True, workers=3))
        replan.network(old)
        with contextlib.redirect_stdout(io.StringIO()) as out:
            if player.main(['trial', '--trial', '12']):
                raise AssertionError(out.getvalue())
        (league.HOME / 'confirm.jsonl').unlink()

    @classmethod
    def tearDownClass(cls):
        league.HOME, league.BANK, player.PLAN, replan.PLAN, replan.COUNTS = cls.keep
        for name in (*WORKERS, 'MISTVALE_TOY'):
            os.environ.pop(name, None)
        cls.stage.cleanup()

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        league.HOME = Path(self.folder.name)
        shutil.copytree(Path(self.stage.name) / 'r6', league.HOME / 'r6')
        self.run_ = league.HOME / 'r7'

    def tearDown(self):
        self.folder.cleanup()

    def call(self, *argv, toy=None):
        os.environ['MISTVALE_TOY'] = json.dumps(toy or {})
        with contextlib.redirect_stdout(io.StringIO()) as out, contextlib.redirect_stderr(io.StringIO()):
            code = replan.main([str(a) for a in argv])
        return code, out.getvalue()

    def ready(self, **toy):
        code, text = self.call('preflight', toy=toy)
        self.assertEqual(code, 0, text)

    def test_all_steps_find_a_real_gain(self):
        code, text = self.call('all')
        self.assertEqual((code, 'no preflight yet' in text, (self.run_ / 'trial.jsonl').exists()), (1, True, False))
        self.ready()
        out = league.read_json(self.run_ / 'preflight.json')
        self.assertEqual((len(out['checks']), out['workers'], out['pace']), (5, 3, 1))
        code, text = self.call('all', toy=dict(noise=.3))
        self.assertEqual(code, 0, text)
        out = league.read_json(self.run_ / 'summary.json')
        self.assertEqual(out['readings']['player'], 'PASS')
        t = out['trial']
        row, plans = t['table']['all'], t['plans']
        self.assertGreater(row['main']['diff'], .05)
        self.assertAlmostEqual(row['main']['diff'], row['lean']['diff'] + row['change']['diff'])
        self.assertAlmostEqual(row['base']['diff'], row['main']['diff'] + row['present']['diff'])
        seats = lambda *names: sum(r['seats'] for name, r in t['table'].items() if any(n in name for n in names))
        for names in (['players'], ['fog'], ['eliminate/limited', 'leaders/open'], ['opening: ']):
            self.assertEqual(seats(*names), 60, names)
        # Dice change the boards here, so the shorter thinking does not always end with the same opening.
        self.assertTrue(.6 < t['same'] < 1)
        self.assertEqual((t['checks']['rows'], t['checks']['picks']), (60, 0))
        self.assertLess(t['checks']['chances'], 1e-4)
        # What the plans say adds up: the games with another plan are the only ones that differ from `lean`.
        dice = 60 * 8
        for part in ('usual', 'pick', 'lead'):
            self.assertEqual(sum(x['games'] for x in plans[part].values()), round(plans['changed'] * dice))
        self.assertTrue(.5 < plans['decided'] < .9 and plans['changed'] < plans['decided'])
        self.assertTrue(1 < plans['different'] < 2.5 and plans['rehearsed'] == 1 and not plans['errors'])
        self.assertGreater(plans['lead']['above 20']['gain']['diff'], .1)
        self.assertGreater(t['cost']['deep']['playouts'], t['cost']['lean']['playouts'] * 1.3)
        self.assertLessEqual(t['cost']['plan']['playouts'], 22)
        text = (self.run_ / 'report.md').read_text(encoding='utf8')
        for part in ('**PASS**', '## The change of plan', 'instead of', '## Costs and checks', 'eliminate/limited'):
            self.assertIn(part, text)
        # One look at the new maps, however often the command is repeated, and nothing is played twice.
        before = (self.run_ / 'trial.jsonl').read_bytes()
        code, text = self.call('trial')
        self.assertEqual((code, 'every state has been played' in text), (0, True))
        self.assertEqual((self.run_ / 'trial.jsonl').read_bytes(), before)
        ledger = league.read_rows(league.HOME / 'confirm.jsonl')
        self.assertEqual([(r['run'], r['maps'], r['v1312']['n']) for r in ledger], [('r7', '33120-33659', dice)])
        self.assertAlmostEqual(ledger[0]['v1312']['diff'], row['base']['diff'])
        with zipfile.ZipFile(next(self.run_.glob('round7-r7-*.zip'))) as z:
            names = z.namelist()
            self.assertEqual(sum(n.startswith('boards/') for n in names), 60 * 3)
            for name in ('environment.json', 'code.diff', 'plan.json', 'fields.json', 'preflight.json', 'value.json',
                         'networks/all.json', 'trial.jsonl', 'summary.json', 'report.md', 'log.txt',
                         'confirm-ledger.jsonl'):
                self.assertIn(name, names)
            files = json.loads(z.read('environment.json'))['files']
            for name in ('replan.mjs', 'replan-worker.mjs'):
                self.assertIn('scripts/mistvale-rl-league-' + name, files)

    def test_equal_options_show_no_gain(self):
        self.ready()
        self.assertEqual(self.call('trial', '--trial', 120, toy=dict(spread=0, clear=0, noise=.5))[0], 0)
        t = replan.summarize(self.run_)['trial']
        self.assertGreater(t['plans']['changed'], .2)
        self.assertLess(t['same'], 1)
        for k in ('main', 'lean', 'change', 'base', 'present'):
            self.assertLess(abs(t['table']['all'][k]['diff']), 3.2 * t['table']['all'][k]['se'])

    def test_the_real_games_are_read_under_the_right_name(self):
        row = dict(score=[1, 2, 3], picks=dict(wide='late'), opening='raid', replan=[0, 1, None],
                   replans=[dict(usual='levy', pick='guard'), dict(usual='levy', pick='levy')],
                   arms=['base', 'late', 'raid', 'raid>guard'],
                   played=[[0, 0, '', 1], [1, 0, '', 0], [2, 0, '', 0], [3, 0, '', 1],
                           [0, 1, '', 0], [1, 1, '', 1], [2, 1, '', 0], [0, 2, '', 0], [1, 2, '', 0], [2, 2, '', 1]])
        self.assertEqual(replan.games(row), [dict(base=1, deep=0, lean=0, new=1), dict(base=0, deep=1, lean=0, new=0),
                                             dict(base=0, deep=0, lean=1, new=1)])
        self.assertEqual([replan.kind(o) for o in ('old/v13', 'plan/levy', 'guild+line', 'base')],
                         ['an older AI until round 11', 'a plan for round 5', 'a pair of routes',
                          'a route of the archive'])

    def test_a_run_goes_on_where_it_was_stopped(self):
        self.ready()
        shutil.copytree(self.run_, league.HOME / 'whole')
        self.assertEqual(self.call('trial', '--run', 'whole', '--trial', 12)[0], 0)
        # Nobody else may look at these maps.
        with self.assertRaisesRegex(ValueError, 'Run whole has looked at some of the maps 33120-33659 before'):
            self.call('trial', '--trial', 12)
        (league.HOME / 'confirm.jsonl').unlink()
        code, text = self.call('trial', '--trial', 12, '--hours', 1e-4, toy=dict(slow=150))
        self.assertEqual((code, 'stopped with' in text), (0, True))
        self.assertLess(len(player.rows_of(self.run_, 'trial')), 12)
        self.assertEqual(self.call('trial', '--trial', 12)[0], 0)
        rows = [player.rows_of(league.HOME / run, 'trial') for run in ('whole', 'r7')]
        self.assertEqual(sorted(rows[0]), sorted(rows[1]))
        for name, row in rows[0].items():
            for k in ('thought', 'played', 'replans', 'opening', 'picks'):
                self.assertEqual(row[k], rows[1][name][k])

    def test_a_seat_that_fails_and_wrong_picks_are_reported(self):
        self.ready()
        bad = player.seats(replan.PLAN)[3]['name']
        code, text = self.call('trial', '--trial', 8, toy=dict(fail=bad))
        self.assertEqual((code, len(player.rows_of(self.run_, 'trial'))), (1, 7))
        self.assertIn('This seat always fails', text)
        self.assertEqual(replan.summarize(self.run_)['readings'], dict(player='WAIT', lean='WAIT'))
        self.assertEqual(self.call('trial', '--trial', 8)[0], 0)
        self.assertEqual([r['v1312']['n'] for r in league.read_rows(league.HOME / 'confirm.jsonl')], [56, 64])
        plan, rows = league.read_json(self.run_ / 'plan.json'), league.read_rows(self.run_ / 'trial.jsonl')
        k = next(i for i, r in enumerate(rows) if r['replans'])
        def noticed(spoil):
            row = copy.deepcopy(rows[k])
            spoil(row)
            return replan.decide(plan, row) != replan.chosen(row)
        other = lambda names, name: next(o for o in names if o != name)
        self.assertFalse(noticed(lambda r: None))
        self.assertTrue(noticed(lambda r: r.update(opening=other(r['options'], r['opening']))))
        self.assertTrue(noticed(lambda r: r['picks'].update(wide=other(r['options'], r['picks']['wide']))))
        self.assertTrue(noticed(lambda r: r['replans'][0].update(
            pick=other(r['replans'][0]['plans'], r['replans'][0]['pick']))))
        self.assertTrue(noticed(lambda r: r['replans'][0]['plays'].pop()))
        # A seat that could not imagine its boards has kept its plan.
        r = copy.deepcopy(rows[k])
        r['replans'][0].update(error='no board', pick=r['replans'][0]['usual'], plays=[])
        self.assertEqual(replan.decide(plan, r), replan.chosen(r))
        rows[k]['replans'][0]['pick'] = other(rows[k]['replans'][0]['plans'], rows[k]['replans'][0]['pick'])
        (self.run_ / 'trial.jsonl').write_text('\n'.join(map(json.dumps, rows)) + '\n', encoding='utf8')
        code, text = self.call('trial', '--trial', 8)
        self.assertEqual((code, '1 rows hold other picks' in text), (1, True))

    def test_the_preflight_stops_on_other_games_and_on_a_board_that_knows_too_much(self):
        def failed(run, **toy):
            self.assertEqual(self.call('preflight', '--run', run, toy=toy)[0], 1)
            self.assertEqual(self.call('all', '--run', run)[0], 1)
            return [c['name'] for c in league.read_json(league.HOME / run / 'preflight.json')['checks'] if not c['ok']]
        self.assertEqual(failed('other', wrong=True), ['the worker plays the games and the playouts of round 6',
                                                       'a seat that keeps its plan plays the same game'])
        self.assertEqual(failed('leaky', leaky=True), ['a guessed board does not depend on what is hidden'])
        path = league.HOME / 'r6' / 'networks' / 'all.json'
        league.write_json(path, dict(league.read_json(path), made='elsewhere'))
        self.assertEqual(failed('foreign'), ['the records and the network of round 6 are there'])
        # Without the records of round 6 there is nothing to compare with.
        self.assertEqual(self.call('preflight', '--run', 'alone', '--source', 'nowhere')[0], 1)
        checks = league.read_json(league.HOME / 'alone' / 'preflight.json')['checks']
        self.assertEqual([c['ok'] for c in checks], [False] * 5)

    def test_a_run_keeps_its_plan(self):
        with self.assertRaisesRegex(ValueError, 'nothing was trained on'):
            self.call('trial', '--maps', '36-40')
        self.ready()
        with self.assertRaisesRegex(ValueError, 'another maps'):
            self.call('trial', '--maps', '33120-33131')
        # A changed network is refused.
        player.LOADED.clear()
        path = self.run_ / 'networks' / 'all.json'
        path.write_text(path.read_text(encoding='utf8') + '\n', encoding='utf8')
        with self.assertRaisesRegex(ValueError, 'is not the network that this run has trained'):
            self.call('trial', '--trial', 1)


if __name__ == '__main__':
    unittest.main()
