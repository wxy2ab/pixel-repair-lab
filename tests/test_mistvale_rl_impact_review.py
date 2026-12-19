"""Public-only synthetic Watchtower opportunities and map-paired scoring."""
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import mistvale_rl_impact_review as review


def option(kill, dealt):
    return dict(kill=kill, dealt=dealt, pressure=0, ownLord=0, lord=0, commander=0,
                healer=0, hero=0, ranged=1, role='bow', taken=0, loss=0, threat=0)


class ImpactReview(unittest.TestCase):
    def test_style_thresholds_aliases_and_unmeasured_candidates(self):
        net = dict(terminal=[0.] * 26, exchange=[0.] * 26)
        net['terminal'][11] = net['exchange'][0] = 1.
        def view(a, b, picks):
            # Last attack scores highest but was never proposed by either style.
            return dict(n=3, event=dict(round=4, index=0, options=[option(0, 0), a, b, option(1, 30)],
                                        picks=dict(zip(review.STYLES, picks))))
        views = [view(option(.3, 2), option(.1, 9), [1, 2]),
                 view(option(.01, 4.5), option(.2, 7), [1, -1]),
                 view(option(.3, 9), option(.5, 9), [1, 1]),
                 view(option(0., 0), option(0., 0), [1, 2])]
        scores, peak = review.infer({'synthetic': net}, views)
        self.assertLess(peak, 1e-12)
        rules = [s['synthetic']['routes'] for s in scores]
        self.assertEqual(rules[0], dict(terminal='trade', margin='trade', exchange='protect', joint='protect'))
        self.assertEqual(rules[1], dict(terminal='trade', margin='shoal', exchange='shoal', joint='shoal'))
        self.assertEqual(len(scores[2]['synthetic']['deltas']), 1)
        self.assertEqual(set(rules[2].values()), {'trade'})
        self.assertEqual(set(rules[3].values()), {'shoal'})

    def test_public_pass_can_finish_without_any_terminal_json(self):
        first = dict(round=9, index=0, options=[option(0, 0), option(.5, 10)],
                     picks=dict(trade=1, protect=-1))
        row = dict(i=1, seat=0, terrain='a'*64, players=2, arm='base', empty=False,
                   remnant=False, first=first, prefix='prior')
        text = json.dumps([row], separators=(',', ':'))[:-2] + ',"results":'
        with self.assertRaises(json.JSONDecodeError):
            json.loads(text)
        [(tag, event)] = list(review.public_page(text))
        self.assertEqual(event, first)
        self.assertEqual(set(tag), {'i', 'n', 'terrain', 'seat'})
        first['options'][0].update(full='private', win=True, attack=1)
        public = review.projection(first, 2)
        self.assertEqual(set(public['event']['options'][0]), set(review.FIELDS))

    def test_bootstrap_samples_both_seats_of_each_terrain_together(self):
        rows = []
        for t in ('a', 'b', 'c'):
            for seat in (0, 1):
                bank = dict(shoal=dict(win=seat == 0, timeout=False),
                            trade=dict(win=seat == 1, timeout=False))
                choices = {'shoal': 'shoal'}
                for key in review.RULES:
                    choices['public/' + key] = 'shoal'
                    choices['centered/' + key] = 'trade'
                rows.append(dict(terrain=t, n=2, seat=seat, choices=choices, bank=bank))
        report = review.summary(rows, draws=100)
        shift = report['centeredVsPublic']['joint']
        self.assertEqual((report['maps'], report['seats']), (3, 6))
        self.assertEqual((shift['gained'], shift['lost']), (3, 3))
        self.assertEqual(shift['ci95pp'], [0., 0.])


if __name__ == '__main__':
    unittest.main()
