import unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from mistvale_rl_handoff_probe import compare

def rows(wins):
    return [dict(j=j,k=k,won=(j,k) in wins,timeout=(j,k)==(89,2))
            for j in [87,88,89] for k in range(2+j%3)]

class Control(unittest.TestCase):
    def test_pairs(self):
        old=rows({(87,0),(89,0)})
        new=rows({(87,0),(88,1),(89,1)})
        self.assertEqual(compare(new,old),dict(wins=3,base=2,saved=2,lost=1,timeouts=1))
        with self.assertRaises(ValueError):compare(new,old[::-1])
        with self.assertRaises(ValueError):compare(new[:-1],old[:-1])
if __name__=='__main__':unittest.main()
