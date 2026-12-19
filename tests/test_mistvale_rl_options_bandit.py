"""Synthetic command budgets and contextual bandit updates, with no saved games."""
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import mistvale_rl_options_bandit as bandit
import numpy as np


def end(actions=10, win=False, timeout=False):
    return dict(actions=actions, win=win, timeout=timeout, losses=3, rounds=12)


def schedule(proposal="a", order="abc"):
    return dict(routes=dict(online=proposal), order=dict(online=list(order)))


def opening():
    c = dict(n=3, goal="leaders", slots=0, race=1, city=0, first=1, fog="partial",
             rich=2, size=3, trade=1, craft=1, train=0)
    public = dict(i=10, seat=0, c=c, x=[.2, .4], shoal="s")
    arms = ["s", "a", "b", "c"]
    scale = bandit.norm([public], [0])
    width = 1 + len(scale["mean"])
    actor = np.zeros((len(arms), width))
    actor[1, 0] = .75  # Opening gain .06 is between the two deployment margins.
    agent = dict(arms=arms, actor=actor, value=np.zeros_like(actor))
    policy = dict(agents=dict(multi=agent), scale=scale)
    hit = np.zeros((len(arms), width + 6 + len(arms)))
    hit[:, 0] = [0., .1, .4, .05]
    hit[3, width] = .25  # Only the offline scheduler may condition on the parent win.
    search = dict(multi=dict(reward=hit, cost=np.zeros_like(hit)))
    return public, dict(opening=policy, search=search, obs=bandit.norm([public], [0, 1]))


class Budget(unittest.TestCase):
    def setUp(self):
        self.public, self.pr = opening()

    def test_truncation_never_opens_finish_or_a_later_candidate(self):
        for costs, expected in [([21], []), ([6, 15], ["a"]), ([6, 14], ["a", "b"])]:
            with self.subTest(costs=costs):
                calls = []
                def commands(arm):
                    calls.append(("cost", arm))
                    return costs["abc".index(arm)]
                def finish(arm):
                    self.assertIn(arm, expected)
                    calls.append(("finish", arm))
                    return end(costs["abc".index(arm)], win=True)
                row = bandit.collect(self.public, end(), schedule("b"), commands, finish)
                self.assertEqual(list(row["observed"]), expected)
                events = []
                for arm in "abc"[:len(costs)]:
                    events.append(("cost", arm))
                    if arm in expected:
                        events.append(("finish", arm))
                self.assertEqual(calls, events)
                self.assertEqual(row["proposal"], "b")

    def test_invalid_cost_parent_and_repeat_do_not_unlock_extra_results(self):
        for order, cost, message, allowed in [
                ("a", 0, "Invalid action cost", 0), ("a", -1, "Invalid action cost", 0),
                ("s", 4, "Repeated option", 0), ("aa", 4, "Repeated option", 1),
                ("a", 5, "Inconsistent cost", 1)]:
            with self.subTest(order=order, cost=cost):
                finish = Mock(return_value=end(4))
                with self.assertRaisesRegex(ValueError, message):
                    bandit.collect(self.public, end(), schedule(order=order), lambda arm: cost, finish)
                self.assertEqual(finish.call_count, allowed)

    def test_only_paid_pairs_fit_and_only_paid_proposals_count_for_progress(self):
        # a was paid but was not the proposal. b was proposed but truncated.
        row = bandit.collect(self.public, end(), schedule("b"),
                             {"a": 6, "b": 15}.__getitem__, {"a": end(6, True)}.__getitem__)
        missing = dict(row, x=None, observed={"b": end(6, True)})
        state = bandit.fit_paid(self.pr, [[row, missing]])
        self.assertEqual((state["paid"], state["weak"]), (1, 1))
        self.assertEqual(list(state["heads"]["multi"]), ["a"])
        head = state["heads"]["multi"]["a"]
        self.assertEqual(head["pairs"], 1)
        z = bandit.public_features(self.pr, row["c"], row["x"], "s")
        u = np.r_[z, np.array(bandit.tail(end())) * 4]
        # Single-sample regularized solution. Remove the frozen actor and search priors.
        np.testing.assert_allclose(head["reward"], z * (1 - .06) / (z @ z + 550))
        labels = np.array([1 - .1, np.log(.6)])
        np.testing.assert_allclose(head["outcome"], np.outer(u, labels) / (u @ u + 750))
        self.assertEqual(state, bandit.fit_paid(self.pr, [[dict(row, results={"b": end(15, True)})]]))


