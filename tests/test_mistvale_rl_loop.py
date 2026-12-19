import sys,unittest,tempfile,base64,gzip,json,hashlib
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import mistvale_rl_loop as loop
import mistvale_rl_fit as fit
from mistvale_rl_worker import save
from mistvale_rl_numpy import init,export
import numpy as np

class Comparison(unittest.TestCase):
    def test_disjoint(self):
        # Simulate a long stall. The pure schedule is independent of the
        # outcomes and never receives another player's historical opening.
        h=[]
        for i in range(160):
            p=loop.plan(i,h)
            self.assertEqual({j%3 for j,s in p},{0,1,2})
            self.assertTrue(any(s==1 for j,s in p))
            pure=loop.tasks(i,'pure',p)
            if i:self.assertEqual(pure,loop.tasks(i,'pure',[]))
            for j,s in pure+p:
                self.assertTrue(0<=j<216 and j not in loop.RESERVED)
            self.assertTrue(all(s==1 for j,s in pure))
            h.append({a:dict(games=[dict(j=j,start=s,winner=None) for j,s in p])
                      for a in ['scratch','warm']})

    def test_resume_and_reject_duplicate_writer(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            with loop.exclusive(d):
                with self.assertRaises(OSError):
                    with loop.exclusive(d):self.fail('Second writer')
            with loop.exclusive(d):pass
            save(d/'foo.json',[1])
            save(d/'foo.json',[1])
            with self.assertRaises(ValueError):save(d/'foo.json',[2])

    def test_timeouts_do_not_change_parameters(self):
        class Fake:
            calls=0
            def play(self,path,j,seed,parent,start):
                self.calls+=1
                return dict(j=j,initialRound=1,winner=None,reason='timeout',
                  n=2,kinds={},prefix=0,actions=2,hash='test',forced=[],ms=1)
        with tempfile.TemporaryDirectory() as tmp,patch.object(loop,'budget'),patch.object(loop,'learn') as train:
            d=Path(tmp)
            worker=Fake()
            p=loop.plan(1,[])
            args=(worker,d,d/'loop','numpy','pure',1,d/'initial.json',loop.tasks(1,'pure',p),{})
            result=loop.step(*args)
            self.assertFalse(result['signal'])
            self.assertEqual(result['parent'],result['child'])
            self.assertEqual(loop.step(*args),result)
            self.assertEqual(worker.calls,3)
            train.assert_not_called()
            with self.assertRaises(ValueError):
                loop.step(worker,d,d/'loop','numpy','pure',2,d/'initial.json',[(84,1)],{})

    def test_rollout_integrity_and_recurrent_state(self):
        w=init(532,s=2,a=2,hidden=3,action=2)
        model=export(w)
        def encode(x):
            return base64.b64encode(np.asarray(x,np.float32).tobytes()).decode()
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            trace=[[k,r,{}] for r in (1,2) for k in (0,1)]
            rows=[dict(k=k,r=r,i=i,s=encode([k,r]),f=encode([0,1,1,0]),bias=[0,0],
                     chosen=k,h0=encode([k,r,0]),logp=-1.,value=.2) for i,(k,r,_) in enumerate(trace)]
            packet=gzip.compress(''.join(json.dumps(x)+'\n' for x in rows).encode())
            sha=lambda s:hashlib.sha256(s).hexdigest()
            item=dict(meta=dict(mode='ppo',cap=2,weights=sha(json.dumps(model,separators=(',',':')).encode())),
                      data=dict(result=dict(winner=1),trace=trace),stats=dict(n=4),
                      digest=sha(b'"'+base64.b64encode(packet)+b'"'))
            save(d/'episode.json',item)
            (d/'observations.gz').write_bytes(packet)
            _,parts=fit.dataset([d],model,False,steps=1)
            self.assertEqual([s[0][4] for s in parts],[0,0,1,1])
            self.assertEqual([s[0][7].tolist() for s in parts],[[0,1,0],[0,2,0],[1,1,0],[1,2,0]])
            with self.assertRaisesRegex(ValueError,'Stale rollout'):
                fit.dataset([d],export(init(999)),False)
            (d/'observations.gz').write_bytes(packet+b'x')
            with self.assertRaisesRegex(ValueError,'Damaged observations'):
                fit.dataset([d],model,False)
if __name__=='__main__':unittest.main()
