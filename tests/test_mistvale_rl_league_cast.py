"""Checks for round 8, in which the rivals are no longer v13.12. No game engine is started.

The commands run with tests/mistvale-rl-league-toy-playouts.mjs, a stand-in worker whose openings have known chances to
win. How much such a chance depends on the rivals can be set. The engine itself is checked by the preflight on the
training machine.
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
import mistvale_rl_league_cast as cast
import mistvale_rl_league_player as player
import mistvale_rl_league_playouts as playouts
import mistvale_rl_league_replan as replan

NODE = shutil.which('node')
TOY = ROOT / 'tests' / 'mistvale-rl-league-toy-playouts.mjs'
WORKERS = ('MISTVALE_REPLAN_WORKER', 'MISTVALE_CAST_WORKER')
# Stands in for scripts/mistvale-rl-league-cast-maps.mjs.
PAGES = """for(const page of process.argv.slice(1).map(Number))console.log(JSON.stringify(Array.from({length:36},(_,k)=>{
  const j=36*page+k,players=2+k%3
  return {i:468000+j,index:13000+page,players,seats:[...Array(players).keys()],config:{seed:7*j+1,sides:players},
    terrain:'terrain of '+j}})))"""


def node(code, data):
    done = subprocess.run([NODE, '--input-type=module', '-e', code], cwd=ROOT, input=json.dumps(data), text=True,
                          capture_output=True, encoding='utf-8')
    if done.returncode:
        raise AssertionError(done.stderr)
    return json.loads(done.stdout)


class Rules(unittest.TestCase):
    def setUp(self):
        self.maps = {j: dict(players=2 + j % 3, seats=list(range(2 + j % 3))) for j in league.ranges(cast.PLAN['maps'])}

    def test_the_driver_draws_the_rivals_that_the_worker_draws(self):
        rng, cases = np.random.default_rng(4), []
        for k in range(400):
            n = int(rng.integers(8, 18))
            cases.append([[f'o{i}' for i in range(n)], [int(x) for x in rng.integers(0, 1 << 32, 8)]])
        cases += [[list('abcdefgh'), [0] * 8], [list('abcdefgh'), [(1 << 32) - 1] * 8]]
        drawn = node("""import {readFileSync} from 'node:fs'
            import {draw} from './scripts/mistvale-rl-league-choice.mjs'
            console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(([menu,words])=>draw(menu,words))))""",
                     cases)
        self.assertEqual(drawn, [cast.draw(menu, words) for menu, words in cases])
        self.assertTrue(all(len(set(d)) == 8 for d in drawn))
        self.assertEqual(drawn[-2:], [list('abcdefgh'), list('hgfedcba')])
        # Every opening comes up about as often as the others, also under the first stream.
        first = [d[0] for (menu, _), d in zip(cases, drawn) if len(menu) < 12]
        self.assertLess(max(first.count(o) for o in set(first)), 3 * len(first) / 8)
        with self.assertRaisesRegex(AssertionError, 'More dice streams than openings'):
            node("""import {draw} from './scripts/mistvale-rl-league-choice.mjs'
                draw(['a'],[1,2])""", None)

    def test_the_seats_are_maps_that_nobody_has_looked_at(self):
        plan, numbers = cast.PLAN, cast.order(cast.PLAN, self.maps)
        self.assertEqual((len(numbers), len(set(numbers)), cast.MAPS), (180,) * 3)
        self.assertEqual({j // 36 for j in numbers}, set(range(935, 940)))
        for used in (playouts.CONFIRM, playouts.PLAN['maps'], player.PLAN['maps'], replan.PLAN['maps']):
            self.assertFalse(set(numbers) & set(league.ranges(used)))
        self.assertGreaterEqual(min(numbers), league.CONFIRM_FROM)
        # Any first part of the order has as many maps for two as for four.
        for n in (3, 30, 90):
            self.assertEqual([sum(j % 3 == p for j in numbers[:n]) for p in range(3)], [n // 3] * 3)
        states = cast.thinkers(self.maps, numbers)
        self.assertEqual((len(states), len({s['name'] for s in states})), (540 * 2,) * 2)
        self.assertEqual(len(cast.deals(plan, numbers)), 540)
        # Both ways of a seat see the same dice. Everything else is drawn anew.
        lean, mix = (cast.thinking(plan, s, None) for s in states[:2])
        self.assertEqual((lean['target'], mix['target'], 'words' in lean), ('lean', 'mix', False))
        self.assertEqual((lean['streams'], len(mix['words'])), (mix['streams'], self.maps[lean['j']]['players']))
        other = cast.thinking(plan, states[3], None)
        words = [*mix['streams'], *(w for x in mix['words'] for w in x), *other['streams'],
                 *(w for x in other['words'] for w in x), *player.words(plan, str(lean['j']), 'score', 3)]
        self.assertEqual(len(set(words)), len(words))

    def thoughts(self, j, lean, mix, options=('base', 'a', 'b', 'plan/levy')):
        return {f'{j}-{k}-{way}': dict(pick=pick, options=list(options))
                for way, picks in (('lean', lean), ('mix', mix)) for k, pick in enumerate(picks)}

    def test_every_seat_meets_all_kinds_of_rivals(self):
        plan, j = cast.PLAN, 33661
        asked = cast.tables(plan, self.thoughts(j, ['a', 'base', 'b'], ['a', 'b', 'base']), j, 3)
        rivals = cast.rivals(plan, j, 3, ['base', 'a', 'b', 'plan/levy'])
        # Every player of every seat has one game against every kind of rivals.
        asks = [(k, *ask) for seats in asked.values() for k, x in seats.items() for ask in x]
        self.assertEqual((len(asks), len(set(asks))), (3 * 4 * 3,) * 2)
        where = {ask: cast_ for cast_, seats in asked.items() for k, x in seats.items() for ask in
                 [(k, *a) for a in x]}
        self.assertEqual({where[k, 'plain', 'base'] for k in range(3)}, {('base',) * 3})
        self.assertEqual({where[k, 'thinkers', 'lean'] for k in range(3)}, {('a', 'base', 'b')})
        self.assertEqual(where[2, 'plain', 'lean'], ('base', 'base', 'b'))
        self.assertEqual(where[2, 'thinkers', 'mix'], ('a', 'base', 'base'))
        self.assertEqual(where[1, 'thinkers', 'mix'], ('a', 'b', 'b'))
        for pool in ('strangers', 'outsiders'):
            s = rivals[pool]
            self.assertEqual(where[0, pool, 'base'], ('base', s[1], s[2]))
            self.assertEqual(where[1, pool, 'mix'], (s[0], 'b', s[2]))
        # Nobody plays the same game twice. One that several seats ask for has to go on to its end.
        seating = cast.seating(asked)
        self.assertEqual(len({tuple(c) for _, *c in seating}), len(seating))
        self.assertLess(len(seating), 36)
        for seat, *c in seating:
            self.assertEqual(seat, -1 if len(asked[tuple(c)]) > 1 else next(iter(asked[tuple(c)])))
        self.assertIn([-1, 'base', 'base', 'base'], seating)
        self.assertIn([1, 'base', 'b', 'base'], seating)

    def test_the_rivals_are_strangers(self):
        options = ['base', 'early', 'late', 'plan/levy', 'old/v13']
        seen = [cast.rivals(cast.PLAN, j, 2 + j % 3, options) for j in self.maps]
        for pool, menu in (('strangers', options[1:]), ('outsiders', cast.OUTSIDERS)):
            drawn = [o for r in seen for o in r[pool]]
            self.assertEqual((len(drawn), set(drawn)), (540, set(menu)))
            self.assertLess(max(map(drawn.count, menu)), 1.4 * 540 / len(menu))
        # Nothing that a seat can imagine is among the outsiders.
        everything = node("""import {wider} from './scripts/mistvale-rl-league-choice.mjs'
            console.log(JSON.stringify(wider('eliminate/limited/2')))""", None)
        self.assertFalse(set(cast.OUTSIDERS) & set(everything))

    def test_the_readings_follow_the_lines(self):
        def read(main=(0, -1), lean=((.1, .01),) * 3, played=180):
            stat = lambda diff, low: dict(diff=diff, ci=None if low is None else [low, 2 * diff - low])
            rows = {p: dict(lean=stat(*x), main=stat(0, -1)) for p, x in zip(cast.OTHERS, lean)}
            return cast.readings(dict(counts=dict(maps=played), rivals=dict(
                rows, plain=dict(lean=stat(0, -1), main=stat(0, -1)), others=dict(main=stat(*main), lean=stat(0, -1)))))
        self.assertEqual(read((.02, .0001)), dict(mix='PASS', holds='PASS'))
        self.assertEqual(read((.02, -.0001))['mix'], 'FAIL')
        self.assertEqual(read((.02, None))['mix'], 'FAIL')
        self.assertEqual(read(lean=((.1, .01), (.1, .01), (.1, -.0001)))['holds'], 'FAIL')
        self.assertEqual(read((.02, .01), played=161), dict(mix='WAIT', holds='WAIT'))
        self.assertEqual(read((.02, .01), played=162), dict(mix='PASS', holds='PASS'))
        self.assertEqual(cast.readings(dict(counts=dict(maps=0))), {})
        for key, texts in cast.MEANING.items():
            self.assertTrue(all(texts.values()), key)


class Commands(unittest.TestCase):
    """Every command against the toy. The records of round 7 come from the same toy."""
    @classmethod
    def setUpClass(cls):
        cls.stage = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        cls.keep = league.HOME, league.BANK, replan.PLAN, cast.PLAN
        os.environ['MISTVALE_CAST_MAPS'] = json.dumps([NODE, '--input-type=module', '-e', PAGES])
        for name in WORKERS:
            os.environ[name] = json.dumps([NODE, str(TOY)])
        league.HOME, league.BANK = Path(cls.stage.name), Path(cls.stage.name) / 'no-bank'
        # A game of the toy lasts ten rounds or more, so the network has to value every playout.
        replan.PLAN = dict(replan.PLAN, look=6, until=11)
        maps = cast.compute(range(935, 940))
        cast.PLAN = dict(cast.PLAN, look=6, stamp=cast.stamp(maps))
        old = league.HOME / 'r7'
        old.mkdir()
        league.write_json(old / 'preflight.json', dict(ok=True, workers=3))
        with contextlib.redirect_stdout(io.StringIO()) as out:
            if replan.main(['trial', '--trial', '12']):
                raise AssertionError(out.getvalue())
        (league.HOME / 'confirm.jsonl').unlink()
        # Two pages of the bank, with one more field than the records have.
        (league.HOME / 'bank').mkdir()
        cls.pages = cast.compute([920, 934])
        for page in (920, 934):
            league.write_json(league.HOME / 'bank' / f'page-{page}.json', dict(key='sum', manifest=dict(maps=[
                dict(m, note=j) for j, m in cls.pages.items() if j // 36 == page])))

    @classmethod
    def tearDownClass(cls):
        league.HOME, league.BANK, replan.PLAN, cast.PLAN = cls.keep
        for name in (*WORKERS, 'MISTVALE_CAST_MAPS', 'MISTVALE_TOY'):
            os.environ.pop(name, None)
        cls.stage.cleanup()

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        league.HOME = Path(self.folder.name)
        league.BANK = league.HOME / 'bank'
        for name in ('r7', 'bank'):
            shutil.copytree(Path(self.stage.name) / name, league.HOME / name)
        self.run_ = league.HOME / 'r8'

    def tearDown(self):
        self.folder.cleanup()

    def call(self, *argv, toy=None):
        os.environ['MISTVALE_TOY'] = json.dumps(toy or {})
        with contextlib.redirect_stdout(io.StringIO()) as out, contextlib.redirect_stderr(io.StringIO()):
            code = cast.main([str(a) for a in argv])
        return code, out.getvalue()

    def ready(self, **toy):
        code, text = self.call('preflight', toy=toy)
        self.assertEqual(code, 0, text)

    def rows(self, kind, run='r8'):
        return player.rows_of(league.HOME / run, kind)

    def test_all_steps_find_out_that_the_rivals_matter(self):
        code, text = self.call('all')
        self.assertEqual((code, 'no preflight yet' in text, (self.run_ / 'think.jsonl').exists()), (1, True, False))
        self.ready()
        out = league.read_json(self.run_ / 'preflight.json')
        self.assertEqual((len(out['checks']), out['workers'], out['pace']), (6, 3, 1))
        # Most of what an opening is worth against v13.12 is worth nothing against others.
        code, text = self.call('all', toy=dict(style=.9))
        self.assertEqual(code, 0, text)
        out = league.read_json(self.run_ / 'summary.json')
        self.assertEqual((out['readings']['mix'], out['counts']), ('PASS', dict(seats=540, maps=180)))
        rows = out['rivals']
        self.assertGreater(rows['others']['main']['diff'], .05)
        self.assertGreater(rows['plain']['lean']['diff'], rows['plain']['mix']['diff'] + .05)
        self.assertLess(rows['others']['kept']['lean']['ratio'], .6)
        self.assertAlmostEqual(rows['plain']['kept']['lean']['ratio'], 1)
        for row in (*rows.values(), *out['parts'].values()):
            self.assertAlmostEqual(row['mix']['diff'], row['lean']['diff'] + row['main']['diff'])
        for k in ('lean', 'mix', 'main'):
            self.assertAlmostEqual(rows['others'][k]['diff'], np.mean([rows[p][k]['diff'] for p in cast.OTHERS]))
        # Among equals somebody wins every game: three dice, 180 maps, 540 seats.
        self.assertAlmostEqual(rows['plain']['rates']['base'], 1 / 3)
        self.assertAlmostEqual(rows['thinkers']['rates']['lean'], 1 / 3)
        seats = lambda *names: sum(r['seats'] for name, r in out['parts'].items() if any(n in name for n in names))
        for names in (['players'], ['fog'], ['eliminate/limited', 'leaders/open']):
            self.assertEqual(seats(*names), 540, names)
        self.assertEqual([sum(x.values()) for x in out['kinds'].values()], [540, 540])
        self.assertEqual(out['checks'], dict(seats=1080, picks=0, deals=540, tables=0))
        self.assertEqual(out['games']['games'], sum(len(r['rows']) for r in self.rows('games').values()))
        # 2 + 10 games for every seat and set of dice at most. Equal picks and equal tables save some.
        self.assertTrue(3 * (180 * 2 + 540 * 10) * .6 < out['games']['games'] < 3 * (180 * 2 + 540 * 10))
        self.assertTrue(40 < out['cost']['lean']['playouts'] <= 56)
        text = (self.run_ / 'report.md').read_text(encoding='utf8')
        for part in ('**PASS**', '| outsiders |', '## The last three kinds', '## Costs and checks', 'eliminate/limited'):
            self.assertIn(part, text)
        # One look at the new maps, however often the commands are repeated, and nothing is played twice.
        before = [(self.run_ / f'{k}.jsonl').read_bytes() for k in ('think', 'games')]
        for step in ('think', 'games'):
            code, text = self.call(step)
            self.assertEqual((code, 'every state has been played' in text), (0, True))
        self.assertEqual([(self.run_ / f'{k}.jsonl').read_bytes() for k in ('think', 'games')], before)
        ledger = league.read_rows(league.HOME / 'confirm.jsonl')
        self.assertEqual([(r['run'], r['maps'], r['v1312']['n']) for r in ledger],
                         [('r8', '33660-33839', 0), ('r8', '33660-33839', 1620)])
        self.assertAlmostEqual(ledger[1]['v1312']['diff'], rows['plain']['lean']['diff'])
        with zipfile.ZipFile(next(self.run_.glob('round8-r8-*.zip'))) as z:
            names = z.namelist()
            for name in ('environment.json', 'code.diff', 'plan.json', 'maps.json', 'preflight.json', 'value.json',
                         'networks/all.json', 'think.jsonl', 'games.jsonl', 'summary.json', 'report.md', 'log.txt',
                         'confirm-ledger.jsonl'):
                self.assertIn(name, names)
            files = json.loads(z.read('environment.json'))['files']
            for name in ('cast-worker.mjs', 'cast-maps.mjs'):
                self.assertIn('scripts/mistvale-rl-league-' + name, files)

    def test_rivals_that_do_not_matter_show_no_gain_of_imagining_them(self):
        self.ready()
        self.assertEqual(self.call('think', '--count', 90)[0], 0)
        self.assertEqual(self.call('games', '--count', 90)[0], 0)
        rows = cast.summarize(self.run_)['rivals']
        self.assertLess(abs(rows['others']['main']['diff']), 3.2 * rows['others']['main']['se'] + 1e-9)
        for pool in cast.OTHERS:
            self.assertGreater(rows[pool]['lean']['ci'][0], 0)
        self.assertTrue(.7 < rows['others']['kept']['lean']['ratio'] < 1.4)

    def test_equal_openings_show_no_gain(self):
        self.ready()
        toy = dict(spread=0, clear=0, noise=.5)
        for step in ('think', 'games'):
            self.assertEqual(self.call(step, '--count', 90, toy=toy)[0], 0)
        out = cast.summarize(self.run_)
        self.assertLess(out['same'], .8)
        for name, row in out['rivals'].items():
            self.assertLess(abs(row['main']['diff']), 3.2 * row['main']['se'], name)

    def test_a_run_goes_on_where_it_was_stopped(self):
        self.ready()
        shutil.copytree(self.run_, league.HOME / 'whole')
        for step in ('think', 'games'):
            self.assertEqual(self.call(step, '--run', 'whole', '--count', 6)[0], 0)
        # Nobody else may look at these maps.
        with self.assertRaisesRegex(ValueError, 'Run whole has looked at some of the maps 33660-33839 before'):
            self.call('think', '--count', 6)
        (league.HOME / 'confirm.jsonl').unlink()
        # No map can be played before all of its seats have chosen.
        code, text = self.call('games', '--count', 6)
        self.assertEqual((code, 'on 0 of 6 maps' in text), (1, True))
        code, text = self.call('think', '--count', 6, '--hours', 2e-4, toy=dict(slow=150))
        self.assertEqual((code, 'stopped with' in text), (0, True))
        self.assertTrue(0 < len(self.rows('think')) < 36)
        self.assertEqual(self.call('games', '--count', 6)[0] in (0, 1), True)
        for step in ('think', 'games'):
            self.assertEqual(self.call(step, '--count', 6)[0], 0)
        for kind, count, keys in (('think', 36, ('pick', 'plays', 'casts')), ('games', 18, ('tables', 'rows', 'salt'))):
            rows = [self.rows(kind, run) for run in ('whole', 'r8')]
            self.assertEqual((len(rows[0]), sorted(rows[0])), (count, sorted(rows[1])))
            for name, row in rows[0].items():
                self.assertEqual([row[k] for k in keys], [rows[1][name][k] for k in keys])

    def test_a_seat_that_fails_leaves_out_its_map_only(self):
        self.ready()
        maps = cast.new_maps(self.run_, cast.PLAN)
        bad = cast.order(cast.PLAN, maps)[1]
        code, text = self.call('think', '--count', 6, toy=dict(fail=f'{bad}-0-mix'))
        self.assertEqual((code, len(self.rows('think')), 'This seat always fails' in text), (1, 35, True))
        code, text = self.call('games', '--count', 6, toy=dict(fail=f'{bad}-0-mix'))
        self.assertEqual((code, len(self.rows('games')), 'on 5 of 6 maps' in text), (0, 15, True))
        out = cast.summarize(self.run_)
        self.assertEqual((out['counts']['maps'], out['readings']), (5, dict(mix='WAIT', holds='WAIT')))
        # A map without one of its deals does not count either.
        self.assertEqual(self.call('think', '--count', 6)[0], 0)
        self.assertEqual(self.call('games', '--count', 6, toy=dict(fail=f'{bad}-dice-2'))[0], 1)
        self.assertEqual((len(self.rows('games')), cast.summarize(self.run_)['counts']['maps']), (17, 5))
        self.assertEqual(self.call('games', '--count', 6)[0], 0)
        self.assertEqual(cast.summarize(self.run_)['counts']['maps'], 6)
        ledger = [r['v1312']['n'] for r in league.read_rows(league.HOME / 'confirm.jsonl')]
        self.assertEqual((ledger[0], ledger[-1]), (0, 18 * 3))

    def test_picks_and_games_that_do_not_belong_together_are_reported(self):
        self.ready()
        for step in ('think', 'games'):
            self.assertEqual(self.call(step, '--count', 3)[0], 0)
        plan = league.read_json(self.run_ / 'plan.json')
        rows = league.read_rows(self.run_ / 'think.jsonl')
        mix = next(r for r in rows if r['target'] == 'mix')
        other = lambda names, name: next(o for o in names if o != name)
        def noticed(spoil, row=mix):
            row = copy.deepcopy(row)
            spoil(row)
            return not cast.sound(plan, row)
        self.assertFalse(noticed(lambda r: None))
        self.assertTrue(noticed(lambda r: r.update(pick=other(r['options'], r['pick']))))
        self.assertTrue(noticed(lambda r: r['plays'].pop()))
        self.assertTrue(noticed(lambda r: r['plays'].append([0, 7, 'end', 1, 9, 'more', 1])))
        self.assertTrue(noticed(lambda r: r['casts'].reverse()))
        self.assertTrue(noticed(lambda r: r.update(casts=None)))
        # An opening that nobody has taken on this seat, so that it needs games which have not been played.
        k, lean = rows.index(mix), self.rows('think')[mix['name'].replace('mix', 'lean')]
        rows[k] = dict(mix, pick=next(o for o in mix['options'] if o not in ('base', mix['pick'], lean['pick'])))
        (self.run_ / 'think.jsonl').write_text('\n'.join(map(json.dumps, rows)) + '\n', encoding='utf8')
        code, text = self.call('think', '--count', 3)
        self.assertEqual((code, '1 rows hold other picks' in text), (1, True))
        code, text = self.call('games', '--count', 3)
        self.assertEqual((code, '3 rows hold other games' in text), (1, True))
        self.assertEqual({k: v for k, v in cast.summarize(self.run_)['checks'].items() if k in ('picks', 'tables')},
                         dict(picks=1, tables=3))

    def failed(self, run, *argv, **toy):
        self.assertEqual(self.call('preflight', '--run', run, *argv, toy=toy)[0], 1)
        self.assertEqual(self.call('all', '--run', run)[0], 1)
        return [c['name'] for c in league.read_json(league.HOME / run / 'preflight.json')['checks'] if not c['ok']]

    def test_the_preflight_stops_on_other_games_and_on_other_maps(self):
        self.assertEqual(self.failed('other', wrong=True), ['the worker thinks and plays as in round 7'])
        self.assertEqual(self.failed('moody', moody=True), ['rivals that are cast as v13.12 change nothing'])
        self.assertIn('every outsider can play, and not as v13.12 does', self.failed('lost', fail='ever/v132'))
        maps = 'the maps are those of the reviewer, and nobody has used them'
        page = league.BANK / 'page-934.json'
        data = league.read_json(page)
        # A page of the bank with another terrain than this machine computes.
        league.write_json(page, dict(data, manifest=dict(maps=[dict(data['manifest']['maps'][0], terrain='sea'),
                                                               *data['manifest']['maps'][1:]])))
        self.assertEqual(self.failed('sea'), [maps])
        # One of the new maps under an old number, then the new page itself, which somebody may have registered.
        new = cast.compute([937])
        league.write_json(page, dict(manifest=dict(maps=[*data['manifest']['maps'][1:],
                                                         dict(new[33732], i=data['manifest']['maps'][0]['i'])])))
        self.assertEqual(self.failed('again'), [maps])
        league.write_json(page, data)
        league.write_json(league.BANK / 'page-937.json', dict(manifest=dict(maps=list(new.values()))))
        self.ready()
        # Without the records of round 7 there is nothing to compare with.
        checks = self.failed('alone', '--source', 'nowhere')
        self.assertEqual(len(checks), 6)

    def test_a_run_keeps_its_plan_and_its_maps(self):
        self.ready()
        with self.assertRaisesRegex(ValueError, 'another source'):
            self.call('think', '--source', 'r6')
        path = self.run_ / 'maps.json'
        maps = league.read_json(path)
        maps['33700']['config']['seed'] += 1
        league.write_json(path, maps)
        with self.assertRaisesRegex(RuntimeError, 'other maps than the reviewer has computed'):
            self.call('think', '--count', 1)
        plan = league.read_json(self.run_ / 'plan.json')
        with self.assertRaisesRegex(ValueError, 'nothing was trained on'):
            cast.new_maps(self.run_, dict(plan, maps='36-40'))


if __name__ == '__main__':
    unittest.main()
