"""Independent checks for the masked recurrent policy and value gradients."""
import math
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import mistvale_rl_numpy as rl


def decisions(w, b):
    """Scalar, double-precision oracle. Enumerate only real decisions and legal actions."""
    for i, initial in enumerate(b["h"]):
        h = initial.astype(float)
        for t, active in enumerate(b["active"][i]):
            if not active:
                break
            h = np.tanh(b["x"][i, t] @ w["W"] + h @ w["R"])
            z = np.r_[1.0, h]
            value = 1 / (1 + math.exp(-float(z @ w["V"][:, 0])))
            query = z @ w["K"]
            scores = {}
            for j, f in enumerate(b["f"][i, t]):
                bias = float(b["bias"][i, t, j])
                if bias > -1e9:
                    scores[j] = bias + float(np.tanh(f @ w["F"]) @ query)
            high = max(scores.values())
            mass = {j: math.exp(s - high) for j, s in scores.items()}
            prob = {j: p / sum(mass.values()) for j, p in mass.items()}
            logp = math.log(prob[b["action"][i, t]])
            ent = -sum(p * math.log(p) for p in prob.values())
            yield i, t, logp, value, ent


def objective(w, b, bc, clip, entropy):
    rows = []
    for i, t, logp, value, ent in decisions(w, b):
        if bc:
            policy, kl, clipped = -logp, 0., 0.
        else:
            adv = float(b["adv"][i, t])
            diff = logp - float(b["old"][i, t])
            ratio = math.exp(diff)
            bounded = min(1 + clip, max(1 - clip, ratio))
            policy = -min(adv * ratio, adv * bounded)
            kl, clipped = ratio - 1 - diff, float(abs(ratio - 1) > clip)
        mse = (value - float(b["return"][i, t])) ** 2
        rows.append([policy + .5 * mse - entropy * ent, policy, mse, ent, kl, clipped])
    return dict(zip(("loss", "policy", "value", "entropy", "kl", "clipfrac"), np.mean(rows, axis=0)))


def fixture():
    rng = np.random.default_rng(325)
    def noise(*shape):
        return rng.normal(size=shape).astype(np.float32)

    w = rl.init(41, s=4, a=3, hidden=3, action=2)
    w["K"] *= 6
    b = dict(x=noise(2, 4, 4), h=noise(2, 3), f=noise(2, 4, 4, 3),
             bias=noise(2, 4, 4) * .16, action=np.array([[2, 1, 0, 2], [1, 0, 0, 0]], np.int64),
             active=np.array([[1, 1, 1, 1], [1, 1, 0, 0]], np.float32),
             adv=np.array([[1, -1, 1, -1], [.8, -.8, 0, 0]], np.float32),
             old=np.zeros((2, 4), np.float32))
    b["return"] = np.array([[1, 1, 1, 1], [0, 0, 0, 0]], np.float32)
    b["bias"][:, :, -1] = -1e9
    b["bias"][1, 2:] = -1e9
    # Hold old log probabilities fixed through both finite-difference evaluations.
    wd = {k: p.astype(float) for k, p in w.items()}
    for (i, t, logp, _, _), ratio in zip(decisions(wd, b), [1.4, .65, .7, 1.35, 1.03, .94]):
        b["old"][i, t] = logp - math.log(ratio)
    return w, b


