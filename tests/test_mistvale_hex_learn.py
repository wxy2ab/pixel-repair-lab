"""Finite differences for both public decision windows and the shared graph."""
import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import mistvale_hex_learn as hx
import numpy as np

class Gradients(unittest.TestCase):
    def test_gradients(self):
        rng=np.random.default_rng(3)
        x=rng.normal(size=(3,5))
        z=rng.normal(size=(3,7,64))
        pool=rng.random((3,6,7))
        pool/=pool.sum(axis=-1,keepdims=True)
        y=rng.integers(2,size=(3,13)).astype(float)
        mass=np.array([[1.5],[1],[.75]])
        for phase in ['start','draft']:
            m={k:v.astype(float) for k,v in hx.init(5,True,rng).items()}
            start=0 if phase=='start' else 2
            def cost():
                v=hx.forward(m,x,z,pool)[0]
                loss=.5*((v[:,start:4]-y[:,start:4])**2).sum(axis=1)
                keep=[4,*range(5+start,9),*range(9+start,13)]
                loss+=.13*(np.logaddexp(0,v[:,keep])-y[:,keep]*v[:,keep]).sum(axis=1)
                return (mass[:,0]*loss).mean()
            grads=hx.grad(m,x,z,pool,y,mass,phase)
            for name,tensor in m.items():
                d=rng.normal(size=tensor.shape)
                d/=np.linalg.norm(d)
                eps=1e-5
                tensor+=eps*d
                a=cost()
                tensor-=2*eps*d
                b=cost()
                tensor+=eps*d
                self.assertAlmostEqual((a-b)/(2*eps),float((d*grads[name]).sum()),places=7)
            if phase=='draft':
                self.assertTrue(np.all(grads['d'][[0,1,5,6,9,10]]==0))

if __name__=='__main__':
    unittest.main()
