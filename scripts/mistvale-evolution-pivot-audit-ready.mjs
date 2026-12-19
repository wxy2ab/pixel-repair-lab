// Confirm a legal alternative at the actual landing, without executing it.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {archive} from './mistvale-evolution-pivot-audit-data.mjs'
import {native} from './mistvale-evolution-detach-eval-control.mjs'
import {design} from './mistvale-evolution-detach-eval-trial.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const {dir,index,evidence}=archive({readOnly:true})
const row=evidence.find(r=>r.i===1825&&r.seat===0)
const env=design(),map=env.db.maps.find(t=>t.i===row.i)
const {game:{data}}=packed(join(env.dir,'games','1825-0.json.gz'))
assert.equal(traceHash(data.trace),row.detach.trace)
const M=native(),undo=installKnownForts(M),g=open(map.config)
try{
  assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
  const checks=[]
  for(let j=0;j<=1374;j++){
    const [k,r,a]=data.trace[j]
    assert.deepEqual([g.side,g.s.round],[k,r])
    if([1360,1361,1374].includes(j)){
      const v=g.view()
      v.config.seed=0
      const s=M.v4Visible(v),enemy=s.units.find(t=>t.id===132)
      const bloom=M.skillTargets(s,112,'bloom').includes(101)
      checks.push({offset:j,action:a,bloom,enemy:enemy?{id:132,side:enemy.side,hp:enemy.hp}:null,
        stillOnBoard:g.s.units.some(t=>t.id===132),woundedHP:s.units.find(t=>t.id===101).hp})
    }
    assert.ok(g.act(a))
  }
  assert.equal(checks[0].enemy.side,1)
  assert.ok(!checks[1].stillOnBoard&&checks[2].bloom)
  const proof={source:version([import.meta.url]),index,checks}
  write(dir,'ready',proof,process.argv.includes('--verify'))
  console.log(JSON.stringify(checks))
}finally{g.dispose();undo()}
