"""Numerical and partition checks for the five-turn opponent model."""
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import mistvale_tide_intent as ti
import numpy as np


class Intent(unittest.TestCase):
    def test_mass_and_rotated_targets(self):
        def row(i,n,r):
            z=dict(x=[1]*88, size=18, hits=1, other=0, lord=0, out=0,
                   at=[2,3], time=r, refs=[[0,0]]*7)
            return dict(i=i,n=n,seat=0,batch=21+i,r=r,target=[z]*(n-1))
        d=ti.array([row(1,2,3),row(2,4,2),row(2,4,1)])
        self.assertAlmostEqual(d['mass'][0],d['mass'][1:].sum())
        self.assertEqual(len(set(d['folds'][1:])),1)
        np.testing.assert_equal(d['y'][:,1],[0,1,1,1,1,1,1])

    def test_motion_origin(self):
        rng=np.random.default_rng(7)
        refs=rng.normal(size=(50,7,2))
        x=rng.normal(size=(50,88))
        a=ti.offsets(x,refs)
        np.testing.assert_allclose(a,ti.offsets(x,refs+[4,-2]),atol=1e-12)
        self.assertEqual(a.shape,(50,2,48))

    def test_sparse_targets(self):
        x=np.array([[1.,v] for v in range(-4,5)])
        y=np.column_stack((x[:,1]>0,np.zeros(len(x)),np.ones(len(x))))
        w=ti.logistic_fit(x,y,np.ones(len(x)))
        self.assertTrue(np.isfinite(w).all())
        self.assertGreater(w[0,1],0)
        self.assertLess(w[1,0],0)
        self.assertGreater(w[2,0],0)
