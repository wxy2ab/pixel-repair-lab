"""Synthetic checks for ordered, budget-constrained option search."""
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import mistvale_rl_options_pairs as pairs
from mistvale_rl_options import norm
import numpy as np


def outcome(actions, win=False, rounds=20, losses=4):
    return dict(actions=actions, win=win, rounds=rounds, losses=losses, timeout=False)


class Targets(unittest.TestCase):
    def test_ordered_pair_matches_paid_prefix_and_each_budget_bin(self):
        bank = dict(parent=outcome(8), miss=outcome(6), over=outcome(17, True),
                    big=outcome(11, True), exact=outcome(10, True), fast=outcome(2, True))
        arms = ["big", "parent", "exact", "miss", "fast", "over"]
        k = len(arms)
        y = pairs.target(dict(shoal="parent", results=bank), arms)
        first = y[:k]
        both = y[k:k+k*k].reshape(k, k)
        remaining = y[k+k*k:].reshape(16, k)
        np.testing.assert_array_equal(first, [1, 0, 1, 0, 1, 0])
        # miss + big costs 17. Reversing the sequence wins after only 11 commands.
        self.assertEqual((both[3, 0], both[0, 3], both[3, 2]), (0, 1, 1))
        self.assertEqual(both[0, 4], 1)  # Two wins still earn one hit.
        np.testing.assert_array_equal(np.diag(both), first)
        for i, a in enumerate(arms):
            for j, b in enumerate(arms):
                if i == j or "parent" in (a, b):
                    continue
                subset = {arm: bank[arm] for arm in ("parent", a, b)}
                receipt = pairs.trial(dict(shoal="parent", results=subset), [a, b])
                self.assertEqual(both[i, j], int(bool(receipt["improved"])), (a, b))
        # One eighth of this parent's cost is exactly one command.
        np.testing.assert_array_equal(pairs.BINS, np.arange(1, 17) / 8)
        for budget, row in enumerate(remaining, 1):
            expected = [bank[a]["win"] and bank[a]["actions"] <= budget for a in arms]
            np.testing.assert_array_equal(row, expected)

    def test_won_parent_requires_strict_improvement_without_regression(self):
        bank = dict(parent=outcome(10, True), tie=outcome(8, True),
                    trade=outcome(8, True, 19, 5), better=outcome(8, True, 20, 3),
                    faster=outcome(8, True, 19, 4))
        y = pairs.target(dict(shoal="parent", results=bank), list(bank))
        np.testing.assert_array_equal(y[:5], [0, 0, 0, 1, 1])


class Select(unittest.TestCase):
    def test_distinct_ordered_choices_and_budget_columns_on_a_public_view(self):
        c = dict(n=3, goal="leaders", slots=0, race=2, city=1, first=1, fog="partial",
                 rich=2, size=3, trade=1, craft=1, train=0)
        row = dict(c=c, shoal="s", x=[.25])
        arms = ["b", "s", "c", "a"]
        scale = norm([row], [0])
        opening = dict(scale=scale, agents=dict(multi=dict(arms=arms)))
        width = 1 + len(scale["mean"]) + 6 + len(arms)
        rank = np.zeros((len(arms), width))
        rank[:, 0] = [2, 4, 1, 3]
        learner = dict(opening=opening, search=dict(multi=dict(reward=rank, cost=np.zeros_like(rank))))
        first = [8, 9, 2, 1]
        joint = np.zeros((4, 4))
        joint[0, 0], joint[1, 3], joint[0, 1], joint[2, 3] = 12, 11, 10, 9
        after = np.arange(16 * 4).reshape(16, 4)
        output = np.r_[first, joint.ravel(), after.ravel()]
        model = np.zeros((width, len(output)))
        model[0] = output
        base, single, pair, curves = pairs.choose(learner, {"multi": model}, row, outcome(8))
        self.assertEqual((base, single, pair), (list("abc"), list("bac"), list("cab")))
        self.assertEqual(set(curves), set("abc"))
        for arm in curves:
            np.testing.assert_array_equal(curves[arm], after[:, arms.index(arm)])
        menu = [arm for arm in arms if arm != "s"]
        self.assertEqual(pairs.choose(learner, {}, dict(row, x=None), None), (menu, menu, menu, None))


class Replan(unittest.TestCase):
    def test_interpolate_and_replan_after_every_completion_even_on_losses(self):
        order = list("abcd")
        curves = {arm: np.zeros(16) for arm in order}
        # At 11/16, b wins the lower bin and d the upper. Interpolation favors c.
        curves["b"][4] = 1.
        curves["d"][5] = 1.
        curves["c"][4:6] = .7
        curves["d"][1] = 1.  # After c, only 4/16 remains.
        costs = {"a": 21, "c": 7, "d": 4}
        finished = []
        def finish(arm):
            finished.append(arm)
            return outcome(costs[arm])
        chosen = pairs.follow(outcome(16), order, curves, costs.__getitem__, finish)
        self.assertEqual(chosen, list("acdb"))
        self.assertEqual(finished, list("acd"))
        self.assertEqual(order, list("abcd"))

    def test_no_terminal_or_later_cost_access_on_truncation(self):
        for costs, paid in [({"a": 21}, []), ({"a": 6, "b": 15}, ["a"]),
                            ({"a": 6, "b": 14}, ["a", "b"])]:
            with self.subTest(costs=costs):
                commands = Mock(side_effect=costs.__getitem__)
                finish = Mock(side_effect={a: outcome(costs[a], True) for a in paid}.__getitem__)
                route = pairs.follow(outcome(10), list("abc"), None, commands, finish)
                self.assertEqual(route, list("abc"))
                self.assertEqual([call.args[0] for call in commands.call_args_list], list(costs))
                self.assertEqual([call.args[0] for call in finish.call_args_list], paid)

    def test_below_first_bin_preserves_order_and_stops_on_unfinished_branch(self):
        curves = dict(b=np.zeros(16), c=np.ones(16))
        costs = dict(a=31, b=2)
        route = pairs.follow(outcome(16), list("abc"), curves, costs.__getitem__,
                             {"a": outcome(31)}.__getitem__)
        self.assertEqual(route, list("abc"))

    def test_invalid_or_inconsistent_cost_rejected(self):
        for claimed, actual in [(0, 0), (-1, -1), (4, 5)]:
            finish = Mock(return_value=outcome(actual))
            with self.subTest(claimed=claimed), self.assertRaisesRegex(ValueError, "Invalid cost"):
                pairs.follow(outcome(8), ["a"], None, lambda _: claimed, finish)
            self.assertEqual(finish.call_count, int(claimed > 0))


if __name__ == "__main__":
    unittest.main()
