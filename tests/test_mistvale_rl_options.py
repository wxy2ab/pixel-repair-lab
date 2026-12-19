"""Small synthetic option panels. No game archive or saved weights required."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import mistvale_rl_options as options
import mistvale_rl_options_train as train
import numpy as np


class PolicyGradient(unittest.TestCase):
    def setUp(self):
        rng = np.random.default_rng(57)
        self.x = np.column_stack([np.ones(5), rng.normal(size=(5, 2))])
        self.w = rng.normal(0, .4, (3, 4))
        self.r = rng.normal(size=(5, 4))
        self.prior = rng.normal(size=(5, 4))

    def test_expected_reward_minus_kl_and_regularizer_by_finite_differences(self):
        def log_policy(logits):
            return logits - np.logaddexp.reduce(logits, axis=1, keepdims=True)

        def objective(w):
            logp = log_policy(self.x @ w + self.prior)
            kl = logp - log_policy(self.prior)
            reward = np.sum(np.exp(logp) * (self.r - .17 * kl), axis=1).mean()
            return reward - .5 * .03 * (.05 * np.sum(w[0]**2) + np.sum(w[1:]**2))

        score, dw = options.gradient(self.x, self.r, self.w, self.prior, temperature=.17, decay=.03)
        self.assertAlmostEqual(score, objective(self.w), places=12)
        check = np.zeros_like(self.w)
        for idx in np.ndindex(self.w.shape):
            step = np.zeros_like(self.w)
            step[idx] = 1e-5
            check[idx] = (objective(self.w + step) - objective(self.w - step)) / 2e-5
        np.testing.assert_allclose(dw, check, atol=1e-9, rtol=1e-7)

    def test_per_position_reward_prior_and_common_logit_shifts(self):
        score, dw = options.gradient(self.x, self.r, self.w, self.prior, decay=0.)
        offset = np.array([4., -3., 0., 7., 2.])[:, None]
        for rewards, weights, prior, extra in (
            (self.r + offset, self.w, self.prior, offset.mean()),
            (self.r, self.w, self.prior + 1000 * offset, 0.),
            (self.r, self.w + np.array([[40.], [-12.], [7.]]), self.prior, 0.),
        ):
            value, derivative = options.gradient(self.x, rewards, weights, prior, decay=0.)
            self.assertAlmostEqual(value, score + extra, places=11)
            np.testing.assert_allclose(derivative, dw, atol=1e-11, rtol=0)
        np.testing.assert_allclose(dw.sum(1), 0., atol=1e-14)

    def test_extreme_common_logit_shift_preserves_score_and_gradient(self):
        score, dw = options.gradient(self.x, self.r, self.w, self.prior, decay=0.)
        for shift in (-1000., 1000.):
            shifted = self.w.copy()
            shifted[0] += shift
            with self.subTest(shift=shift), np.errstate(over="raise", invalid="raise", divide="raise"):
                value, derivative = options.gradient(self.x, self.r, shifted, self.prior, decay=0.)
                self.assertAlmostEqual(value, score, places=11)
                np.testing.assert_allclose(derivative, dw, atol=1e-11, rtol=0)


def result(actions, win=False, rounds=20, losses=4):
    return dict(actions=actions, win=win, rounds=rounds, losses=losses, timeout=False,
                hash=str((actions, win, rounds, losses)))


class SearchBudget(unittest.TestCase):
    def test_partial_game_charged_without_result_or_later_lookup(self):
        row = dict(shoal="parent", results=dict(parent=result(10), end=result(6),
                                               partial=dict(actions=15), untouched=None))
        # The partial record deliberately has no terminal state to inspect.
        paid = options.trial(row, ["end", "partial", "untouched"])
        self.assertEqual(paid, dict(improved=[], paid=20, tried=1, rescued=False))
        row["results"]["partial"] = result(15, True)
        self.assertEqual(options.trial(row, ["end", "partial", "untouched"]), paid)
        row["results"]["partial"] = result(14, True)
        self.assertEqual(options.trial(row, ["end", "partial", "untouched"]),
                         dict(improved=["partial"], paid=20, tried=2, rescued=True))

    def test_multiple_improvements_require_dominating_the_latest_win(self):
        row = dict(shoal="parent", results=dict(parent=result(10), a=result(4, True),
                    b=result(4, True, 19, 5), c=result(4, True, 19, 4), d=result(8, True, 19, 3)))
        paid = options.trial(row, list("abcd"))
        self.assertEqual(paid["improved"], ["a", "c", "d"])
        self.assertEqual(options.search_summary([paid]),
                         dict(improved=1, rescue=1, repeat=2, commands=20, complete=4))
        for ranking in ("abc", "abcdd", "abcdx", ["parent", "b", "c", "d"]):
            with self.assertRaisesRegex(ValueError, "Incomplete menu"):
                options.trial(row, list(ranking))


def context(**overrides):
    c = dict(n=3, goal="leaders", slots=0, race=2, city=1, first=0, fog="partial",
             rich=2, size=3, trade=1, craft=0, train=0)
    return {**c, **overrides}


class Opening(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        schema = ["hill", "matrix_enemy", "army_total", "enemy_power", "road"]
        cases = [context(slots=1, goal="eliminate"), context(goal="eliminate"),
                 context(n=2), context(n=4)]
        menus = {f: ["base", f, "steady"] for f in options.FAMILIES}
        rows = []
        for f, c in zip(options.FAMILIES, cases):
            for hill in (-1, 1):
                rows.append(dict(c=c, x=[hill, 1, 2, 3, -hill], group=f, terrain=(f + str(hill)),
                                 shoal="steady", results={"base": result(7), "steady": result(10),
                                                          f: result(8, win=hill > 0)}))
        cls.rows = rows
        cls.policy, cls.search = options.fit(rows, schema, menus, with_board=True)

    def test_family_and_public_projection(self):
        self.assertEqual(self.policy["scale"]["indices"], [0, 4])
        for row in self.rows:
            c, x, f = row["c"], row["x"], row["group"]
            self.assertEqual(options.family(c), f)
            self.assertEqual(len(options.context(c)), 26)
            q, actor = options.predict(self.policy, c, x, "steady")
            self.assertEqual(list(q), ["base", f, "steady"])
            self.assertEqual((q, actor), options.predict(
                self.policy, c, [x[0], None, None, None, x[4]], "steady"))
            self.assertIn(options.choose(q, actor, "steady", 1., .04), q)
            if x[0] > 0:
                self.assertGreater(q[f], q["steady"])
                self.assertGreater(actor[f], actor["steady"])

    def test_missing_view_unknown_default_and_strict_margin(self):
        c = context()
        for x in (None, self.rows[0]["x"]):
            with self.assertRaisesRegex(ValueError, "Missing default"):
                options.predict(self.policy, c, x, "siege")
        q, actor = options.predict(self.policy, c, None, "steady")
        self.assertEqual(options.choose(q, actor, "steady", .5, 0.), "steady")
        self.assertEqual(options.order(self.policy, self.search, c, None, "steady", None),
                         ["base", "multi"])
        q = {"base": .125, "steady": 0., "multi": .125}
        self.assertEqual(options.choose(q, actor, "steady", 0., .125), "steady")
        self.assertEqual(options.choose(q, actor, "steady", 0., .124), "base")

    def test_decisions_and_search_order_precede_access_to_candidate_results(self):
        models = {"board": (self.policy, self.search)}
        rule = dict(model="board", ratio=1., margin=.04)
        source = dict(self.rows[-1], i=9, seat=1)
        # Route construction must also work when every outcome is absent.
        public = {k: v for k, v in source.items() if k != "results"}
        plans = train.decisions(models, rule, [public])
        events = []

        class Recorded(dict):
            def __getitem__(self, key):
                events.append(key)
                return super().__getitem__(key)

        def rank(*args):
            self.assertEqual(events, ["steady"])
            events.append("rank")
            return options.order(*args)

        orders = []
        for won in (True, False):
            results = Recorded(source["results"], multi=result(8 if won else 999, won))
            row = dict(source, results=results)
            self.assertEqual(train.decisions(models, rule, [row]), plans)
            self.assertEqual(events, [])
            with patch.object(train, "order", rank):
                receipt, = train.rollout(models, [row], plans)
            self.assertEqual(events[:2], ["steady", "rank"])
            self.assertEqual(receipt["possible"], won)
            orders.append(receipt["order"])
            events.clear()
        self.assertEqual(orders[0], orders[1])
        self.assertCountEqual(orders[0], ["base", "multi"])

    def test_archive_requires_every_declared_seat_including_the_last(self):
        order = list(range(184, 211))
        c = context()
        group = "leaders/open/3"
        menus = {group: ["base", "steady", "multi"]}
        plan = dict(split="search", schema=["hill"], menus=menus, order=order)
        files = {"plan": plan, "summary": dict(order=order, batches=[])}
        for j in order:
            rows = [dict(i=j, terrain=str(j), seat=seat, group=group, c=dict(c, first=int(seat == 0)),
                         shoal="steady", x=[0.], results={k: result(8) for k in menus[group]})
                    for seat in range(c["n"])]
            files[str(j)] = rows
            files["summary"]["batches"].append(dict(id=j, hash=str(j), rows=len(rows), maps=1))
        # Keep the mocked envelope consistent even when the last game is missing.
        with patch.object(options, "read", lambda path: files[path.stem]), \
             patch.object(options, "sha", lambda path: path.stem):
            self.assertEqual(list(options.load()[1]), order)
            files["210"].pop()
            files["summary"]["batches"][-1]["rows"] -= 1
            with self.assertRaisesRegex(ValueError, "[Ss]eat"):
                options.load()


if __name__ == "__main__":
    unittest.main()
