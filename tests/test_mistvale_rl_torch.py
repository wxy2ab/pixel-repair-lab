"""Optional CPU parity checks. No CUDA runtime, games, or training archive needed."""
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import mistvale_rl_numpy as reference

try:
    import torch
except (ImportError, OSError) as exc:
    torch = None
    missing = f"optional PyTorch unavailable ({exc})"
else:
    import mistvale_rl_torch as kernel
    missing = ""


def fixture(pad=True):
    rng = np.random.default_rng(4821)
    weights = reference.init(73, s=8, a=7, hidden=5, action=4)
    def normal(*shape):
        return rng.normal(size=shape).astype(np.float32)

    active = np.ones((3, 4), dtype=np.float32)
    if pad:
        active[1, 3:] = 0
        active[2, 1:] = 0
    bias = 0.15 * normal(3, 4, 5)
    bias[:, :, -1] = -1e9
    bias[0, 1, 3] = -1e9
    bias[active == 0] = -1e9
    batch = dict(x=normal(3, 4, 8), h=normal(3, 5), f=normal(3, 4, 5, 7),
                 active=active, bias=bias, action=rng.integers(0, 3, size=(3, 4), dtype=np.int64),
                 adv=np.array([[1, -1, -1, 1], [-1, 1, 1, -1], [1, 1, -1, -1]], np.float32))
    batch["return"] = rng.integers(0, 2, size=(3, 4)).astype(np.float32)
    logp = reference.forward(weights, batch)[3]
    selected = np.take_along_axis(logp, batch["action"][..., None], axis=2)[..., 0]
    # Force both signs of advantage onto both sides of the PPO trust region.
    batch["old"] = selected - np.array([.4, -.4, .09, -.03], np.float32)
    return weights, batch


@unittest.skipIf(torch is None, missing)
@patch.dict(os.environ, {"MISTVALE_RL_DEVICE": "cpu"})
class TorchGradient(unittest.TestCase):
    def compare(self, weights, batch, bc, **kwargs):
        want, deriv = reference.gradient(weights, batch, bc, **kwargs)
        got, grads = kernel.gradient(weights, batch, bc, **kwargs)
        self.assertEqual(set(got), set(want))
        self.assertEqual(set(grads), set(weights))
        for key in want:
            self.assertAlmostEqual(got[key], want[key], delta=2e-6, msg=key)
        for key, w in weights.items():
            self.assertEqual(grads[key].shape, w.shape)
            self.assertEqual(grads[key].dtype, np.float32)
            np.testing.assert_allclose(grads[key], deriv[key], atol=2e-6, rtol=2e-5, err_msg=key)
        return got, grads

    def test_cloning_with_initial_memory_and_right_padding(self):
        weights, batch = fixture()
        got, grads = self.compare(weights, batch, True)
        self.assertEqual((got["kl"], got["clipfrac"]), (0, 0))
        self.assertGreater(np.linalg.norm(grads["R"]), 0)

    def test_ppo_clipping_entropy_and_no_padding(self):
        weights, batch = fixture(pad=False)
        got, _ = self.compare(weights, batch, False, clip=.15, entropy=.07)
        self.assertEqual(got["clipfrac"], .5)
        self.assertGreater(got["kl"], 0)

    def test_padding_cannot_change_gradients(self):
        weights, batch = fixture()
        expected, deriv = self.compare(weights, batch, False)
        pad = batch["active"] == 0
        for key in ("x", "f", "bias", "return", "old", "adv"):
            batch[key][pad] = np.nan
        batch["action"][pad] = -1
        got, grads = kernel.gradient(weights, batch, False)
        self.assertEqual(got, expected)
        for key in grads:
            np.testing.assert_array_equal(grads[key], deriv[key])

    def test_reject_invalid_masks_and_empty_batches(self):
        weights, batch = fixture()
        batch["action"][0, 0] = 4
        with self.assertRaisesRegex(ValueError, "masked"):
            kernel.gradient(weights, batch, True)
        batch["active"][0, 1] = 0
        with self.assertRaisesRegex(ValueError, "right-padded"):
            kernel.gradient(weights, batch, False)
        batch["active"].fill(0)
        with self.assertRaisesRegex(ValueError, "active"):
            kernel.gradient(weights, batch, False)


if __name__ == "__main__":
    unittest.main(verbosity=2)
