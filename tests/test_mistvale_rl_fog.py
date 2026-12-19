"""The fitted mixture remains a legal forecast even for unseen subgroups."""
import sys
from pathlib import Path
import unittest
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import mistvale_rl_fog as fog
from mistvale_rl_muster import HOME,schedule,opening

class Forecast(unittest.TestCase):
    def test_edges(self):
        for target,want in [
            ((.4,.3),(.3,.4,.3)),((-2.,-.3),(1,0,0)),((.8,.8),(0,.5,.5)),
            ((2.,.4),(0,1,0)),((-.1,.2),(.8,0,.2)),((.3,-.1),(.7,.3,0))
        ]:
            np.testing.assert_allclose(fog.solve(np.eye(2),np.array(target)),want,atol=1e-12)

    def test_disjoint(self):
        if not (HOME.parent/'inlet-selfplay-bank'/'page-5.json').is_file():
            self.skipTest('Needs sealed SEARCH bank')
        groups=schedule()
        self.assertEqual(len(groups),18)
        pool=[q['j'] for g in groups for q in g]
        self.assertEqual(len(set(pool)),54)
        self.assertFalse(set(pool)&set(range(84,90)))
        for i,g in enumerate(groups):
            self.assertEqual([t['j']%3 for t in g],[0,1,2])
            self.assertEqual(sum(t['rival'] is not None for t in g),i%2)
            self.assertTrue(all(t['rival'] is None or t['rival'] in range(2+t['j']%3) for t in g))

    def test_window(self):
        self.assertEqual(opening(dict(trace=[
            (0,1,dict(kind='move')),(0,5,dict(kind='recruit')),(0,6,dict(kind='hireHero')),
            (1,2,dict(kind='recruit')),(0,5,dict(kind='economy',op='upgrade'))]),0),
            dict(moves=1,muster=1,attack=0,upgrade=1))

    def test_unknown_and_no_label_at_inference(self):
        def odds(x):
            return dict(dealt=25-15*x,taken=10*x,kill=1-x,loss=x)
        t=dict(r=5,n=2,city=dict(known=False,own=2,c3=odds(.5),c4=odds(1)),
            x=odds(0),full=odds(.7))
        table=fog.fit([t]*12)
        del t['full']
        first=fog.predict(table,t)
        self.assertAlmostEqual(first[3],.7,places=3)
        t.update(n=4,r=44)
        forecast=fog.predict(table,t)
        self.assertTrue(0<=forecast[2]<.4)
        self.assertLess(fog.parity(table,[t],[forecast]),1e-11)
        t.update(city=dict(known=True))
        self.assertEqual(fog.predict(table,t),fog.values(t['x']))
        with self.assertRaises(ValueError):
            fog.fit([t])

    def test_full_information_only_centers_the_surprise(self):
        from mistvale_rl_impact_center import corrected
        x=dict(lord=0,healer=0,hero=1,ranged=1,role='bow',pressure=1,threat=2,ownLord=0,
            dealt=21,taken=4,kill=.7,loss=.1)
        t=dict(x=x,y=dict(dealt=17,taken=9,kill=0,loss=1),r=2,n=3,leaders=True,
            win=0,net=-1,map=0,context=[2,2,15],full=x)
        a,z,y,_=corrected([t])
        t['full']=t['y']
        aa,zz,yy,_=corrected([t])
        np.testing.assert_array_equal(a,aa)
        np.testing.assert_array_equal(y,yy)
        self.assertGreater(abs(z).sum(),1)
        self.assertEqual(abs(zz).sum(),0)
if __name__=='__main__':unittest.main()