class Routing(unittest.TestCase):
    def setUp(self):
        self.public, self.pr = opening()
        self.start = bandit.fit_paid(self.pr, [])

    def test_parent_changes_search_priority_but_not_live_choice(self):
        c, x = self.public["c"], self.public["x"]
        z = bandit.public_features(self.pr, c, x, "s")
        correction = np.zeros_like(z)
        correction[0] = .03
        self.start["heads"] = {"multi": {"b": dict(reward=correction, outcome=np.zeros((len(z)+6, 2)))}}
        for won, first in [(False, "b"), (True, "c")]:
            rng = Mock()
            rng.random.return_value = .99
            plan = bandit.plan(self.pr, self.start, self.public, end(win=won), rng)
            self.assertEqual(plan["routes"], dict(shoal="s", frozen="a", online="b"))
            self.assertEqual(plan["order"]["frozen"][0], first)
            self.assertEqual(plan["order"]["online"][0], first)
            self.assertFalse(plan["explore"])
            rng.integers.assert_not_called()

    def test_learned_cost_and_hit_reorder_search_without_changing_live_choice(self):
        z = bandit.public_features(self.pr, self.public["c"], self.public["x"], "s")
        outcome = np.zeros((len(z) + 6, 2))
        rng = Mock()
        rng.random.return_value = .99
        self.start["heads"] = {"multi": {"c": dict(reward=np.zeros_like(z), outcome=outcome)}}
        for logcost, expected in [(0., "cba"), (1.5, "bca")]:
            # Increase c's estimated hit rate to .65, then make it more expensive.
            outcome[0] = np.array([.6, logcost]) / z[0]
            p = bandit.plan(self.pr, self.start, self.public, end(), rng)
            self.assertEqual(p["routes"]["online"], "a")
            self.assertEqual(p["order"]["frozen"], list("bac"))
            self.assertEqual(p["order"]["online"], list(expected))

    def test_two_weak_pages_raise_margin_and_explore_then_paid_success_resets(self):
        def collect(terminal):
            return bandit.collect(self.public, end(), schedule(order="a"),
                                  lambda arm: terminal["actions"], lambda arm: terminal)
        weak = [[collect(end(10, timeout=True))], [collect(end(21, win=True))]]
        recovered = weak + [[collect(end(10, win=True))]]
        for history, streak, paid, elevated in [([], 0, 0, False), (weak[:1], 1, 1, False),
                                             (weak, 2, 1, True), (recovered, 0, 2, False)]:
            with self.subTest(pages=len(history)):
                state = bandit.fit_paid(self.pr, history)
                self.assertEqual((state["weak"], state["paid"]), (streak, paid))
                self.assertEqual(state["margin"], .08 if elevated else .04)
                self.assertEqual(state["explore"], 1/6 if elevated else 1/12)
                rng = Mock()
                rng.random.return_value = .12
                rng.integers.return_value = 2
                p = bandit.plan(self.pr, state, self.public, end(), rng)
                self.assertEqual(p["routes"]["online"], "s" if elevated else "a")
                self.assertEqual(p["explore"], elevated)
                self.assertEqual(p["order"]["static"], list("abc"))
                self.assertEqual(p["order"]["frozen"], list("bac"))
                self.assertEqual(p["order"]["online"], list("cba" if elevated else "bac"))
                if elevated:
                    rng.integers.assert_called_once_with(3)
                else:
                    rng.integers.assert_not_called()

    def test_missing_observation_falls_back_without_randomness_or_parent_access(self):
        p = bandit.plan(self.pr, self.start, dict(self.public, x=None), None, None)
        self.assertEqual(set(p["routes"].values()), {"s"})
        self.assertTrue(all(arms == list("abc") for arms in p["order"].values()))
        self.assertFalse(p["explore"])


class Ridge(unittest.TestCase):
    def test_primal_and_dual_match_augmented_least_squares(self):
        rng = np.random.default_rng(81)
        reg = .37
        for n, width in [(2, 5), (4, 4), (9, 3)]:
            x = rng.normal(size=(n, width))
            x[:, -1] = x[:, 0]  # Interdependent features require regularization.
            augmented = np.vstack([x, np.sqrt(reg) * np.eye(width)])
            for shape in [(n,), (n, 2)]:
                with self.subTest(shape=shape, width=width):
                    y = rng.normal(size=shape)
                    targets = np.concatenate([y, np.zeros((width,) + shape[1:])])
                    expected = np.linalg.lstsq(augmented, targets, rcond=None)[0]
                    np.testing.assert_allclose(bandit.ridge(list(x), list(y), reg), expected,
                                               atol=1e-12, rtol=1e-11)


if __name__ == "__main__":
    unittest.main()
