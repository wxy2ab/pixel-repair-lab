import sys
from pathlib import Path
import gzip,json,unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import mistvale_rl_handoff as lab
from mistvale_rl_fit import dataset,evaluate,unpack

class Handoff(unittest.TestCase):
    def test_adjustment(self):
        self.assertEqual(lab.horizon(5,2,True),8)
        self.assertEqual(lab.horizon(5,3,False),5)
        self.assertEqual(lab.horizon(5,1,True),5)
        self.assertEqual(lab.horizon(12,0,False),6)
        self.assertEqual(lab.horizon(2,0,False),2)
        self.assertEqual(lab.horizon(95,3,True),100)
        with self.assertRaises(ValueError):lab.horizon(5,4,False)

    def test_training_uses_only_policy_frames(self):
        old=lab.START/lab.muster()/'0'
        new=lab.START/lab.revision()/'0'
        if not (new/'108'/'episode.json').exists():
            self.skipTest('Prefix games have not been generated')
        model=lab.read(lab.START/'initial.json')
        def frames(path):
            with gzip.open(path/'observations.gz') as f:
                return [json.loads(s) for s in f]
        for j in ['108','109','113']:
            path=new/j
            if not (path/'episode.json').is_file():continue
            data=lab.read(path/'episode.json')
            prefix=data['stats']['prefix']
            self.assertEqual(data['meta']['through'],5)
            self.assertEqual(frames(path),[x for x in frames(old/j) if x['r']<=5])
            self.assertTrue(all(t[1]>5 for t in data['data']['trace'][prefix:]))
            for x in frames(path):
                self.assertLess(x['i'],prefix)
                self.assertEqual(data['data']['trace'][x['i']],[x['k'],x['r'],x['options'][x['chosen']]])
            rows,parts=dataset([path],model,False)
            self.assertEqual([r[4] for r in rows],[float(x['k']==data['stats']['winner']) for x in frames(path)])
            metrics=evaluate(unpack(model),parts)
            self.assertLess(metrics['logpDrift'],1e-5)
            self.assertLess(metrics['valueDrift'],1e-5)
if __name__=='__main__':unittest.main()
