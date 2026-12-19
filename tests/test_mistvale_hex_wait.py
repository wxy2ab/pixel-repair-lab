"""Inputs stay causal even when the comparison outcome comes from a later decision."""
import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import mistvale_hex_wait as wait
import numpy as np

class Waiting(unittest.TestCase):
    def test_threshold(self):
        self.assertEqual(wait.route([1,1,.08,.08]),0)
        self.assertEqual(wait.route([1,1,.12,.12]),3)
        self.assertEqual(wait.route([1,1,.12,.13]),4)

    def test_targets(self):
        def row(win=False, timeout=False):
            return dict(win=win, timeout=timeout, rounds=14, losses=2)
        t=dict(i=2, seat=1, results=dict(zip(wait.net.ARMS,
            [row(),row(True),row(False,True),row(True),row()])))
        before=wait.targets([t],{(2,1):0})
        after=wait.targets([t],{(2,1):3})
        np.testing.assert_allclose(after[0,:2],[0,-1.18])
        np.testing.assert_array_equal(after[:,2:],before[:,2:])
        with self.assertRaises(AssertionError):
            wait.targets([t],{(2,1):1})

if __name__ == '__main__':
    unittest.main()
