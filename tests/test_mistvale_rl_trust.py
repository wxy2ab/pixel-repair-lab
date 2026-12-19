"""Fixed-distribution and ragged sequence tests for policy drift."""
import math
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import mistvale_rl_trust as trust
import numpy as np


def network(offset):
    return dict(W=np.zeros((1, 1), np.float32), R=np.zeros((1, 1), np.float32),
                K=np.array([[offset], [0.]], np.float32), V=np.zeros((2, 1), np.float32),
                F=np.array([[np.arctanh(.5)]], np.float32))


def row(features, bias=None, chosen=0, lp=0.):
    a = np.array(features, np.float32).reshape(-1, 1)
    b = np.array(bias if bias is not None else [0.]*len(a), np.float32)
    return (np.zeros(1, np.float32), a, b, chosen, 0., lp, 0., None, .5)


class Trust(unittest.TestCase):
    def test_direction_mask_and_decision_weight(self):
        old = network(math.log(4))
        new = network(math.log(2/3))
        changed = row([1, -1, 40], [0., 0., -1e9])
        stable = row([1, 1])
        parts = [[changed], [stable, changed, stable, stable]]
        got = trust.drift(old, new, parts)
        # P=(.8,.2) and Q=(.4,.6) on two of five decisions.
        self.assertEqual(got["n"], 5)
        self.assertAlmostEqual(got["kl"], .4*(.8*math.log(2) + .2*math.log(1/3)), delta=1e-7)
        self.assertAlmostEqual(got["changed"], .4)
        self.assertAlmostEqual(got["tv"], .16, delta=1e-7)
        self.assertAlmostEqual(got["maxTV"], .4, delta=1e-7)

    def test_nonchosen_probabilities_count_and_batch_limit(self):
        # The logged action keeps its probability when the other two swap.
        parts = [[row([0, 1, -1])] for _ in range(19)]
        with patch.object(trust, "make_batch", wraps=trust.make_batch) as batch:
            got = trust.drift(network(1), network(-1), parts)
            self.assertEqual([len(call.args[0]) for call in batch.call_args_list], [8, 8, 3])
        self.assertEqual(got["n"], 19)
        self.assertEqual(got["changed"], 1.)
        self.assertGreater(got["kl"], 0.)
        self.assertAlmostEqual(got["tv"], got["maxTV"])

    def test_value_head_is_not_part_of_the_action_distribution(self):
        old, new = network(.3), network(.3)
        new["V"][0, 0] = 12.
        parts = [[row([1, 2]), row([-1, 1, 0])]]
        self.assertEqual(trust.drift(old, new, parts),
                         {"kl": 0., "changed": 0., "tv": 0., "maxTV": 0., "n": 2})

    def test_reject_empty_nonfinite_and_mismatched_parent(self):
        old = network(0.)
        with self.assertRaisesRegex(ValueError, "Empty"):
            trust.drift(old, old, [])
        bad = network(float("nan"))
        with self.assertRaisesRegex(ValueError, "Non-finite"), np.errstate(invalid="ignore"):
            trust.drift(old, bad, [[row([0, 0])]])
        with self.assertRaisesRegex(ValueError, "Parent predictions"):
            trust._measure(old, old, [[row([0, 0], lp=-2.)]], True)
        checked = trust._measure(old, old, [[row([0, 0], lp=-math.log(2))]], True)
        self.assertEqual(checked["n"], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