class NumpyGradient(unittest.TestCase):
    def test_all_five_matrices_against_independent_finite_differences(self):
        w, b = fixture()
        wd = {k: p.astype(float) for k, p in w.items()}
        for bc in (True, False):
            with self.subTest(bc=bc):
                stats, grads = rl.gradient(w, b, bc, clip=.15, entropy=.07)
                def oracle():
                    return objective(wd, b, bc, .15, .07)
                expected = oracle()
                self.assertEqual(stats.keys(), expected.keys())
                for key in expected:
                    self.assertAlmostEqual(stats[key], expected[key], delta=4e-7, msg=key)
                self.assertEqual(grads.keys(), w.keys())
                eps = 1e-5
                for key, matrix in wd.items():
                    numerical = np.empty_like(matrix)
                    for pos in np.ndindex(matrix.shape):
                        v = matrix[pos]
                        matrix[pos] = v + eps
                        right = oracle()["loss"]
                        matrix[pos] = v - eps
                        left = oracle()["loss"]
                        matrix[pos] = v
                        numerical[pos] = (right - left) / (2 * eps)
                    self.assertEqual(grads[key].dtype, np.float32)
                    np.testing.assert_allclose(grads[key], numerical, rtol=3e-5, atol=3e-7, err_msg=key)

    def test_padding_and_forbidden_candidates_have_zero_weight(self):
        w, b = fixture()
        before, grad = rl.gradient(w, b, False)
        b["f"][:, :, -1] = 50
        b["x"][1, 2:] = 7
        b["bias"][1, 2:] = 0
        b["return"][1, 2:] = 1
        b["adv"][1, 2:] = -9
        after, changed = rl.gradient(w, b, False)
        self.assertEqual(before, after)
        for key in grad:
            np.testing.assert_array_equal(grad[key], changed[key])
        # Independent row restarts and denominators for unequal trajectory lengths.
        singles = [rl.gradient(w, {k: a[i:i+1] for k, a in b.items()}, False) for i in range(2)]
        for key in grad:
            average = (2 * singles[0][1][key] + singles[1][1][key]) / 3
            np.testing.assert_allclose(grad[key], average, atol=1e-7, err_msg=key)

    def test_terminal_choice_backpropagates_through_two_earlier_hidden_states(self):
        w, b = tiny(3)
        w["W"][0, 0], w["R"][0, 0] = .3, .7
        w["K"][1, 0] = 1
        b["h"][0, 0] = .4
        b["x"][0, 0, 0] = 1
        # Only the last decision has two candidates, and V is zero.
        b["bias"][0, :2, 1] = -1e9
        _, g = rl.gradient(w, b, True, entropy=0)
        a = math.tanh(.3 + .7 * .4)
        c = math.tanh(.7 * a)
        d = math.tanh(.7 * c)
        scale = 2 * math.tanh(1)
        prob = 1 / (1 + math.exp(-scale * d))
        last = scale * (prob - 1) * (1 - d*d) / 3
        middle = last * .7 * (1 - c*c)
        first = middle * .7 * (1 - a*a)
        self.assertAlmostEqual(g["W"][0, 0], first, delta=1e-7)
        self.assertAlmostEqual(g["R"][0, 0], .4*first + a*middle + c*last, delta=1e-7)

    def test_ppo_clips_only_the_favorable_side_of_each_advantage(self):
        w, b = tiny(1)
        for adv, ratio, expected, stopped in ((1, 1.4, -1.2, True), (-1, .6, .8, True),
                                              (1, .6, -.6, False), (-1, 1.4, 1.4, False)):
            with self.subTest(adv=adv, ratio=ratio):
                b["old"].fill(math.log(.5 / ratio))
                b["adv"].fill(adv)
                stats, grads = rl.gradient(w, b, False, entropy=0)
                self.assertEqual(stats["clipfrac"], 1)
                self.assertAlmostEqual(stats["policy"], expected, delta=2e-7)
                self.assertAlmostEqual(stats["loss"], expected + .125, delta=2e-7)
                derivative = 0 if stopped else -adv * ratio * math.tanh(1)
                self.assertAlmostEqual(grads["K"][0, 0], derivative, delta=2e-7)


def tiny(length):
    w = {k: np.zeros((2 if k in ("K", "V") else 1, 1), np.float32) for k in "WRKFV"}
    w["F"][0, 0] = 1
    shape = (1, length)
    b = {k: np.zeros(shape, np.float32) for k in ("return", "old", "adv")}
    b.update(active=np.ones(shape, np.float32), action=np.zeros(shape, np.int64),
             bias=np.zeros((*shape, 2), np.float32), h=np.zeros((1, 1), np.float32),
             x=np.zeros((*shape, 1), np.float32), f=np.ones((*shape, 2, 1), np.float32))
    b["f"][:, :, 1] = -1
    return w, b


if __name__ == "__main__":
    unittest.main(verbosity=2)
