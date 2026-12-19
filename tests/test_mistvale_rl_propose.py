"""Synthetic same-kind menus only. No trainer or game histories required."""
import base64
import gzip
import hashlib
import json
import math
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import mistvale_rl_propose as p
import numpy as np


def menu():
    features = np.zeros((4, p.WIDTH), dtype="<f4")
    options = [{"kind": "end"}, {"kind": "move", "x": 1, "y": 1},
               {"kind": "attack"}, {"kind": "move", "x": 0, "y": 1, "z": 0}]
    for i, a in enumerate(options):
        features[i, 1 + p.KINDS.index(a["kind"])] = 1
    features[:, -1] = [100, -1, -100, 1]
    event = dict(i=0, k=1, r=2, chosen=3, options=options,
                 f=base64.b64encode(features.tobytes()).decode())
    trace = [[1, 2, {"kind": "move", "x": 0, "y": 1}]]
    return event, trace, features


class Proposal(unittest.TestCase):
    def test_teacher_against_same_kind_only_and_native_dot_score(self):
        event, trace, x = menu()
        kind, rows = p.choice(event, trace, 48)
        self.assertEqual(kind, "move")
        self.assertEqual(rows.shape, (2, p.WIDTH))
        np.testing.assert_equal(rows[0], 0)
        np.testing.assert_equal(rows[1], x[1] - x[3])
        w = p.fit([rows])
        self.assertEqual(np.count_nonzero(w), 1)
        self.assertGreater(w @ x[3], w @ x[1])
        # The only active column scales by sqrt(2). Check the derivative
        # of log(1+exp(-2*w)) + 4/2*(sqrt(2)*w)^2 at the returned optimum.
        self.assertAlmostEqual(8*w[-1] - 2/(1 + math.exp(2*w[-1])), 0, delta=.0001)
        event["chosen"] = 1
        with self.assertRaisesRegex(ValueError, "archived command"):
            p.choice(event, trace, 48)

    def test_ties_and_absent_support(self):
        tied = np.zeros((5, p.WIDTH))
        w = p.fit([tied])
        np.testing.assert_equal(w, np.zeros(p.WIDTH))
        np.testing.assert_equal(p.fit([]), w)
        m = p.metrics([tied], w)
        self.assertEqual((m["top1"], m["top3"], m["top8"]), (.2, .6, 1.))
        self.assertEqual(m["randomNll"], m["nll"])
        event, trace, _ = menu()
        event["chosen"] = 2
        trace[0][2] = event["options"][2]
        self.assertEqual(p.choice(event, trace, 48), ("attack", None))

    def test_ragged_logits_and_negative_permutations(self):
        rng = np.random.default_rng(13)
        rows = []
        for n in (2, 12, 8, 3, 24):
            x = np.zeros((n, p.WIDTH))
            x[1:, :5] = rng.normal(size=(n - 1, 5))
            x[1:, 0] = 1000.
            rows.append(x)
        w = p.fit(rows)
        np.testing.assert_allclose(w, p.fit([np.vstack([x[0], x[:0:-1]]) for x in rows]), atol=1e-10)
        self.assertTrue(np.isfinite(w).all())
        self.assertEqual(p.metrics(rows, w)["top1"], 1.)

    def test_archive_boundary_and_digest(self):
        event, trace, _ = menu()
        payload = gzip.compress(json.dumps(event).encode())
        digest = hashlib.sha256(b'"' + base64.b64encode(payload) + b'"').hexdigest()
        plan = dict(split="search", version=p.REVISION, warm=p.WARM, cap=48)
        touched = set()

        def fetch(path):
            j = int(path.parent.name)
            self.assertIn(j, p.WARM[:-1])
            touched.add(j)
            if path.name == "observations.gz":
                return payload
            self.assertEqual(path.name, "episode.json")
            return json.dumps(dict(meta=dict(mode="bc", j=j, revision=p.REVISION, cap=48),
                                   data=dict(trace=trace), stats=dict(n=1), digest=digest)).encode()

        with patch.object(p, "read", return_value=plan), patch.object(Path, "read_bytes", fetch):
            groups, totals, receipts = p.load(Path("fixture"))
            self.assertEqual(touched, set(p.WARM[:-1]))
            self.assertEqual((len(groups["move"]), totals["move"], len(receipts)), (5, 5, 5))
            payload += b"changed"
            with self.assertRaisesRegex(ValueError, "Invalid SEARCH episode"):
                p.load(Path("fixture"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
