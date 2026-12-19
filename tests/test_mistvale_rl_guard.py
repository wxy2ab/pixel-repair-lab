import sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import mistvale_rl_guard as g

class TestGuard(unittest.TestCase):
    def test_retry_discards_weights_and_optimizer(self):
        with tempfile.TemporaryDirectory() as tmp:
            home=Path(tmp)
            parent=home/'prior'/'policy.json'
            g.save(parent,{})
            g.save(parent.parent/'stats.json',{'mode':'ppo'})
            (parent.parent/'optimizer.npz').write_bytes(b'prior')
            path=home/'sample'
            g.save(path/'episode.json',{'stats':{'n':4,'winner':0}})
            calls=[]
            def learn(source,paths,bc,dest,seed,lr):
                calls.append((source,seed,lr))
                self.assertEqual((source.parent/'optimizer.npz').read_bytes(),b'prior')
                g.save(dest/'stats.json',dict(mode='ppo',before={'n':4},parent=g.digest(source),policySignal=True))
                g.save(dest/'policy.json',dict(lr=lr))
                (dest/'optimizer.npz').write_bytes(str(lr).encode())
            with patch.object(g,'learn',learn),patch.object(g,'unpack',lambda x:x),patch.object(g,'budget'), \
                 patch.object(g,'dataset',return_value=([],[])), \
                 patch.object(g,'drift',side_effect=[dict(kl=x,n=4) for x in [.04,.03,.08,.07,.06]]):
                best,trials=g.update(home,home/'good',2,parent,[path])
                self.assertEqual([x['accepted'] for x in trials],[False,True])
                self.assertEqual(best,home/'good'/'trial-1'/'policy.json')
                self.assertEqual(calls,[(parent,12123,r) for r in g.RATES[:2]])
                failed,trials=g.update(home,home/'bad',2,parent,[path])
                self.assertEqual(failed,parent)
                self.assertEqual([x['accepted'] for x in trials],[False]*3)
                self.assertEqual(g.fingerprint(parent)['optimizer.npz'],g.digest(parent.parent/'optimizer.npz'))
                (parent.parent/'optimizer.npz').unlink()
                with self.assertRaises(FileNotFoundError):g.fingerprint(parent)

    def test_games_after_first_update_exclude_handover(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)/'rl'/'version'
            for page in (3,4):
                maps=[dict(i=468000+j,config=dict(victory='leaders' if j%2 else 'eliminate'))
                      for j in range(36*page,36*page+36)]
                g.save(d.parent.parent/'inlet-selfplay-bank'/f'page-{page}.json',dict(manifest=dict(maps=maps)))
            for streak in (0,2):
                for i in range(1,44):
                    tasks=g.schedule(d,i,streak)
                    self.assertEqual([j%3 for j,start,seed in tasks],[0,1,2])
                    for j,start,seed in tasks:
                        self.assertNotIn(j,g.RESERVED)
                        self.assertTrue(j in g.CONTACT or j%2)
                    self.assertTrue(any(start==40 for j,start,seed in tasks))

if __name__=='__main__':unittest.main()
