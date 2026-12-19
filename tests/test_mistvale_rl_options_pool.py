"""Synthetic, page-wide SEARCH budgets. No archived matches or worker needed."""
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import mistvale_rl_options_pool as pool


def end(n=2, win=False, rounds=12, losses=3):
    return dict(actions=n, win=win, rounds=rounds, losses=losses, timeout=False)


def allocate(arms, parents, limit, commands, finish, kind="rounds"):
    views = [dict(i=10, seat=i, shoal="original") for i in range(len(parents))]
    return pool.allocation(views, parents, [("original", a) for a in arms], kind,
                           limit, commands, finish)


class PagePool(unittest.TestCase):
    def test_cutoff_charges_remainder_without_revealing_terminal_or_duration(self):
        def run(duration):
            commands = Mock(side_effect=[3, duration])
            finish = Mock(side_effect=[end(3, True)])
            result = allocate([[("a", 1)]] * 3, [end()] * 3, 7, commands, finish)
            records, history, log = result
            self.assertEqual(log, [[0, "a", 3, True], [1, "a", 4, False]])
            self.assertEqual([r["paid"] for r in records], [3, 4, 0])
            self.assertEqual([r["tried"] for r in records], [1, 0, 0])
            self.assertEqual([r["observed"] for r in history], [{"a": end(3, True)}, {}, {}])
            finish.assert_called_once_with(0, "a")
            self.assertEqual(commands.call_count, 2)
            return result
        self.assertEqual(run(5), run(5000))

    def test_repeated_improvements_compare_with_latest_win(self):
        # c improves on a but sacrifices a round compared with b.
        games = dict(a=end(2, True), b=end(3, True, 10), c=end(4, True, 11, 2),
                     d=end(1, True, 10, 2))
        records, history, log = allocate([[(k, 1) for k in games]], [end()], 50,
            lambda i, k: games[k]["actions"], lambda i, k: games[k])
        self.assertEqual(records, [dict(paid=10, tried=4, improved=["a", "b", "d"], rescued=True)])
        self.assertEqual(history[0]["observed"], games)
        self.assertEqual(sum(item[2] for item in log), 10)
        self.assertEqual(history[0]["parent"], end())

    def test_first_pass_is_universal_then_priorities_use_paid_outcomes(self):
        arms = [[("a", .1), ("b", 2.)], [("a", 1), ("b", .8), ("c", .8)], [("a", 2), ("b", .9)]]
        def run(kind):
            records, _, log = allocate(arms, [end(), end(), end(win=True)], 14,
                lambda i, k: 2, lambda i, k: end(win=i == 0), kind)
            self.assertEqual(sum(r["paid"] for r in records), 14)
            self.assertEqual(sum(r["tried"] for r in records), 7)
            return [(i, k) for i, k, _, _ in log]
        first = [(0, "a"), (1, "a"), (2, "a")]
        for kind in ("menu", "rounds"):
            self.assertEqual(run(kind), first + [(0, "b"), (1, "b"), (2, "b"), (1, "c")])
        # Unsolved 1b scores 1, unbeaten 2b scores .9, 1c drops to 1/1.15,
        # and already rescued 0b drops to .66 even with the largest raw weight.
        for kind in ("weighted", "adaptive"):
            self.assertEqual(run(kind), first + [(1, "b"), (2, "b"), (1, "c"), (0, "b")])

    def test_no_reuse_or_duplicate_even_on_a_later_seat(self):
        forbidden = Mock(side_effect=AssertionError("read before validation"))
        for bad in ([], [("a", 1), ("original", 2)], [("a", 1), ("a", 2)]):
            with self.assertRaisesRegex(ValueError, "Illegal proposal"):
                allocate([[("a", 1)], bad], [end(), end()], 10, forbidden, forbidden)
        records, history, log = allocate([[("a", 1)]], [end()], 0, forbidden, forbidden)
        self.assertEqual((records[0]["paid"], history[0]["observed"], log), (0, {}, []))
        forbidden.assert_not_called()

    def test_duration_and_terminal_cost_must_agree(self):
        for n in (0, -3, 1.5):
            with self.assertRaisesRegex(ValueError, "Invalid duration"):
                allocate([[("a", 1)]], [end()], 3, lambda i, k: n, self.fail)
        with self.assertRaisesRegex(ValueError, "Inconsistent duration"):
            allocate([[("a", 1)]], [end()], 3, lambda i, k: 3, lambda i, k: end(2))


if __name__ == "__main__":
    unittest.main(verbosity=2)
